/* ============================================================
   Marché professionnel : tableaux de bord visuels (ATC et direction)
   ============================================================ */
const PICTO = { neuf: '🔴', contact: '📞', rencontre: '🤝', devis: '🧾', gagne: '🏆', perdu: '✖️' };
const REGIONS = { 'Hauts-de-France': '02 59 60 62 80', 'Normandie': '14 27 50 61 76', 'Île-de-France': '75 77 78 91 92 93 94 95', 'Grand Est': '08 10 51 52 54 55 57 67 68 88', 'Bretagne': '22 29 35 56', 'Pays de la Loire': '44 49 53 72 85',
    'Centre-Val de Loire': '18 28 36 37 41 45', 'Bourgogne-Franche-Comté': '21 25 39 58 70 71 89 90', 'Nouvelle-Aquitaine': '16 17 19 23 24 33 40 47 64 79 86 87', 'Auvergne-Rhône-Alpes': '01 03 07 15 26 38 42 43 63 69 73 74', 'Occitanie': '09 11 12 30 31 32 34 46 48 65 66 81 82', 'PACA': '04 05 06 13 83 84', 'Corse': '20' };
const REG_DE = Object.fromEntries(Object.entries(REGIONS).flatMap(([r, d]) => d.split(' ').map(x => [x, r])));
const dep = c => (c.s.cp || '').slice(0, 2);
const joursDepuis = d => Math.round((new Date(auj() + 'T12:00') - new Date(d + 'T12:00')) / 864e5);
const lundi = d => decale(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
const devisMuets = l => l.filter(c => c.etat === 'devis' && joursDepuis(c.act.filter(a => a.type === 'devis').at(-1).date) > 15);

// ─── Briques visuelles ───
const segs = (l, haut) => { const n = l.length || 1; return `<div class="seg ${haut ? 'haut' : ''}">${Object.keys(ETATS).map(k => { const v = l.filter(c => c.etat === k).length, p = v / n * 100; return v ? `<i style="flex:${v};background:${ETATS[k][1]}" class="${k}" tabindex="0" data-tip="${ETATS[k][0]} : ${v} (${pct(v, l.length)} %)">${haut && p >= 8 ? pct(v, l.length) + ' %' : ''}</i>` : ''; }).join('')}</div>`; };
const legende = l => `<div class="leg">${Object.entries(ETATS).map(([k, [n, c]]) => `<span><i style="background:${c}"></i>${PICTO[k]} ${n}${l ? ` <b>${l.filter(x => x.etat === k).length}</b>` : ''}</span>`).join('')}</div>`;

// Entonnoir : combien passent d'une étape à la suivante
function parcours(l) {
    const a = t => l.filter(c => c.act.some(x => t.includes(x.type)) || (t.includes('devis') && c.issue === 'gagne')).length;
    const e = [['📥', 'Reçus', l.length], ['📞', 'Contactés', l.filter(c => c.act.length).length], ['🤝', 'Rencontrés', a(['rencontre', 'presentation'])], ['🧾', 'Devis remis', a(['devis'])], ['🏆', 'Gagnés', l.filter(c => c.issue === 'gagne').length]];
    return etapesFlux(e);
}
// Rythme : 8 semaines, 6 mois, ou les 12 mois d'une année
function rythme(l) {
    const an = +(P.an || auj().slice(0, 4)), act = l.flatMap(c => c.act), cle = d => P.pas === 's' ? lundi(d) : d.slice(0, 7), cles = []; let d = auj();
    if (P.pas === 'a') for (let m = 1; m <= 12; m++) cles.push(`${an}-${String(m).padStart(2, '0')}`);
    else for (let i = 0; i < (P.pas === 'm' ? 6 : 8); i++) { const k = cle(d); cles.unshift(k); d = decale(P.pas === 'm' ? k + '-01' : k, -1); }
    const v = cles.map(k => act.filter(a => cle(a.date) === k)), max = Math.max(1, ...v.map(x => x.length)), ici = cles.indexOf(cle(auj()));
    const nom = (k, long) => P.pas === 's' ? (long ? 'Semaine du ' + jour(k) : court(k)) : new Date(k + '-15').toLocaleDateString('fr-FR', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
    const t = P.pas === 's' ? tendance(l) : cumul(act, an);
    return `<div class="gros"><b>${t.n}</b><span>${t.n > 1 ? 'actions' : 'action'} ${{ s: 'cette semaine', m: 'ce mois-ci', a: 'en ' + an }[P.pas]}<small>${t.txt}</small></span>${P.pas === 'a' ? `<span class="fleches"><button class="btn sm" data-an="${an - 1}" aria-label="Année précédente">‹ ${an - 1}</button>${an < +auj().slice(0, 4) ? `<button class="btn sm" data-an="${an + 1}" aria-label="Année suivante">${an + 1} ›</button>` : ''}</span>` : ''}</div>
    <div class="cols ${P.pas === 'a' ? 'douze' : ''}">${cles.map((k, i) => { const x = v[i], dt = TYPES.map(y => [y[0], x.filter(a => a.type === y[0]).length]).filter(y => y[1]).map(([y, n]) => `${NOM_TYPE[y]} ${n}`).join(', '); return `<div class="col ${i === ici ? 'now' : ''}" tabindex="0" data-tip="${nom(k, true)} : ${pl(x.length, 'action')}${dt ? ' — ' + dt : ''}"><div class="tige"><b>${x.length && (i === ici || x.length === max) ? x.length : ''}</b><i style="height:${x.length / max * 100}%"></i></div><span>${nom(k)}</span></div>`; }).join('')}</div>${v.some(x => x.length) ? '' : `<p class="vide">${act.length ? 'Aucune action sur cette période.' : 'Aucune action enregistrée pour l’instant : le graphique se remplira dès le premier appel.'}</p>`}`;
}
// Total du mois ou de l'année, comparé à la période précédente au même jour
function cumul(act, an) {
    const a = auj(), n = p => act.filter(x => x.date.startsWith(p)).length, ec = (x, y, t) => x === y ? `autant ${t}` : `${x > y ? '▲ +' : '▼ −'}${Math.abs(x - y)} ${t}`;
    if (P.pas === 'm') { const p = decale(a.slice(0, 7) + '-01', -1).slice(0, 7), av = act.filter(x => x.date.startsWith(p) && x.date.slice(8) <= a.slice(8)).length, x = n(a.slice(0, 7)); return { n: x, txt: x || av ? ec(x, av, 'vs mois dernier au même jour') : 'aucune action non plus le mois dernier' }; }
    const cours = an === +a.slice(0, 4), x = n(String(an)), av = act.filter(y => y.date.startsWith(String(an - 1)) && (!cours || y.date.slice(5) <= a.slice(5))).length;
    return { n: x, txt: av ? ec(x, av, `vs ${an - 1}${cours ? ' au même jour' : ''}`) : `aucune action saisie en ${an - 1}` };
}
function tendance(l) {
    const s = lundi(auj()), p = decale(s, -7), act = l.flatMap(c => c.act), n = act.filter(a => a.date >= s).length, j = joursDepuis(s), m = act.filter(a => a.date >= p && a.date <= decale(p, j)).length;
    return { n, txt: m || n ? `${n === m ? 'autant' : `${n > m ? '▲ +' : '▼ −'}${Math.abs(n - m)}`} vs semaine dernière au même jour` : 'aucune action non plus la semaine dernière' };
}
const groupe = (l, f) => { const m = new Map(); l.forEach(c => { const k = f(c); if (k) { const x = m.get(k) || { nom: k, n: 0, c: 0 }; x.n++; x.c += c.act.length ? 1 : 0; m.set(k, x); } }); return m; };
const choixPas = () => `<div class="tabs" id="pas"><button class="tab ${P.pas === 's' ? 'on' : ''}" data-p="s">Semaine</button><button class="tab ${P.pas === 'm' ? 'on' : ''}" data-p="m">Mois</button><button class="tab ${P.pas === 'a' ? 'on' : ''}" data-p="a">Année</button></div>`;

// Le constat du moment : un message principal, un conseil
function constat(s, neufs, n, moi, nom) {
    const [i, t, d, k] = !s.contactes ? ['📞', `Aucun chantier contacté sur ${n}`, moi ? 'Commence par les plus récents : les marchés viennent d’être attribués.' : `${esc(nom)} n’a pas encore enregistré d’action.`, 'late']
        : neufs ? ['📞', `${neufs} chantier${neufs > 1 ? 's' : ''} encore à appeler`, `${pl(s.contactes, 'déjà contacté', 'déjà contactés')} sur ${n}.`, 'warn'] : ['👏', 'Tous les chantiers ont été contactés', 'Place aux relances et aux devis.', 'ok'];
    return `<div class="constat ${k}"><i>${i}</i><div><b>${t}</b><span>${d}</span></div>${neufs ? `<button class="btn sm dark" data-va="neuf">Voir la liste</button>` : ''}</div>`;
}

// ─── Tableau de bord d'un commercial ───
function boardAtc(l, moi, nom) {
    const s = stats(l), ouverts = l.filter(c => !c.issue), rel = ouverts.filter(c => c.rappel && c.rappel <= auj()), retard = rel.filter(c => c.rappel < auj()).length, muets = devisMuets(l).length, t = tendance(l), neufs = ouverts.filter(c => c.etat === 'neuf');
    const nl = P.msg.filter(m => (moi || m.atc === nom) && Fil.compter([m], P.moi.role)).length, histo = parAtc(P.ch).filter(c => !c.actif).length;
    if (!l.length) return `<div class="card empty">📭 <b>Aucun chantier sur cette période.</b><br>Le fichier Double Trade n’en contient pas pour ${moi ? 'toi' : esc(nom)}.${histo ? `<br><button class="btn sm" data-va="histo" style="margin-top:12px">Voir ${pl(histo, 'chantier')} en historique</button>` : ''}</div>`;
    const deps = [...groupe(l, c => dep(c)).values()].sort((a, b) => b.n - a.n), top = deps.slice(0, 8).map(d => ({ ...d, nom: 'Dép. ' + d.nom }));
    return `${constat(s, neufs.length, l.length, moi, nom)}
    <div class="grille g3">${jauge(pct(s.contactes, s.n), 'Contactés', `${s.contactes} sur ${s.n} chantiers`)}${jauge(s.contactes ? pct(l.filter(c => c.act.some(x => ['rencontre', 'presentation'].includes(x.type))).length, s.contactes) : null, 'Rencontrés', s.contactes ? 'parmi les chantiers contactés' : 'après les premiers contacts')}${jauge(s.reussite, 'Réussite', s.reussite == null ? 'aucun chantier gagné ou perdu' : `${s.gagnes} gagné${s.gagnes > 1 ? 's' : ''}, ${s.perdus} perdu${s.perdus > 1 ? 's' : ''}`)}</div>
    <h2 class="sec">${moi ? 'À faire en priorité' : 'Ses priorités'}</h2>
    <div class="grille g4">${tuile('⏰', rel.length, 'à relancer', retard ? `dont ${retard} en retard` : 'rien en retard', 'rappel', retard)}${tuile('📞', neufs.length, 'jamais contactés', `${pl(neufs.filter(c => c.date_dt >= decale(auj(), -30)).length, 'reçu')} depuis 30 jours`, 'neuf')}${tuile('🧾', muets, 'devis sans réponse', 'depuis plus de 15 jours', 'devis', muets)}${tuile('💬', nl, nl > 1 ? 'messages non lus' : 'message non lu', moi ? 'de la direction' : '', 'Messages', nl)}</div>
    <h2 class="sec">Où en sont ${moi ? 'tes' : 'ses'} chantiers</h2>
    <div class="card"><div class="bd">${segs(l, true)}${legende(l)}${parcours(l)}</div></div>
    <div class="row2">${carteB('⚡ Rythme des actions', rythme(l), choixPas())}
    ${carteB('📍 Où sont les sociétés', zones(top) + (deps.length > 8 ? `<p class="vide">et ${deps.length - 8} autres départements</p>` : ''), '<button class="btn sm" data-va="Carte">Voir la carte</button>')}</div>
    <div class="grille g4" style="margin-top:16px">${tuile('🏆', euro(s.montant, 0), 'gagnés HT', pl(s.gagnes, 'chantier'), 'gagne')}${tuile('🧾', l.filter(c => c.etat === 'devis').length, 'devis en attente', 'sans issue renseignée', 'devis')}${tuile('✖️', s.perdus + s.sans, 'perdus ou sans suite', motifTop(l), 'perdu')}${tuile('🗂', histo, 'en historique', 'avant 2025, consultables', 'histo')}</div>`;
}
const motifTop = l => { const m = {}; l.forEach(c => c.motif && (m[c.motif] = (m[c.motif] || 0) + 1)); const x = Object.entries(m).sort((a, b) => b[1] - a[1])[0]; return x ? `1er motif : ${x[0].toLowerCase()}` : 'aucun motif saisi'; };

// ─── Années précédentes : lecture de l'état inscrit dans le fichier ───
const HETATS = { 1: ['🔴', 'Pas contactés', '#e34948'], 4: ['⏰', 'À relancer', '#eda100'], 2: ['👍', 'Intéressés', '#2a78d6'], 5: ['🧾', 'Devis ou commande', '#4a3aa7'], 3: ['✖️', 'Pas intéressés', '#8a90a6'] };
const hE = c => HETATS[c.etat_fichier] ? c.etat_fichier : 1;
const segH = (l, haut) => { const n = l.length || 1; return `<div class="seg ${haut ? 'haut' : ''}">${[1, 4, 2, 5, 3].map(k => { const v = l.filter(c => hE(c) === k).length; return v ? `<i class="${k === 4 ? 'contact' : ''}" style="flex:${v};background:${HETATS[k][2]}" tabindex="0" data-tip="${HETATS[k][1]} : ${v} (${pct(v, l.length)} %)">${haut && v / n >= .08 ? pct(v, l.length) + ' %' : ''}</i>` : ''; }).join('')}</div>`; };
const legH = l => `<div class="leg">${[1, 4, 2, 5, 3].map(k => `<span><i style="background:${HETATS[k][2]}"></i>${HETATS[k][0]} ${HETATS[k][1]}${l ? ` <b>${l.filter(c => hE(c) === k).length}</b>` : ''}</span>`).join('')}</div>`;
function boardPasse(l, un) {
    const an = P.per.slice(1), nom = an || `${annees().at(-1)} à ${annees()[0]}`, n = k => l.filter(c => hE(c) === k).length, vus = l.length - n(1);
    if (!l.length) return `<div class="card empty">📭 <b>Aucun chantier en ${nom} pour cette sélection.</b></div>`;
    const regs = f => { const m = new Map(); l.forEach(c => { const k = f(c); if (k) { const x = m.get(k) || { nom: k, n: 0, c: 0 }; x.n++; x.c += hE(c) > 1 ? 1 : 0; m.set(k, x); } }); return [...m.values()]; };
    const lignes = un ? '' : `<h2 class="sec">Commerciaux</h2><div class="card"><div class="bd">${legH()}<div class="equipe passe">${regs(c => c.atc || '?').sort((a, b) => b.n - a.n).map(a => { const x = l.filter(c => (c.atc || '?') === a.nom), nm = a.nom === '?' ? 'À attribuer' : a.nom; return `<button data-qui="${esc(a.nom)}">${avatar(a.nom)}<span class="nm"><b>${esc(nm)}</b><small>${pl(a.n, 'chantier')}</small></span><span class="br">${segH(x)}</span><span class="ch3"><b>${pct(a.c, a.n)} %</b><small>contactés</small></span></button>`; }).join('')}</div><p class="vide">Par portefeuille actuel : les chantiers d’un ancien commercial apparaissent chez celui qui les a repris.</p></div></div>`;
    return `<div class="constat warn"><i>🗂</i><div><b>${n(4) + n(2) + n(5) ? `${pl(n(4) + n(2) + n(5), 'chantier')} à reprendre peut-être` : 'Aucun chantier à reprendre repéré'}</b><span>À relancer, intéressés ou devis, d’après le fichier (${an ? an : nom}).</span></div></div>
    <div class="grille g4">${jauge(pct(vus, l.length), 'Contactés', `${vus} sur ${l.length}`)}${tuile('⏰', n(4), 'à relancer', 'd’après le fichier', 'h4')}${tuile('👍', n(2), 'intéressés', 'd’après le fichier', 'h2')}${tuile('🧾', n(5), 'devis ou commande', 'd’après le fichier', 'h5')}</div>
    <h2 class="sec">État noté dans le fichier</h2><div class="card"><div class="bd">${segH(l, true)}${legH(l)}</div></div>${lignes}
    <div class="row2">${carteB('📅 Chantiers par année', zones(annees().map(a => { const x = parAtc(P.ch).filter(c => c.date_dt.startsWith(a)); return { nom: a, n: x.length, c: x.filter(c => hE(c) > 1).length }; })))}${carteB(un ? '📍 Départements' : '🗺️ Régions', zones(regs(un ? c => dep(c) && 'Dép. ' + dep(c) : c => REG_DE[dep(c)]).sort((a, b) => b.n - a.n).slice(0, 13)), '<button class="btn sm" data-va="Carte">Voir la carte</button>')}</div>
    <p class="vide">Rencontres, présentations et montants gagnés ne figurent pas dans le fichier : ils ne peuvent pas être calculés pour ces années.</p>`;
}

// ─── Tableau de bord direction ───
function boardDirection(l) {
    const s = stats(l), t = tendance(l), par = parCommercial(l), muets = devisMuets(l), avec = new Set(l.map(c => c.atc));
    const vides = P.atc.map(a => a.nom).filter(n => !avec.has(n)), inactifs = par.filter(a => a.cle !== '?' && a.cle !== 'Direction' && (!a.der || joursDepuis(a.der) > 14)), nl = nonLus();
    const reg = groupe(l, c => REG_DE[dep(c)]), regs = Object.keys(REGIONS).map(r => reg.get(r) || { nom: r, n: 0, c: 0 }).sort((a, b) => b.n - a.n), maigres = regs.filter(r => r.n < 5 && r.nom !== 'Corse');
    const alertes = [
        inactifs.length && ['😴', `<b>${pl(inactifs.length, 'commercial', 'commerciaux')} sans action depuis 14 jours</b>${inactifs.length === par.filter(a => a.cle !== 'Direction').length ? 'Personne n’a encore saisi d’action.' : esc(inactifs.map(a => a.nom).join(', '))}`],
        s.retard && ['⏰', `<b>${pl(s.retard, 'relance')} en retard</b>${esc(par.filter(a => a.retard).map(a => `${a.nom} ${a.retard}`).join(', '))}`],
        muets.length && ['🧾', `<b>${pl(muets.length, 'devis', 'devis')} sans réponse depuis plus de 15 jours</b>${esc([...new Set(muets.map(c => c.atc))].join(', '))}`],
        P.per === 'tout' && maigres.length && ['🗺️', `<b>Presque aucun chantier : ${esc(maigres.map(r => `${r.nom} (${r.n})`).join(', '))}</b>Le fichier Double Trade n’en contient pas plus. À vérifier dans les alertes de l’abonnement.`],
        P.per === 'tout' && vides.length && ['📭', `<b>Sans chantier depuis 2025 : ${esc(vides.join(', '))}</b>Aucune ligne à leur nom dans le fichier.`],
        nl && ['💬', `<b>${pl(nl, 'message non lu', 'messages non lus')}</b>Vos commerciaux attendent peut-être une réponse.`],
    ].filter(Boolean);
    return `<div class="grille g3">${jauge(pct(s.contactes, s.n), 'Chantiers contactés', `${s.contactes} sur ${s.n} reçus`)}${jauge(s.contactes ? pct(l.filter(c => c.act.some(x => ['rencontre', 'presentation'].includes(x.type))).length, s.contactes) : null, 'Rencontrés', s.contactes ? 'parmi les chantiers contactés' : 'après les premiers contacts')}${jauge(s.reussite, 'Taux de réussite', s.reussite == null ? 'aucun chantier gagné ou perdu' : `${s.gagnes} gagnés, ${s.perdus} perdus`)}</div>
    <div class="grille g4" style="margin-top:14px">${tuile('🏆', euro(s.montant, 0), 'gagnés HT', pl(s.gagnes, 'chantier'), 'gagne')}${tuile('🧾', l.filter(c => c.etat === 'devis').length, 'devis en attente', `${muets.length} sans réponse depuis 15 jours`, 'devis')}${tuile('⚡', t.n, t.n > 1 ? 'actions cette semaine' : 'action cette semaine', t.txt)}${tuile('📞', l.filter(c => c.etat === 'neuf').length, 'jamais contactés', 'toutes équipes', 'neuf')}</div>
    ${alertes.length ? `<h2 class="sec">À retenir</h2><div class="alertes">${alertes.map(([i, h]) => `<div class="card"><i>${i}</i><p>${h}</p></div>`).join('')}</div>` : ''}
    <h2 class="sec">Du chantier reçu au chantier gagné</h2><div class="card"><div class="bd">${segs(l, true)}${legende(l)}${parcours(l)}</div></div>
    <h2 class="sec">Commerciaux</h2><div class="card"><div class="bd">${legende()}<div class="equipe">${par.map(a => { const c = l.filter(x => (x.atc || '?') === a.cle), n7 = c.flatMap(x => x.act).filter(x => x.date > decale(auj(), -7)).length; return `<button data-qui="${esc(a.cle)}">${avatar(a.nom)}<span class="nm"><b>${esc(a.nom)}</b><small>${pl(a.n, 'chantier')}</small></span><span class="br">${segs(c)}</span><span class="ch3" title="Chantiers contactés"><b>${pct(a.contactes, a.n)} %</b><small>contactés</small></span><span class="ch3" title="Actions des 7 derniers jours"><b>⚡ ${n7}</b><small>en 7 jours</small></span><span class="ch3"><b>⏰ ${a.retard}</b><small>en retard</small></span><span class="ch3"><b>🏆 ${a.gagnes}</b><small>${a.montant ? euro(a.montant, 0) : 'gagné'}</small></span></button>`; }).join('')}</div>
    <details class="tout"><summary>Voir tous les chiffres</summary><div class="tbl"><table id="atcs">${tableAtc(par)}</table></div></details></div></div>
    <div class="row2">${carteB('⚡ Rythme des actions', rythme(l), choixPas())}${carteB('🗺️ Chantiers par région', zones(regs.map(r => ({ ...r, note: r.n < 5 && r.nom !== 'Corse' && P.per === 'tout' ? 'à vérifier' : '' }))), '<button class="btn sm" data-va="Carte">Voir la carte</button>')}</div>`;
}
const tableAtc = par => `<thead><tr><th>Commercial</th><th class="r">Reçus</th><th class="r">Contactés</th><th class="r">Appelés</th><th class="r">Mails</th><th class="r">Rencontrés</th><th class="r">Présentés</th><th class="r">Devis</th><th class="r">Gagnés</th><th class="r">Perdus</th><th class="r">Réussite</th><th class="r">Montant HT</th><th>Dernière action</th></tr></thead><tbody>${par.map(a => `<tr><td><b>${esc(a.nom)}</b></td>${[a.n, a.contactes, a.appel, a.mail, a.rencontre, a.presentation, a.devis, a.gagnes, a.perdus, a.reussite == null ? '—' : a.reussite + ' %', a.montant ? euro(a.montant, 0) : '—'].map(v => `<td class="r num">${v}</td>`).join('')}<td>${a.der ? jour(a.der) : '<span class="muted">aucune</span>'}</td></tr>`).join('')}</tbody>`;

function rendreBoard() {
    const l = parAtc(perimetre()), un = estAtc() || P.fAtc;
    $('#periodes').innerHTML = PERIODES.map(([k, n]) => `<button class="${P.per === k ? 'on' : ''}" data-per="${k}">${n}</button>`).join('') + `<select class="ans ${passe() ? 'on' : ''}" aria-label="Années précédentes"><option value="" ${passe() ? '' : 'selected'} disabled>Années précédentes</option><option value="h" ${P.per === 'h' ? 'selected' : ''}>Tout l’historique</option>${annees().map(a => `<option value="h${a}" ${P.per === 'h' + a ? 'selected' : ''}>${a}</option>`).join('')}</select>`;
    $('#xReport').classList.toggle('hidden', estAtc());
    const ouvert = $('#board details')?.open;
    $('#board').innerHTML = passe() ? boardPasse(l, un) : un ? boardAtc(l, estAtc(), P.fAtc === '?' ? 'À attribuer' : P.fAtc) : boardDirection(l);
    if (ouvert && $('#board details')) $('#board details').open = true;
}
$('#periodes').onchange = e => { P.per = e.target.value; rendreBoard(); entete(); };
$('#board').onclick = e => {
    const v = e.target.closest('[data-va]'), q = e.target.closest('[data-qui]'), p = e.target.closest('[data-p]');
    const an = e.target.closest('[data-an]');
    if (p || an) { if (p) { P.pas = p.dataset.p; P.an = ''; } else P.an = an.dataset.an; rendreBoard(); }
    else if (q) { P.fAtc = q.dataset.qui; rendre(); scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (v) { const x = v.dataset.va; if (x === 'Carte' && passe()) P.histo = true; if (['Carte', 'Messages'].includes(x)) vue(x); else if (/^h\d$/.test(x)) { P.filtre = 'histo'; P.hEtat = x[1]; P.hAn = P.per.slice(1); P.max = 50; vue('Liste'); } else { P.filtre = v.dataset.va; P.max = 50; vue('Liste'); } scrollTo(0, 0); }
};
