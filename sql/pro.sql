-- ============================================================
--  Marché PROFESSIONNEL : mini CRM (chantiers Double Trade) + messages ATC / direction
--  Même principe que schema.sql : tables fermées, accès par fonctions qui vérifient le code.
-- ============================================================
create table public.boost_pro_societes (
  id int generated always as identity primary key,
  cle text not null unique,              -- nom normalisé | département
  nom text not null, adresse text, cp text, ville text,
  lat numeric, lng numeric,              -- centre de la commune
  tel text, mail text, contact text,     -- complétés par l'ATC, jamais écrasés par l'import
  maj timestamptz, maj_par text, created_at timestamptz not null default now()
);
create table public.boost_pro_chantiers (
  id int generated always as identity primary key,
  cle text not null unique,              -- date | société | projet | donneur d'ordre (normalisés)
  societe_id int not null references public.boost_pro_societes on delete cascade,
  date_dt date not null, projet text, moa text, valeur numeric,
  atc_fichier text, atc text, atc_manuel boolean not null default false,
  etat_fichier int, note_fichier text,   -- état et remarques du fichier, à titre d'historique
  archive boolean not null default false, -- absent du dernier fichier importé
  repris boolean not null default false,  -- chantier d'historique remis dans la liste de travail
  adresse_chantier text, rappel date,
  issue text check (issue in ('gagne', 'perdu', 'sans_suite')), issue_le date, montant numeric, motif text,
  maj timestamptz, maj_par text, created_at timestamptz not null default now()
);
create index boost_pro_chantiers_atc on public.boost_pro_chantiers (atc);
create index boost_pro_chantiers_soc on public.boost_pro_chantiers (societe_id);
create table public.boost_pro_actions (
  id int generated always as identity primary key,
  chantier_id int not null references public.boost_pro_chantiers on delete cascade,
  type text not null check (type in ('appel', 'mail', 'rencontre', 'presentation', 'devis')),
  date date not null, par text not null, created_at timestamptz not null default now()
);
create index boost_pro_actions_ch on public.boost_pro_actions (chantier_id);
-- Nom d'ATC dans le fichier → ATC de l'outil (null = à attribuer)
create table public.boost_pro_atc (fichier text primary key, atc text);
insert into public.boost_pro_atc values ('MONIER', 'Periano'), ('ASSIER', 'Videau'), ('ASSIER / VIDEAU', 'Videau'),
  ('DUPUY', 'Gaday'), ('GIRAUDET', 'Petit'), ('JULLIEN', 'Alexandre'), ('BANDRAC', 'Direction');
-- Messages : sur un IAP (résidentiel) ou sur une société, avec éventuellement un chantier (professionnel)
create table public.boost_messages (
  id int generated always as identity primary key,
  iap_id int references public.boost_iap on delete cascade,
  societe_id int references public.boost_pro_societes on delete cascade,
  chantier_id int references public.boost_pro_chantiers on delete set null,
  atc text,                              -- ATC du fil (professionnel)
  auteur text not null, role text not null, texte text not null,
  lu_atc timestamptz, lu_dir timestamptz, created_at timestamptz not null default now(),
  check ((iap_id is null) <> (societe_id is null))
);
create index boost_messages_iap on public.boost_messages (iap_id);
create index boost_messages_soc on public.boost_messages (societe_id);

do $$ declare t text; begin
  foreach t in array array['boost_pro_societes', 'boost_pro_chantiers', 'boost_pro_actions', 'boost_pro_atc', 'boost_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy boost_admin on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Accès des nouveaux ATC
insert into public.boost_acces (code, nom, prenom, role, email) values
  (public.boost_nouveau_code(), 'Beaudi', null, 'atc', null),
  (public.boost_nouveau_code(), 'Periano', null, 'atc', null),
  (public.boost_nouveau_code(), 'Alexandre', 'Mathieu', 'atc', 'malexandre@picard-serrures.com');

-- Les commentaires déjà saisis sur les IAP deviennent le premier message du fil
insert into public.boost_messages (iap_id, auteur, role, texte, lu_atc, created_at)
select s.iap_id, coalesce(s.maj_par, i.atc), 'atc', s.commentaire, s.maj, s.maj
from public.boost_suivi s join public.boost_iap i on i.id = s.iap_id where nullif(trim(s.commentaire), '') is not null;

-- La ligne IAP porte maintenant ses messages
create or replace function public.boost_ligne(i public.boost_iap)
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(i) || jsonb_build_object(
    'suivi', coalesce((select to_jsonb(s) - 'iap_id' from public.boost_suivi s where s.iap_id = i.id), '{}'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at, m.id) from public.boost_messages m where m.iap_id = i.id), '[]'::jsonb));
