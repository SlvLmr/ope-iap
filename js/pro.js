/* ============================================================
   Marché professionnel : mini CRM des chantiers Double Trade (ATC, direction, ADV)
   ============================================================ */
const DEBUT = '2025-01-01'; // liste de travail à partir de cette date ; avant = historique consultable
const $ = s => document.querySelector(s);
const P = { moi: null, ch: [], soc: new Map(), msg: [], atc: [], attr: [], vue: '', filtre: 'neuf', q: '', fAtc: '', per: 'tout', pas: 's', max: 50, sel: new Set(), masques: new Set(), ouvert: null };
const TYPES = [['appel', 'Appel', '📞'], ['mail', 'Mail', '✉️'], ['rencontre', 'Rencontre', '🤝'], ['presentation', 'Présent.', '📋'], ['devis', 'Devis', '🧾']];
const NOM_TYPE = { appel: 'Appel', mail: 'Mail', rencontre: 'Rencontre', presentation: 'Présentation', devis: 'Devis' };
const ETATS = { neuf: ['Pas encore contacté', '#e5484d'], contact: ['Contacté', '#f0a020'], rencontre: ['Rencontré / présenté', '#3b6cf6'], devis: ['Devis en cours', '#7a5af8'], gagne: ['Gagné', '#12a150'], perdu: ['Perdu / sans suite', '#8a90a6'] };
const RANG = ['perdu', 'neuf', 'contact', 'rencontre', 'devis', 'gagne'];
const ETAT_FICHIER = { 2: 'Intérêt pour le produit', 3: 'N’est pas intéressé', 4: 'À relancer', 5: 'Devis ou commande en cours' };
const MOTIFS = ['Prix', 'Concurrent en place', 'Délai', 'Produit non adapté', 'Fabrique lui-même', 'Chantier annulé', 'Arrivé trop tard', 'Autre'];
const auj = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
const jour = d => d ? new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const court = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const decale = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const telHref = t => 'tel:' + String(t || '').replace(/[^\d+]/g, '');
const estAtc = () => P.moi.role === 'atc', lecture = () => P.moi.role === 'adv';
const adr = s => adresseTexte(s.adresse, [s.cp, s.ville].filter(Boolean).join(' '));
const nomCh = c => c.projet || c.moa || 'Chantier du ' + jour(c.date_dt);
const puce = e => `<span class="et" style="--c:${ETATS[e][1]}">${ETATS[e][0]}</span>`;
const scripts = {}; // chaque bibliothèque n'est chargée qu'une fois, même demandée plusieurs fois
const charger1 = src => scripts[src] ||= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; s.remove(); ko(new Error('Chargement impossible, vérifiez la connexion.')); }; document.head.appendChild(s); });

// ─── Connexion ───
async function demarrer(code) {
    $('#loginErr').textContent = '';
    try { P.moi = await API.connexion(code); }
    catch (e) { API.deconnexion(); $('#login').classList.remove('hidden'); if (code) $('#loginErr').textContent = e.message; return; }
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
    $('#qui').textContent = P.moi.nom;
    $('#lienRes').href = estAtc() ? 'atc.html?u=res' : 'suivi.html';
    if (!estAtc()) { P.filtre = 'tous'; document.querySelectorAll('.sel-atc').forEach(x => x.classList.remove('hidden')); }
    await charger(); vue(estAtc() ? 'Liste' : 'Board');
    setInterval(() => { if (!document.hidden && !P.ouvert && !document.activeElement?.matches('input, textarea, select')) charger(true); }, 300000);
}
$('#loginForm').onsubmit = e => { e.preventDefault(); demarrer($('#code').value); };
$('#logout').onclick = () => { API.deconnexion(); location.href = 'pro.html'; };
$('#refresh').onclick = async () => { await charger(); toast('À jour ✓'); };

async function charger(silencieux) {
    try {
        const d = await API.pro.donnees();
        P.soc = new Map(d.societes.map(s => [s.id, { ...s, ch: [] }])); P.msg = d.messages; P.atc = d.atc; P.attr = d.attributions;
        const act = {}; d.actions.forEach(a => (act[a.chantier_id] ||= []).push(a));
        P.ch = d.chantiers.map(c => { c.act = act[c.id] || []; c.s = P.soc.get(c.societe_id); c.s.ch.push(c); return calc(c); });
        rendre();
    } catch (e) { if (!silencieux) toast(e.message, true); }
}
function calc(c) {
    const a = t => c.act.some(x => t.includes(x.type));
    c.etat = c.issue === 'gagne' ? 'gagne' : c.issue ? 'perdu' : a(['devis']) ? 'devis' : a(['rencontre', 'presentation']) ? 'rencontre' : a(['appel', 'mail']) ? 'contact' : 'neuf';
    c.actif = (c.date_dt >= DEBUT || c.repris) && (!c.archive || c.act.length > 0 || !!c.issue);
    return c;
}
const msgSoc = (soc, atc) => P.msg.filter(m => m.societe_id === soc && m.atc === atc);
const nonLus = () => Fil.compter(P.msg, P.moi.role);

// ─── Vues ───
const VUES = () => estAtc() ? [['Liste', 'Mes chantiers'], ['Carte', 'Carte'], ['Messages', 'Messages']]
    : [['Board', 'Report'], ['Liste', 'Chantiers'], ['Carte', 'Carte'], ['Messages', 'Messages'], ...(P.moi.role === 'direction' ? [['Import', 'Import & attributions']] : [])];
function vue(v) { P.vue = v; ['Board', 'Liste', 'Carte', 'Messages', 'Import'].forEach(k => $('#v' + k).classList.toggle('hidden', k !== v)); rendre(); }
function rendre() {
    if (!P.vue) return;
    const n = nonLus();
    $('#vues').innerHTML = VUES().map(([k, l]) => `<button class="tab ${P.vue === k ? 'on' : ''}" data-v="${k}">${l}${k === 'Messages' && n ? ` <span class="nb">${n}</span>` : ''}</button>`).join('');
    const act = P.ch.filter(c => c.actif);
    $('#titre').textContent = estAtc() ? `Bonjour ${P.moi.prenom || P.moi.nom} 👋` : 'Marché professionnel';
    $('#sous').textContent = `${act.length} chantiers depuis 2025 chez ${new Set(act.map(c => c.societe_id)).size} sociétés · source Double Trade`;
    document.querySelectorAll('.sel-atc').forEach(s => { s.innerHTML = `<option value="">Tous les commerciaux</option>` + [...new Set(P.ch.map(c => c.atc || ''))].sort().map(a => `<option value="${esc(a || '?')}" ${P.fAtc === (a || '?') ? 'selected' : ''}>${esc(a || 'À attribuer')}</option>`).join(''); });
    ({ Board: rendreBoard, Liste: rendreListe, Carte: rendreCarte, Messages: rendreMessages, Import: rendreImport })[P.vue]();
}
$('#vues').onclick = e => { const b = e.target.closest('[data-v]'); if (b) vue(b.dataset.v); };
document.querySelectorAll('.sel-atc').forEach(s => s.onchange = () => { P.fAtc = s.value; P.max = 50; rendre(); });
const parAtc = l => P.fAtc ? l.filter(c => (c.atc || '?') === P.fAtc) : l;

// ─── Liste des chantiers ───
const enCours = c => c.actif && !c.issue;
const FILTRES = [
    ['neuf', 'À contacter', c => enCours(c) && c.etat === 'neuf'],
    ['rappel', 'À relancer', c => enCours(c) && c.rappel && c.rappel <= auj()],
    ['cours', 'En cours', c => enCours(c) && c.etat !== 'neuf'],
    ['devis', 'Devis', c => enCours(c) && c.etat === 'devis'],
    ['gagne', 'Gagnés', c => c.issue === 'gagne'],
    ['perdu', 'Perdus / sans suite', c => c.issue && c.issue !== 'gagne'],
    ['nouveau', 'Nouveaux (30 j)', c => c.actif && c.date_dt >= decale(auj(), -30)],
    ['tous', 'Tous', c => c.actif],
    ['histo', 'Historique', c => !c.actif],
];
function rendreListe() {
    const l = parAtc(P.ch), a = l.filter(c => c.actif), n = a.length, co = a.filter(c => c.act.length).length;
    const g = a.filter(c => c.issue === 'gagne'), pe = a.filter(c => c.issue === 'perdu').length;
    $('#kpis').innerHTML = kpis([
        ['Contactés', co, `sur ${n} chantiers`, pct(co, n)],
        ['Rencontrés', a.filter(c => c.act.some(x => x.type === 'rencontre')).length, 'au moins une rencontre'],
        ['Devis en cours', a.filter(c => c.etat === 'devis').length, 'en attente de réponse'],
        ['Gagnés', g.length, euro(g.reduce((t, c) => t + (+c.montant || 0), 0), 0) + ' HT'],
        ['Taux de réussite', g.length + pe ? pct(g.length, g.length + pe) + ' %' : '—', 'gagnés sur gagnés + perdus'],
    ]);
    $('#filtres').innerHTML = FILTRES.map(([k, nom, f]) => `<button class="tab ${P.filtre === k ? 'on' : ''}" data-f="${k}">${nom} <b>${l.filter(f).length}</b></button>`).join('');
    const f = FILTRES.find(x => x[0] === P.filtre)[2], due = c => c.rappel && c.rappel <= auj() && !c.issue ? 0 : 1;
    const rows = l.filter(f).filter(c => !P.q || [c.s.nom, c.s.ville, c.s.cp, c.s.contact, c.projet, c.moa].join(' ').toLowerCase().includes(P.q))
        .sort((x, y) => due(x) - due(y) || y.date_dt.localeCompare(x.date_dt));
    $('#list').innerHTML = (rows.slice(0, P.max).map(carte).join('') || `<div class="card empty">${P.filtre === 'rappel' ? 'Aucune relance prévue aujourd’hui.' : 'Rien ici pour le moment.'}</div>`)
        + (rows.length > P.max ? `<button class="btn" id="plus" style="justify-self:center">Afficher la suite (${rows.length - P.max})</button>` : '');
    if ($('#plus')) $('#plus').onclick = () => { P.max += 100; rendreListe(); };
}
const kpis = l => l.map(([t, v, s, p]) => `<div class="card kpi"><div class="l">${t}</div><div class="v num">${v}</div><div class="s">${s}</div>${p == null ? '' : `<div class="bar"><i style="width:${p}%"></i></div>`}</div>`).join('');
function etapes(c) {
    return TYPES.map(([k, n, i]) => { const x = c.act.filter(a => a.type === k), d = x.at(-1); return `<button class="stp ${d ? 'on' : ''}" data-step="${k}" ${lecture() ? 'disabled' : ''} title="${d ? `${x.length} × ${NOM_TYPE[k]}, dernier le ${jour(d.date)}` : 'Enregistrer : ' + NOM_TYPE[k]}"><span class="i">${i}</span><span class="n">${n}</span><span class="d">${d ? court(d.date) + (x.length > 1 ? ` ×${x.length}` : '') : ''}</span></button>`; }).join('');
}
function carte(c) {
    const s = c.s, m = Fil.compter(msgSoc(s.id, c.atc), P.moi.role), tm = msgSoc(s.id, c.atc).length;
    return `<div class="card ch" data-id="${c.id}">
        <input type="checkbox" class="coche" data-sel="${s.id}" ${P.sel.has(s.id) ? 'checked' : ''} aria-label="Ajouter ${esc(s.nom)} à la tournée" title="Ajouter à la tournée">
        <div><div class="r">${esc(s.nom)} ${puce(c.etat)}${m ? `<span class="nb" title="Messages non lus">${m}</span>` : ''}</div>
            <div class="p">${esc(nomCh(c))}</div>
            <div class="c"><span>${jour(c.date_dt)}</span>${c.moa && c.projet ? `<span>${esc(c.moa)}</span>` : ''}
                ${adr(s) ? `<a href="${itineraire(adr(s))}" target="_blank" rel="noopener" title="Itinéraire vers la société">📍 ${esc([s.cp, s.ville].filter(Boolean).join(' ') || s.adresse)}</a>` : ''}
                ${s.tel ? `<a href="${telHref(s.tel)}">📞 ${esc(s.tel)}</a>` : ''}
                ${estAtc() ? '' : `<span>👤 ${esc(c.atc || 'À attribuer')}</span>`}${tm ? `<span>💬 ${tm}</span>` : ''}
                ${c.rappel && !c.issue ? `<span class="${c.rappel <= auj() ? 'rappel' : ''}">⏰ ${jour(c.rappel)}</span>` : ''}${c.issue === 'gagne' && c.montant ? `<span class="chip ok">${euro(c.montant, 0)} HT</span>` : ''}</div></div>
        <div class="steps">${etapes(c)}</div>
        <button class="more" data-open aria-label="Ouvrir la fiche">›</button></div>`;
}
$('#filtres').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { P.filtre = b.dataset.f; P.max = 50; rendreListe(); } };
$('#q').oninput = e => { P.q = e.target.value.trim().toLowerCase(); P.max = 50; rendreListe(); };
$('#list').onclick = e => {
    const k = e.target.closest('.ch'); if (!k) return; const c = P.ch.find(x => x.id === +k.dataset.id), st = e.target.closest('[data-step]');
    if (st) { st.classList.contains('on') ? fiche(c.s.id, c.id) : agir(c, st.dataset.step); }
    else if (!e.target.closest('a, input')) fiche(c.s.id, c.id);
};
$('#list').onchange = e => { if (e.target.dataset.sel) cocher(+e.target.dataset.sel, e.target.checked); };