$$;

-- ─── Lecture : l'ATC reçoit ses chantiers, la direction et l'ADV reçoivent tout ───
create or replace function public.boost_pro_donnees(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; tout boolean;
begin
  a := public.boost_qui(p_code); tout := a.role <> 'atc';
  return jsonb_build_object(
    'chantiers', coalesce((select jsonb_agg(to_jsonb(c) - 'cle' - 'created_at' order by c.date_dt desc, c.id) from public.boost_pro_chantiers c where tout or c.atc = a.nom), '[]'::jsonb),
    'societes', coalesce((select jsonb_agg(to_jsonb(s) - 'cle' - 'created_at') from public.boost_pro_societes s
        where tout or exists (select 1 from public.boost_pro_chantiers c where c.societe_id = s.id and c.atc = a.nom)), '[]'::jsonb),
    'actions', coalesce((select jsonb_agg(to_jsonb(x) order by x.date, x.id) from public.boost_pro_actions x join public.boost_pro_chantiers c on c.id = x.chantier_id where tout or c.atc = a.nom), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) || jsonb_build_object('atc', coalesce(i.atc, m.atc), 'raison', i.raison) order by m.created_at, m.id)
        from public.boost_messages m left join public.boost_iap i on i.id = m.iap_id where tout or coalesce(i.atc, m.atc) = a.nom), '[]'::jsonb),
    'atc', case when tout then (select jsonb_agg(jsonb_build_object('nom', x.nom, 'prenom', x.prenom) order by x.nom) from public.boost_acces x where x.role = 'atc' and not x.retire) else '[]'::jsonb end,
    'attributions', case when a.role = 'direction' then coalesce((select jsonb_agg(to_jsonb(p) order by p.fichier) from public.boost_pro_atc p), '[]'::jsonb) else '[]'::jsonb end);
end $$;

-- Chantier modifiable par l'appelant (sinon erreur)
create or replace function public.boost_pro_droit(a public.boost_acces, p_chantier int)
returns public.boost_pro_chantiers language plpgsql security definer set search_path = '' as $$
declare c public.boost_pro_chantiers;
begin
  if a.role = 'adv' then raise exception 'Accès en lecture seule.'; end if;
  select * into c from public.boost_pro_chantiers where id = p_chantier;
  if not found or (a.role = 'atc' and c.atc is distinct from a.nom) then raise exception 'Chantier introuvable.'; end if;
  return c;
end $$;