async function agir(c, type, date) {
    try {
        const x = await API.pro.action(c.id, type, date); c.act.push(x); c.act.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id); calc(c);
        toast(`${NOM_TYPE[type]} du ${jour(x.date)} enregistré${['rencontre', 'presentation'].includes(type) ? 'e' : ''} ✓`); apres();
    } catch (e) { toast(e.message, true); }
}
async function maj(c, data, texte) {
    try { const r = await API.pro.maj(c.id, data); Object.assign(c, r); calc(c); toast(texte || 'Enregistré ✓'); apres(); }
    catch (e) { toast(e.message, true); }
}
function apres() { rendre(); if (P.ouvert) dessinerFiche(); }

// ─── Tournée ───
const maxTour = () => matchMedia('(pointer: coarse)').matches ? 4 : 10;
function cocher(id, oui) {
    if (oui && P.sel.size >= maxTour()) { toast(`Google Maps accepte ${maxTour()} étapes au maximum sur cet appareil.`, true); return rendreListe(); }
    if (oui && !adr(P.soc.get(id))) { toast('Pas d’adresse pour cette société.', true); return rendreListe(); }
    oui ? P.sel.add(id) : P.sel.delete(id);
    document.querySelectorAll(`[data-sel="${id}"]`).forEach(x => x.checked = oui); rendreTour();
}
function rendreTour() {
    const l = [...P.sel].map(i => P.soc.get(i)).filter(Boolean); $('#tournee').classList.toggle('hidden', !l.length); if (!l.length) return;
    // Étapes rangées de proche en proche, à partir de la première cochée
    const o = [l.shift()]; while (l.length) { const d = o.at(-1); l.sort((a, b) => Math.hypot(a.lat - d.lat, a.lng - d.lng) - Math.hypot(b.lat - d.lat, b.lng - d.lng)); o.push(l.shift()); }
    $('#tourneeTxt').textContent = `${o.length} étape${o.length > 1 ? 's' : ''}`;
    const v = o.slice(0, -1).map(adr).join('|'); $('#tourneeGo').href = itineraire(adr(o.at(-1))) + (v ? '&waypoints=' + encodeURIComponent(v) : '');
}
$('#tourneeVide').onclick = () => { P.sel.clear(); rendreTour(); rendre(); };

// ─── Fiche société ───
function fiche(soc, ch) {
    const s = P.soc.get(soc), c = P.ch.find(x => x.id === ch) || s.ch.find(x => x.actif) || s.ch[0];
    P.ouvert = { soc, ch: c.id, atc: c.atc, ouverts: new Set([c.id]) }; $('#modal').classList.remove('hidden'); document.body.style.overflow = 'hidden'; dessinerFiche(); $('#sheet').scrollTop = 0;
    Fil.lire(msgSoc(soc, c.atc), { societe: soc, atc: c.atc }, P.moi).then(ok => ok && rendre());
}
function fermer() { P.ouvert = null; $('#modal').classList.add('hidden'); document.body.style.overflow = ''; }
$('#modal').onclick = e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) fermer(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && P.ouvert) fermer(); });

function dessinerFiche() {
    const o = P.ouvert, s = P.soc.get(o.soc), L = s.ch.slice().sort((a, b) => (b.id === o.ch) - (a.id === o.ch) || b.date_dt.localeCompare(a.date_dt)), ro = lecture() ? 'disabled' : '';
    const brouillon = $('#sheet .ecrire textarea')?.value || '', haut = $('#sheet').scrollTop;
    const nomsFil = L.filter(c => c.atc === o.atc).map(c => ({ id: c.id, nom: nomCh(c) })), msgs = msgSoc(s.id, o.atc), a = adr(s);
    $('#sheet').innerHTML = `<header><h3>${esc(s.nom)}</h3>${estAtc() ? '' : `<span class="chip">👤 ${esc(o.atc || 'À attribuer')}</span>`}<button class="btn sm ghost" data-close aria-label="Fermer">✕</button></header>
    <div class="body">
        <div class="grid2">
            <div class="bloc"><h4>Coordonnées</h4><div style="display:grid;gap:10px">
                <label class="champ">Contact<input class="input" data-soc="contact" value="${esc(s.contact || '')}" placeholder="Nom de l’interlocuteur" ${ro}></label>
                <label class="champ">Téléphone<input class="input" data-soc="tel" type="tel" value="${esc(s.tel || '')}" placeholder="À compléter" ${ro}></label>
                <label class="champ">Mail<input class="input" data-soc="mail" type="email" value="${esc(s.mail || '')}" placeholder="À compléter" ${ro}></label>
                <div class="actions">${s.tel ? `<a class="btn sm primary" href="${telHref(s.tel)}">📞 Appeler</a>` : `<a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(`${s.nom} ${s.ville || ''} téléphone`)}">🔎 Chercher le numéro</a>`}
                    ${s.mail ? `<a class="btn sm" href="mailto:${esc(s.mail)}">✉️ Écrire</a>` : ''}</div>
            </div></div>
            <div class="bloc"><h4>S’y rendre</h4>
                ${a ? `<p style="margin:0 0 12px;font-size:14px">${esc(s.adresse || '')}<br>${esc([s.cp, s.ville].filter(Boolean).join(' '))}</p>
                <div class="actions"><a class="btn sm primary" href="${itineraire(a)}" target="_blank" rel="noopener">🧭 Google Maps</a><a class="btn sm" href="https://waze.com/ul?navigate=yes&q=${encodeURIComponent(a)}" target="_blank" rel="noopener">Waze</a>
                <button class="btn sm" id="fTour">${P.sel.has(s.id) ? '✓ Dans la tournée' : '+ Tournée'}</button></div>
                <p class="muted" style="font-size:12px;margin:12px 0 0">Adresse de la société, pas du chantier.</p>` : '<p class="muted">Pas d’adresse dans le fichier.</p>'}
            </div>
        </div>
        <div class="bloc"><h4>Messages</h4>${Fil.html(msgs, { moi: P.moi, chantiers: nomsFil, actif: o.ch })}</div>
        <div style="display:grid;gap:10px"><h4 style="margin:4px 0 0">${L.length} chantier${L.length > 1 ? 's' : ''}</h4>${L.map(c => blocCh(c, o.ouverts.has(c.id))).join('')}</div>
    </div>`;
    $('#sheet').scrollTop = haut;
    const ta = $('#sheet .ecrire textarea'); if (ta) ta.value = brouillon;
    Fil.brancher($('#sheet'), { societe: s.id, atc: o.atc }, (m, r) => { P.msg.push(m); $('#sheet .ecrire textarea').value = ''; const c = P.ch.find(x => x.id === m.chantier_id); if (r && c) c.rappel = r; apres(); });
    const f = $('#sheet .fil'); if (f) f.scrollTop = f.scrollHeight;
    if ($('#fTour')) $('#fTour').onclick = () => { cocher(s.id, !P.sel.has(s.id)); dessinerFiche(); };
}
function blocCh(c, ouvert) {
    const ro = lecture() ? 'disabled' : '';
    return `<details class="chf" data-ch="${c.id}" ${ouvert ? 'open' : ''}><summary><span>${esc(nomCh(c))}<small>${jour(c.date_dt)}${c.moa && c.projet ? ' · ' + esc(c.moa) : ''}${c.valeur ? ' · lot de ' + euro(c.valeur, 0) : ''}</small></span>${puce(c.etat)}</summary><div class="in">
        ${c.etat_fichier > 1 || c.note_fichier ? `<div class="muted" style="font-size:13px">Dans le fichier : ${esc([ETAT_FICHIER[c.etat_fichier], c.note_fichier].filter(Boolean).join(' · '))}</div>` : ''}
        ${!c.actif && !lecture() ? `<div><button class="btn sm" data-reprendre>↩ Remettre dans la liste de travail</button></div>` : ''}
        ${lecture() ? '' : `<label class="champ" style="max-width:190px">Date de l’action<input type="date" class="input" data-date value="${auj()}" max="${auj()}"></label>`}
        <div class="steps">${etapes(c)}</div>
        ${c.act.length ? `<div class="hist">${c.act.slice().reverse().map(x => `<span>${NOM_TYPE[x.type]} · ${jour(x.date)}${x.par !== c.atc ? ' · ' + esc(x.par) : ''}${lecture() ? '' : `<button data-suppr="${x.id}" title="Supprimer cette action" aria-label="Supprimer cette action">✕</button>`}</span>`).join('')}</div>` : ''}
        <div class="grid2">
            <label class="champ">À relancer le<input type="date" class="input" data-maj="rappel" value="${c.rappel || ''}" ${ro}></label>
            <label class="champ">Adresse du chantier<input class="input" data-maj="adresse_chantier" value="${esc(c.adresse_chantier || '')}" placeholder="À compléter si besoin" ${ro}></label>
        </div>
        ${c.adresse_chantier ? `<div><a class="btn sm" href="${itineraire(c.adresse_chantier)}" target="_blank" rel="noopener">🧭 Itinéraire vers le chantier</a></div>` : ''}
        ${lecture() ? '' : c.issue ? `<div class="issue"><b>${{ gagne: '🏆 Gagné', perdu: 'Perdu', sans_suite: 'Sans suite' }[c.issue]}</b> le ${jour(c.issue_le)}${c.montant ? ' · ' + euro(c.montant, 0) + ' HT' : ''}${c.motif ? ' · ' + esc(c.motif) : ''}<button class="btn sm" data-issue="">Rouvrir</button></div>`
            : `<div class="issue"><input class="input" data-montant inputmode="decimal" placeholder="Montant HT (€)" aria-label="Montant HT"><button class="btn sm" data-issue="gagne">🏆 Gagné</button></div>
               <div class="issue"><select class="input" data-motif aria-label="Motif"><option value="">Motif de la perte…</option>${MOTIFS.map(m => `<option>${m}</option>`).join('')}</select><button class="btn sm" data-issue="perdu">Perdu</button><button class="btn sm ghost" data-issue="sans_suite">Sans suite</button></div>`}
        ${P.moi.role === 'direction' ? `<label class="champ" style="max-width:260px">Confier ce chantier à<select class="input" data-maj="atc"><option value="" disabled ${c.atc ? '' : 'selected'}>À attribuer</option>${[...P.atc.map(x => x.nom), 'Direction'].map(n => `<option ${n === c.atc ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
    </div></details>`;
}
$('#sheet').addEventListener('toggle', e => { if (P.ouvert && e.target.dataset?.ch) P.ouvert.ouverts[e.target.open ? 'add' : 'delete'](+e.target.dataset.ch); }, true);
$('#sheet').addEventListener('click', async e => {
    const d = e.target.closest('[data-ch]'); if (!d) return; const c = P.ch.find(x => x.id === +d.dataset.ch);
    const st = e.target.closest('[data-step]'), su = e.target.closest('[data-suppr]'), is = e.target.closest('[data-issue]');
    if (st) agir(c, st.dataset.step, d.querySelector('[data-date]').value);
    else if (su) { try { await API.pro.actionSuppr(+su.dataset.suppr); c.act = c.act.filter(x => x.id !== +su.dataset.suppr); calc(c); toast('Action supprimée'); apres(); } catch (x) { toast(x.message, true); } }
    else if (e.target.closest('[data-reprendre]')) maj(c, { repris: true }, 'Chantier remis dans la liste ✓');
    else if (is) {
        const k = is.dataset.issue;
        if (k === 'gagne') { const m = parseFloat(d.querySelector('[data-montant]').value.replace(/[\s\u202f€]/g, '').replace(',', '.')); if (!(m > 0)) return toast('Indiquez le montant HT gagné.', true); maj(c, { issue: k, montant: m }, 'Bravo, chantier gagné 🎉'); }
        else if (k === 'perdu') { const m = d.querySelector('[data-motif]').value; if (!m) return toast('Choisissez le motif de la perte.', true); maj(c, { issue: k, motif: m }); }
        else maj(c, { issue: k });
    }
});
$('#sheet').addEventListener('change', async e => {
    const el = e.target;
    if (el.dataset.soc) { try { Object.assign(P.soc.get(P.ouvert.soc), await API.pro.societe(P.ouvert.soc, { [el.dataset.soc]: el.value })); toast('Coordonnées enregistrées ✓'); apres(); } catch (x) { toast(x.message, true); } }
    else if (el.dataset.maj) {
        const c = P.ch.find(x => x.id === +el.closest('[data-ch]').dataset.ch);
        if (el.dataset.maj === 'atc') { P.msg.filter(m => m.chantier_id === c.id).forEach(m => m.atc = el.value); if (c.id === P.ouvert.ch) P.ouvert.atc = el.value; await maj(c, { atc: el.value }, `Confié à ${el.value} ✓`); }
        else maj(c, { [el.dataset.maj]: el.value });
    }
});

// ─── Carte ───
let map, couche;
// Cadre sur le cœur du secteur : les 5 % de points les plus excentrés ne forcent pas le dézoom
const coeur = b => { if (b.length < 20) return b; const q = (i, p) => b.map(x => x[i]).sort((x, y) => x - y)[Math.round((b.length - 1) * p)]; return [[q(0, .05), q(1, .05)], [q(0, .95), q(1, .95)]]; };
async function rendreCarte() {
    const l = parAtc(P.ch.filter(c => c.actif)), par = new Map();
    l.forEach(c => { const e = par.get(c.societe_id) || { s: c.s, ch: [], etat: 'perdu' }; e.ch.push(c); if (RANG.indexOf(c.etat) > RANG.indexOf(e.etat)) e.etat = c.etat; par.set(c.societe_id, e); });
    const pts = [...par.values()], ok = pts.filter(e => e.s.lat != null);
    $('#legende').innerHTML = Object.entries(ETATS).map(([k, [n, c]]) => `<button class="tab ${P.masques.has(k) ? '' : 'on'}" data-e="${k}" style="--c:${c}" aria-pressed="${!P.masques.has(k)}">${n} <b>${pts.filter(e => e.etat === k).length}</b></button>`).join('');
    $('#carteNote').textContent = `Un point par société, placé sur sa commune. Survolez pour voir les infos, cliquez pour ouvrir la fiche.${pts.length > ok.length ? ` ${pts.length - ok.length} société(s) sans commune reconnue ne sont pas affichées.` : ''}`;
    try { await charger1('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'); } catch (e) { return toast(e.message, true); }
    if (P.vue !== 'Carte') return;
    const neuve = !map;
    if (neuve) {
        map = L.map('carte', { preferCanvas: true }).setView([46.6, 2.5], 6);
        L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}', { maxZoom: 18, attribution: '© IGN Géoplateforme' }).addTo(map);
        couche = L.layerGroup().addTo(map);
    }
    map.invalidateSize(); couche.clearLayers(); const pris = {}, vis = ok.filter(e => !P.masques.has(e.etat)), bornes = [];
    vis.sort((a, b) => RANG.indexOf(a.etat) - RANG.indexOf(b.etat)).forEach(e => {
        // Plusieurs sociétés dans la même commune : points écartés en spirale
        const s = e.s, k = s.lat + ',' + s.lng, i = pris[k] = (pris[k] ?? -1) + 1, r = .006 * Math.sqrt(i), t = i * 2.4, pos = [+s.lat + r * Math.sin(t), +s.lng + 1.4 * r * Math.cos(t)];
        const der = e.ch.flatMap(c => c.act).sort((a, b) => b.date.localeCompare(a.date))[0];
        const info = `<div class="bulle"><b>${esc(s.nom)}</b><br>${puce(e.etat)}<br>${esc([s.cp, s.ville].filter(Boolean).join(' '))}${s.contact ? '<br>👤 ' + esc(s.contact) : ''}${s.tel ? '<br>📞 ' + esc(s.tel) : ''}<br>${e.ch.length} chantier${e.ch.length > 1 ? 's' : ''} : ${esc(nomCh(e.ch[0]).slice(0, 90))}<br><span class="muted">${der ? `Dernière action : ${NOM_TYPE[der.type].toLowerCase()} le ${jour(der.date)}` : 'Aucune action'}${estAtc() ? '' : ' · ' + esc(e.ch[0].atc || 'À attribuer')}</span></div>`;
        const m = L.circleMarker(pos, { radius: 7, color: '#fff', weight: 1.5, fillColor: ETATS[e.etat][1], fillOpacity: .95 }).addTo(couche);
        if (matchMedia('(hover: hover)').matches) { m.bindTooltip(info, { direction: 'top', opacity: 1 }); m.on('click', () => fiche(s.id, e.ch[0].id)); }
        else m.bindPopup(`${info}<button class="btn sm primary" data-fiche="${s.id}">Ouvrir la fiche</button> <a class="btn sm" href="${itineraire(adr(s))}" target="_blank" rel="noopener">🧭 Y aller</a>`);
        if (s.lat > 40) bornes.push(pos);
    });
    const cle = P.fAtc; if ((neuve || map._cle !== cle) && bornes.length) { map.fitBounds(coeur(bornes), { padding: [30, 30], maxZoom: 10, animate: false }); map._cle = cle; }
}
$('#carte').addEventListener('click', e => { const b = e.target.closest('[data-fiche]'); if (b) fiche(+b.dataset.fiche); });
$('#legende').onclick = e => { const b = e.target.closest('[data-e]'); if (b) { P.masques.has(b.dataset.e) ? P.masques.delete(b.dataset.e) : P.masques.add(b.dataset.e); rendreCarte(); } };

// ─── Messages ───
function rendreMessages() {
    const fils = new Map();
    P.msg.forEach(m => { const k = m.iap_id ? 'i' + m.iap_id : 's' + m.societe_id + '|' + m.atc; (fils.get(k) || fils.set(k, []).get(k)).push(m); });
    const l = [...fils.values()].sort((a, b) => (Fil.compter(b, P.moi.role) > 0) - (Fil.compter(a, P.moi.role) > 0) || b.at(-1).created_at.localeCompare(a.at(-1).created_at));
    $('#threads').innerHTML = l.length ? l.map(f => { const m = f.at(-1), n = Fil.compter(f, P.moi.role), i = P.msg.indexOf(m); return `<button class="card thread" data-m="${i}"><span style="min-width:0"><b>${esc(m.raison || P.soc.get(m.societe_id)?.nom || '')}</b> <span class="chip">${m.iap_id ? 'Résidentiel' : 'Professionnel'}</span>${estAtc() ? '' : ` <span class="muted">${esc(m.atc || '')}</span>`}<div class="d"><b>${esc(m.auteur)}</b> : ${esc(m.texte)}</div></span><span class="muted" style="font-size:12px;text-align:right">${Fil.quand(m.created_at)}<br>${n ? `<span class="nb">${n}</span>` : ''}</span></button>`; }).join('')
        : '<div class="card empty">Aucun message. Écrivez depuis la fiche d’une société : l’ATC et la direction voient le même fil.</div>';
}
$('#threads').onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return; const m = P.msg[+b.dataset.m];
    if (m.societe_id) { const s = P.soc.get(m.societe_id); fiche(s.id, (s.ch.find(c => c.id === m.chantier_id) || s.ch.find(c => c.atc === m.atc) || s.ch[0]).id); return; }
    const f = P.msg.filter(x => x.iap_id === m.iap_id);
    Fil.ouvrir({ titre: m.raison, sous: `Résidentiel · ${m.atc}`, msgs: f, cible: { iap: m.iap_id }, moi: P.moi, change: x => { if (x) P.msg.push({ ...x, raison: m.raison, atc: m.atc }); rendre(); } });
};

// ─── Report direction ───
const PERIODES = [['tout', '2025 et 2026', () => true], ['2026', '2026', c => c.date_dt >= '2026'], ['2025', '2025', c => c.date_dt.startsWith('2025')], ['90', '90 derniers jours', c => c.date_dt >= decale(auj(), -90)]];
function stats(l) {
    const a = t => l.filter(c => c.act.some(x => x.type === t)).length, g = l.filter(c => c.issue === 'gagne'), p = l.filter(c => c.issue === 'perdu').length, co = l.filter(c => c.act.length).length;
    return { n: l.length, contactes: co, appel: a('appel'), mail: a('mail'), rencontre: a('rencontre'), presentation: a('presentation'), devis: a('devis'), gagnes: g.length, perdus: p, sans: l.filter(c => c.issue === 'sans_suite').length,
        montant: g.reduce((t, c) => t + (+c.montant || 0), 0), retard: l.filter(c => !c.issue && c.rappel && c.rappel < auj()).length, reussite: g.length + p ? pct(g.length, g.length + p) : null, der: l.flatMap(c => c.act).reduce((d, x) => x.date > d ? x.date : d, '') };
}
const perimetre = () => P.ch.filter(c => c.actif).filter(PERIODES.find(x => x[0] === P.per)[2]);
const parCommercial = l => [...new Set(l.map(c => c.atc || ''))].map(a => ({ nom: a || 'À attribuer', cle: a || '?', ...stats(l.filter(c => (c.atc || '') === a)) })).sort((a, b) => b.gagnes - a.gagnes || pct(b.contactes, b.n) - pct(a.contactes, a.n) || b.n - a.n);
function rendreBoard() {
    const l = perimetre(), t = stats(l);
    $('#periodes').innerHTML = PERIODES.map(([k, n]) => `<button class="tab ${P.per === k ? 'on' : ''}" data-per="${k}">${n}</button>`).join('');
    $('#kpisDir').innerHTML = kpis([['Chantiers reçus', t.n, `${new Set(l.map(c => c.societe_id)).size} sociétés`], ['Taux de contact', pct(t.contactes, t.n) + ' %', `${t.contactes} contactés`, pct(t.contactes, t.n)], ['Rencontrés', t.rencontre, `${pct(t.rencontre, t.contactes)} % des contactés`],
        ['Devis remis', t.devis, `${l.filter(c => c.etat === 'devis').length} en attente`], ['Gagnés', t.gagnes, euro(t.montant, 0) + ' HT'], ['Taux de réussite', t.reussite == null ? '—' : t.reussite + ' %', `${t.gagnes} gagnés, ${t.perdus} perdus`]]);
    $('#funnel').innerHTML = ['neuf', 'contact', 'rencontre', 'devis', 'gagne', 'perdu'].map(k => { const v = l.filter(c => c.etat === k).length; return `<div class="f" style="--c:${ETATS[k][1]}"><span>${ETATS[k][0]}</span><div class="t"><i style="width:${v ? Math.max(1.5, v / (t.n || 1) * 100) : 0}%"></i></div><span class="v num">${v}</span></div>`; }).join('');
    // Évolution : 8 dernières semaines (lundi) ou 8 derniers mois
    const cle = d => { if (P.pas === 'm') return d.slice(0, 7); const x = new Date(d + 'T12:00'); return decale(d, -((x.getDay() + 6) % 7)); };
    const cles = []; let d = auj(); for (let i = 0; i < 8; i++) { const k = cle(d); cles.push(k); d = decale(P.pas === 'm' ? k + '-01' : k, -1); }
    const act = l.flatMap(c => c.act), iss = l.filter(c => c.issue === 'gagne' && c.issue_le);
    $('#evol').innerHTML = `<thead><tr><th>${P.pas === 'm' ? 'Mois' : 'Semaine du'}</th>${TYPES.map(x => `<th class="r">${x[0] === 'devis' ? 'Devis' : NOM_TYPE[x[0]] + 's'}</th>`).join('')}<th class="r">Gagnés</th></tr></thead><tbody>` + cles.map(k => `<tr><td>${P.pas === 'm' ? new Date(k + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : jour(k)}</td>${TYPES.map(x => `<td class="r num">${act.filter(a => a.type === x[0] && cle(a.date) === k).length || '<span class="muted">0</span>'}</td>`).join('')}<td class="r num"><b>${iss.filter(c => cle(c.issue_le) === k).length}</b></td></tr>`).join('') + '</tbody>';
    $('#atcs').innerHTML = `<thead><tr><th>Commercial</th><th class="r">Reçus</th><th class="r">Contactés</th><th class="r">Sans action</th><th class="r">Appelés</th><th class="r">Mails</th><th class="r">Rencontrés</th><th class="r">Présentés</th><th class="r">Devis</th><th class="r">Gagnés</th><th class="r">Perdus</th><th class="r">Réussite</th><th class="r">Montant HT</th><th class="r">Relances en retard</th><th>Dernière action</th></tr></thead><tbody>`
        + parCommercial(l).map(a => `<tr class="click" data-atc="${esc(a.cle)}"><td><b>${esc(a.nom)}</b></td><td class="r num">${a.n}</td><td class="r num">${a.contactes} (${pct(a.contactes, a.n)} %)</td><td class="r num">${a.n - a.contactes}</td><td class="r num">${a.appel}</td><td class="r num">${a.mail}</td><td class="r num">${a.rencontre}</td><td class="r num">${a.presentation}</td><td class="r num">${a.devis}</td><td class="r num"><b>${a.gagnes}</b></td><td class="r num">${a.perdus}</td><td class="r num">${a.reussite == null ? '—' : a.reussite + ' %'}</td><td class="r num">${a.montant ? euro(a.montant, 0) : '—'}</td><td class="r num">${a.retard ? `<span class="rappel">${a.retard}</span>` : 0}</td><td>${a.der ? jour(a.der) : '<span class="muted">aucune</span>'}</td></tr>`).join('') + '</tbody>';
}
$('#periodes').onclick = e => { const b = e.target.closest('[data-per]'); if (b) { P.per = b.dataset.per; rendreBoard(); } };
$('#pas').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { P.pas = b.dataset.p; document.querySelectorAll('#pas .tab').forEach(x => x.classList.toggle('on', x === b)); rendreBoard(); } };
$('#atcs').onclick = e => { const r = e.target.closest('[data-atc]'); if (r) { P.fAtc = r.dataset.atc; P.filtre = 'tous'; vue('Liste'); } };
const XLS = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
$('#xReport').onclick = async () => {
    try {
        await charger1(XLS); const l = perimetre(), wb = XLSX.utils.book_new(), der = (c, t) => c.act.filter(x => x.type === t).at(-1)?.date || '';
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(parCommercial(l).map(a => ({ Commercial: a.nom, Reçus: a.n, Contactés: a.contactes, 'Taux de contact %': pct(a.contactes, a.n), Appelés: a.appel, Mails: a.mail, Rencontrés: a.rencontre, Présentés: a.presentation, Devis: a.devis, Gagnés: a.gagnes, Perdus: a.perdus, 'Sans suite': a.sans, 'Taux de réussite %': a.reussite ?? '', 'Montant HT': a.montant, 'Relances en retard': a.retard }))), 'Par commercial');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(l.map(c => ({ Commercial: c.atc || 'À attribuer', Société: c.s.nom, CP: c.s.cp, Ville: c.s.ville, Contact: c.s.contact, Téléphone: c.s.tel, Mail: c.s.mail, 'Date Double Trade': c.date_dt, Chantier: c.projet, 'Donneur d’ordre': c.moa, État: ETATS[c.etat][0], Appel: der(c, 'appel'), 'Mail envoyé': der(c, 'mail'), Rencontre: der(c, 'rencontre'), Présentation: der(c, 'presentation'), Devis: der(c, 'devis'), 'À relancer le': c.rappel || '', Issue: c.issue || '', 'Montant HT': +c.montant || '', Motif: c.motif || '', 'Dernier message': msgSoc(c.s.id, c.atc).at(-1)?.texte || '' }))), 'Chantiers');
        XLSX.writeFile(wb, `Report professionnel ${auj()}.xlsx`);
    } catch (e) { toast(e.message, true); }
};

// ─── Import et attributions (direction) ───
function rendreImport() {
    const n = {}; P.ch.forEach(c => { const k = c.atc_fichier; (n[k] ||= [0, 0])[c.actif ? 0 : 1]++; });
    $('#attributions').innerHTML = `<thead><tr><th>Nom dans le fichier</th><th>Confié à</th><th class="r">Depuis 2025</th><th class="r">Historique</th></tr></thead><tbody>` + P.attr.map(a => `<tr><td><b>${esc(a.fichier)}</b></td><td><select class="input" style="height:36px;width:auto" data-fichier="${esc(a.fichier)}"><option value="">À attribuer</option>${[...P.atc.map(x => x.nom), 'Direction'].map(x => `<option ${x === a.atc ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></td><td class="r num">${n[a.fichier]?.[0] || 0}</td><td class="r num">${n[a.fichier]?.[1] || 0}</td></tr>`).join('') + '</tbody>';
}
$('#attributions').onchange = async e => { try { await API.pro.attribuer(e.target.dataset.fichier, e.target.value); toast('Attribution enregistrée ✓'); await charger(); } catch (x) { toast(x.message, true); rendreImport(); } };
const drop = $('#drop');
drop.ondragover = e => { e.preventDefault(); drop.style.borderColor = 'var(--accent)'; }; drop.ondragleave = () => drop.style.borderColor = '';
drop.ondrop = e => { e.preventDefault(); drop.style.borderColor = ''; if (e.dataTransfer.files[0]) importer(e.dataTransfer.files[0]); };
$('#file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importer(f); };
async function importer(f) {
    toast('Lecture du fichier…');
    try {
        await charger1(XLS);
        const [communes, cles, tampon] = await Promise.all([fetch('data/communes.json').then(r => r.json()), API.pro.cles(), f.arrayBuffer()]);
        const r = ProImport.lire(XLSX.read(tampon), communes), dans = new Set(r.lignes.map(l => l.cle));
        const neufs = r.lignes.filter(l => !cles[l.cle]), retires = Object.entries(cles).filter(([k, v]) => !v.archive && !dans.has(k)).length;
        const connus = new Set([...P.attr.map(a => a.fichier), ...P.atc.map(a => a.nom.toUpperCase()), 'DIRECTION']), inconnus = [...new Set(r.lignes.map(l => l.atc).filter(a => a && !connus.has(a)))];
        const change = r.lignes.filter(l => cles[l.cle] && cles[l.cle].atc_fichier !== l.atc).length, parA = {}; neufs.filter(l => l.date >= DEBUT).forEach(l => { const a = P.attr.find(x => x.fichier === l.atc)?.atc || P.atc.find(x => x.nom.toUpperCase() === l.atc)?.nom || 'À attribuer'; parA[a] = (parA[a] || 0) + 1; });
        const total = Object.keys(cles).length;
        $('#sheet').innerHTML = `<header><h3>Importer « ${esc(f.name)} »</h3><button class="btn sm ghost" data-close aria-label="Fermer">✕</button></header><div class="body imp">
            <div class="grid"><div><b>${r.lignes.length}</b>chantiers Double Trade</div><div><b>${neufs.length}</b>nouveaux</div><div><b>${r.lignes.length - neufs.length}</b>déjà connus</div><div><b>${retires}</b>absents, archivés</div></div>
            ${total && retires > total * .2 ? `<div class="warn">⚠️ Beaucoup de chantiers sont absents de ce fichier. Vérifiez qu’il s’agit bien du fichier complet.</div>` : ''}
            ${inconnus.length ? `<div class="warn">Nom(s) de commercial inconnu(s) : ${inconnus.map(esc).join(', ')}. Leurs chantiers seront « à attribuer ».</div>` : ''}
            ${Object.keys(parA).length ? `<div style="font-size:14px"><b>Nouveaux chantiers depuis 2025, par commercial</b><br>${Object.entries(parA).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${esc(a)} ${n}`).join(' · ')}</div>` : ''}
            <div class="muted" style="font-size:13px">${r.autres} lignes d’autres sources ignorées · ${r.doublons} doublons fusionnés · ${r.ignorees} lignes sans société ou sans date ignorées${change ? ` · ${change} chantiers changent de commercial dans le fichier` : ''}. Les actions, messages et coordonnées saisis sont conservés.</div>
            <div class="actions" style="justify-content:flex-end"><button class="btn" data-close>Annuler</button><button class="btn primary" id="impGo">Importer ${r.lignes.length} chantiers</button></div></div>`;
        $('#modal').classList.remove('hidden');
        $('#impGo').onclick = async () => { const b = $('#impGo'); b.disabled = true; b.textContent = 'Import en cours…'; try { const x = await API.pro.importer(r.lignes); fermer(); await charger(); toast(`${x.lignes} chantiers à jour, ${x.archives} archivés ✓`); } catch (e) { toast(e.message, true); b.disabled = false; b.textContent = 'Réessayer'; } };
    } catch (e) { toast(e.message, true); }
}

const codeLien = new URLSearchParams(location.hash.slice(1)).get('code');
if (codeLien) history.replaceState(null, '', location.pathname + location.search);
if (codeLien || API.code) demarrer(codeLien || API.code); else $('#code').focus();