create or replace function public.boost_pro_action(p_code text, p_chantier int, p_type text, p_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; x public.boost_pro_actions; j date := (now() at time zone 'Europe/Paris')::date;
begin
  a := public.boost_qui(p_code); perform public.boost_pro_droit(a, p_chantier);
  if coalesce(p_date, j) > j then raise exception 'La date est dans le futur : utilisez plutôt « À relancer le ».'; end if;
  insert into public.boost_pro_actions (chantier_id, type, date, par) values (p_chantier, p_type, coalesce(p_date, j), a.nom) returning * into x;
  update public.boost_pro_chantiers set maj = now(), maj_par = a.nom where id = p_chantier;
  return to_jsonb(x);
end $$;

create or replace function public.boost_pro_action_suppr(p_code text, p_id int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; ch int;
begin
  a := public.boost_qui(p_code);
  select chantier_id into ch from public.boost_pro_actions where id = p_id;
  perform public.boost_pro_droit(a, ch);
  delete from public.boost_pro_actions where id = p_id;
  return true;
end $$;

create or replace function public.boost_pro_maj(p_code text, p_chantier int, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; c public.boost_pro_chantiers;
begin
  a := public.boost_qui(p_code); c := public.boost_pro_droit(a, p_chantier);
  if p_data ? 'rappel' then c.rappel := nullif(p_data ->> 'rappel', '')::date; end if;
  if p_data ? 'adresse_chantier' then c.adresse_chantier := left(nullif(trim(p_data ->> 'adresse_chantier'), ''), 300); end if;
  if p_data ? 'repris' then c.repris := (p_data ->> 'repris')::boolean; end if;
  if p_data ? 'issue' then
    c.issue := nullif(p_data ->> 'issue', '');
    c.issue_le := case when c.issue is null then null else (now() at time zone 'Europe/Paris')::date end;
    c.montant := case when c.issue = 'gagne' then greatest(0, (nullif(p_data ->> 'montant', ''))::numeric) end;
    c.motif := case when c.issue = 'perdu' then left(p_data ->> 'motif', 200) end;
    if c.issue is not null then c.rappel := null; end if;
  end if;
  if p_data ? 'atc' then
    if a.role <> 'direction' then raise exception 'Accès réservé à la direction.'; end if;
    if not exists (select 1 from public.boost_acces x where x.nom = p_data ->> 'atc' and x.role in ('atc', 'direction') and not x.retire) then raise exception 'ATC inconnu.'; end if;
    update public.boost_messages set atc = p_data ->> 'atc' where chantier_id = p_chantier;
    c.atc := p_data ->> 'atc'; c.atc_manuel := true;
  end if;
  update public.boost_pro_chantiers set rappel = c.rappel, adresse_chantier = c.adresse_chantier, repris = c.repris, issue = c.issue, issue_le = c.issue_le,
    montant = c.montant, motif = c.motif, atc = c.atc, atc_manuel = c.atc_manuel, maj = now(), maj_par = a.nom where id = p_chantier returning * into c;
  insert into public.boost_journal (par, action, detail) values (a.nom, 'pro', p_data || jsonb_build_object('chantier', p_chantier));
  return to_jsonb(c) - 'cle' - 'created_at';
end $$;

create or replace function public.boost_pro_societe_maj(p_code text, p_societe int, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; s public.boost_pro_societes;
begin
  a := public.boost_qui(p_code);
  if a.role = 'adv' then raise exception 'Accès en lecture seule.'; end if;
  if a.role = 'atc' and not exists (select 1 from public.boost_pro_chantiers c where c.societe_id = p_societe and c.atc = a.nom) then raise exception 'Société introuvable.'; end if;
  update public.boost_pro_societes set
    tel = case when p_data ? 'tel' then left(nullif(trim(p_data ->> 'tel'), ''), 60) else tel end,
    mail = case when p_data ? 'mail' then left(nullif(trim(p_data ->> 'mail'), ''), 200) else mail end,
    contact = case when p_data ? 'contact' then left(nullif(trim(p_data ->> 'contact'), ''), 200) else contact end,
    maj = now(), maj_par = a.nom where id = p_societe returning * into s;
  return to_jsonb(s) - 'cle' - 'created_at';
end $$;

-- ─── Messages ───
create or replace function public.boost_message(p_code text, p_iap int, p_societe int, p_chantier int, p_atc text, p_texte text, p_rappel date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; m public.boost_messages; fil text; atc_r boolean;
begin
  a := public.boost_qui(p_code); atc_r := a.role = 'atc';
  if a.role = 'adv' then raise exception 'Accès en lecture seule.'; end if;
  if nullif(trim(p_texte), '') is null then raise exception 'Le message est vide.'; end if;
  if p_iap is not null then
    if not exists (select 1 from public.boost_iap i where i.id = p_iap and (not atc_r or i.atc = a.nom)) then raise exception 'IAP introuvable.'; end if;
  else
    fil := case when atc_r then a.nom else p_atc end;
    if not exists (select 1 from public.boost_pro_chantiers c where c.societe_id = p_societe and c.atc = fil and (p_chantier is null or c.id = p_chantier)) then raise exception 'Société introuvable.'; end if;
  end if;
  insert into public.boost_messages (iap_id, societe_id, chantier_id, atc, auteur, role, texte, lu_atc, lu_dir)
  values (p_iap, case when p_iap is null then p_societe end, case when p_iap is null then p_chantier end, fil, a.nom, a.role, left(trim(p_texte), 4000),
          case when atc_r then now() end, case when not atc_r then now() end) returning * into m;
  if p_rappel is not null and p_iap is not null then
    insert into public.boost_suivi (iap_id, rappel, maj_par) values (p_iap, p_rappel, a.nom) on conflict (iap_id) do update set rappel = excluded.rappel;
  elsif p_rappel is not null and p_chantier is not null then
    update public.boost_pro_chantiers set rappel = p_rappel where id = p_chantier;
  end if;
  return to_jsonb(m);
end $$;

create or replace function public.boost_messages_lus(p_code text, p_iap int, p_societe int, p_atc text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces;
begin
  a := public.boost_qui(p_code);
  if a.role = 'direction' then
    update public.boost_messages set lu_dir = now() where lu_dir is null and ((p_iap is not null and iap_id = p_iap) or (p_iap is null and societe_id = p_societe and atc = p_atc));
  elsif a.role = 'atc' then
    update public.boost_messages m set lu_atc = now() where lu_atc is null and (
      (p_iap is not null and m.iap_id = p_iap and exists (select 1 from public.boost_iap i where i.id = p_iap and i.atc = a.nom)) or (p_iap is null and m.societe_id = p_societe and m.atc = a.nom));
  end if;
  return true;
end $$;

-- Remet les fils « société » chez l'ATC qui a repris ses chantiers
create or replace function public.boost_pro_suivre_messages()
returns void language sql security definer set search_path = '' as $$
  update public.boost_messages m set atc = c.atc from public.boost_pro_chantiers c where m.chantier_id = c.id and c.atc is not null and m.atc is distinct from c.atc;
  update public.boost_messages m set atc = (select c.atc from public.boost_pro_chantiers c where c.societe_id = m.societe_id and c.atc is not null order by c.date_dt desc limit 1)
   where m.societe_id is not null and m.chantier_id is null
     and not exists (select 1 from public.boost_pro_chantiers c where c.societe_id = m.societe_id and c.atc = m.atc)
     and exists (select 1 from public.boost_pro_chantiers c where c.societe_id = m.societe_id and c.atc is not null);
$$;

-- ─── Direction : à qui vont les lignes d'un nom du fichier ───
create or replace function public.boost_pro_attribuer(p_code text, p_fichier text, p_atc text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces;
begin
  a := public.boost_qui(p_code);
  if a.role <> 'direction' then raise exception 'Accès réservé à la direction.'; end if;
  if nullif(p_atc, '') is not null and not exists (select 1 from public.boost_acces x where x.nom = p_atc and x.role in ('atc', 'direction') and not x.retire) then raise exception 'ATC inconnu.'; end if;
  update public.boost_pro_atc set atc = nullif(p_atc, '') where fichier = p_fichier;
  update public.boost_pro_chantiers set atc = nullif(p_atc, '') where atc_fichier = p_fichier and not atc_manuel;
  perform public.boost_pro_suivre_messages();
  insert into public.boost_journal (par, action, detail) values (a.nom, 'pro_attribution', jsonb_build_object('fichier', p_fichier, 'atc', p_atc));
  return true;
end $$;

-- ─── Direction : import du fichier (lignes Double Trade préparées par la page) ───
-- Ne touche jamais aux saisies : actions, issues, rappels, messages, coordonnées complétées.
create or replace function public.boost_pro_import(p_code text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces; nb int; arch int;
begin
  a := public.boost_qui(p_code);
  if a.role <> 'direction' then raise exception 'Accès réservé à la direction.'; end if;
  if coalesce(jsonb_array_length(p_rows), 0) = 0 then raise exception 'Aucune ligne à importer.'; end if;
  create temp table t_pro on commit drop as select * from jsonb_to_recordset(p_rows) as x(cle text, soc text, nom text, adresse text, cp text, ville text, lat numeric, lng numeric,
    tel text, mail text, contact text, date date, projet text, moa text, valeur numeric, atc text, etat int, note text);

  insert into public.boost_pro_atc (fichier, atc)
  select distinct t.atc, (select x.nom from public.boost_acces x where upper(x.nom) = t.atc and x.role in ('atc', 'direction') and not x.retire limit 1)
  from pg_temp.t_pro t where t.atc is not null on conflict do nothing;

  insert into public.boost_pro_societes as s (cle, nom, adresse, cp, ville, lat, lng, tel, mail, contact)
  select distinct on (soc) soc, nom, adresse, cp, ville, lat, lng,
    (select y.tel from pg_temp.t_pro y where y.soc = t.soc and y.tel is not null order by y.date desc limit 1),
    (select y.mail from pg_temp.t_pro y where y.soc = t.soc and y.mail is not null order by y.date desc limit 1),
    (select y.contact from pg_temp.t_pro y where y.soc = t.soc and y.contact is not null order by y.date desc limit 1)
  from pg_temp.t_pro t order by soc, (lat is null), date desc
  on conflict (cle) do update set nom = excluded.nom, adresse = coalesce(excluded.adresse, s.adresse), cp = coalesce(excluded.cp, s.cp), ville = coalesce(excluded.ville, s.ville),
    lat = coalesce(excluded.lat, s.lat), lng = coalesce(excluded.lng, s.lng), tel = coalesce(s.tel, excluded.tel), mail = coalesce(s.mail, excluded.mail), contact = coalesce(s.contact, excluded.contact);

  insert into public.boost_pro_chantiers as c (cle, societe_id, date_dt, projet, moa, valeur, atc_fichier, atc, etat_fichier, note_fichier)
  select distinct on (t.cle) t.cle, s.id, t.date, t.projet, t.moa, t.valeur, t.atc, p.atc, t.etat, t.note
  from pg_temp.t_pro t join public.boost_pro_societes s on s.cle = t.soc left join public.boost_pro_atc p on p.fichier = t.atc order by t.cle, t.etat desc nulls last
  on conflict (cle) do update set societe_id = excluded.societe_id, projet = excluded.projet, moa = excluded.moa, valeur = excluded.valeur, atc_fichier = excluded.atc_fichier,
    atc = case when c.atc_manuel then c.atc else excluded.atc end, etat_fichier = excluded.etat_fichier, note_fichier = excluded.note_fichier, archive = false;
  get diagnostics nb = row_count;

  update public.boost_pro_chantiers c set archive = true where not archive and not exists (select 1 from pg_temp.t_pro t where t.cle = c.cle);
  get diagnostics arch = row_count;
  perform public.boost_pro_suivre_messages();
  insert into public.boost_journal (par, action, detail) values (a.nom, 'pro_import', jsonb_build_object('lignes', nb, 'archives', arch));
  return jsonb_build_object('lignes', nb, 'archives', arch);
end $$;

-- Clés déjà en base, pour l'aperçu avant import
create or replace function public.boost_pro_cles(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.boost_acces;
begin
  a := public.boost_qui(p_code);
  if a.role <> 'direction' then raise exception 'Accès réservé à la direction.'; end if;
  return coalesce((select jsonb_object_agg(c.cle, jsonb_build_object('id', c.id, 'atc_fichier', c.atc_fichier, 'archive', c.archive)) from public.boost_pro_chantiers c), '{}'::jsonb);
end $$;

revoke all on function public.boost_pro_droit(public.boost_acces, int), public.boost_pro_suivre_messages() from public, anon, authenticated;
grant execute on function public.boost_pro_donnees(text), public.boost_pro_action(text, int, text, date), public.boost_pro_action_suppr(text, int), public.boost_pro_maj(text, int, jsonb),
  public.boost_pro_societe_maj(text, int, jsonb), public.boost_message(text, int, int, int, text, text, date), public.boost_messages_lus(text, int, int, text),
  public.boost_pro_attribuer(text, text, text), public.boost_pro_import(text, jsonb), public.boost_pro_cles(text) to anon, authenticated;

-- ─── Photos des ATC : lues dans PICARD-ATC (tables commerciaux et photos), jamais modifiées ───
-- Correspondance sur le nom ET le prénom (deux Videau). Un ATC ne reçoit que la sienne.
create or replace function public.boost_photos(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.boost_acces;
begin
  a := public.boost_qui(p_code);
  return coalesce((select jsonb_object_agg(x.nom, x.image) from (
    select distinct on (b.nom) b.nom, p.image
    from public.boost_acces b
    join public.commerciaux c on upper(c.nom) = upper(b.nom) and (b.prenom is null or lower(c.prenom) = lower(b.prenom))
    join public.photos p on p.commercial_id = c.id
    where b.role = 'atc' and not b.retire and (a.role <> 'atc' or b.nom = a.nom)
    order by b.nom, c.actif desc) x), '{}'::jsonb);
end $$;
grant execute on function public.boost_photos(text) to anon, authenticated;
