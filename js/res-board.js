/* ============================================================
   Marché résidentiel : tableaux de bord visuels (ATC et direction)
   ============================================================ */
const RES = { neuf: ['🔴', 'Pas encore contacté', '#e34948'], contact: ['📞', 'Contacté', '#eda100'], presente: ['📋', 'Présentation faite', '#2a78d6'], commande: ['🏆', 'Commande passée', '#008300'] };
const etatRes = i => { const s = i.suivi || {}; return s.commande ? 'commande' : s.presentation ? 'presente' : s.appel || s.mail ? 'contact' : 'neuf'; };
const segRes = l => Object.entries(RES).map(([k, x]) => [...x, l.filter(i => etatRes(i) === k).length]);
const opeFinie = () => new Date() > new Date(OPE.fin);
const jourRes = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
function bilan(l) {
    const s = l.map(i => i.suivi || {}), n = k => s.filter(x => x[k]).length, neuf = l.filter(i => etatRes(i) === 'neuf').length;
    return { n: l.length, vus: l.length - neuf, neuf, appel: n('appel'), mail: n('mail'), pres: n('presentation'), cmd: n('commande'), ca: s.reduce((t, x) => t + (+x.montant || 0), 0),
        unites: s.reduce((t, x) => t + Object.values(x.quantites || {}).reduce((a, b) => a + b, 0), 0), sans: l.filter(i => ['contact', 'presente'].includes(etatRes(i))).length, rappel: s.filter(x => x.rappel && x.rappel <= jourRes() && !x.commande).length };
}
const fluxRes = (l, b) => etapesFlux([['🏪', 'IAP', b.n], ['📞', 'Contactés', b.vus], ['🏆', 'Commandes', b.cmd]]);
const parStatut = l => ['ELITE', 'PREMIUM', 'OFFICIEL'].map(s => { const x = l.filter(i => i.statut === s); return { nom: s, n: x.length, c: x.filter(i => i.suivi?.commande).length }; }).filter(x => x.n);
const taux = r => `<div class="taux">${r.map(x => `<div tabindex="0" data-tip="${esc(x.nom)} : ${x.c} sur ${x.n}"><span>${esc(x.nom)}</span><div><i style="width:${part(x.c, x.n)}%"></i></div><b>${part(x.c, x.n)} %</b></div>`).join('')}</div>`;
const barresRes = r => { const m = Math.max(1, ...r.map(x => x.v)); return `<div class="taux libre">${r.map(x => `<div tabindex="0" data-tip="${esc(x.tip)}"><span>${x.nom}</span><div><i style="width:${x.v / m * 100}%"></i></div><b>${x.v}</b></div>`).join('')}</div>`; };
const ventesRes = l => barresRes(REFS.map(r => { const v = l.reduce((t, i) => t + (+i.suivi?.quantites?.[r.id] || 0), 0); return { nom: `${esc(r.nom)}<small>${esc(r.cyl)}</small>`, v, tip: `${r.nom} ${r.cyl} : ${pl(v, 'serrure')}, ${euro(v * r.promo, 0)} HT` }; }).sort((a, b) => b.v - a.v));
function parJour(l) {
    const m = new Map(); l.forEach(i => { if (i.suivi?.commande) { const d = new Date(i.suivi.commande).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }), x = m.get(d) || { v: 0, ca: 0 }; x.v++; x.ca += +i.suivi.montant || 0; m.set(d, x); } });
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).slice(-10).map(([d, x]) => { const j = new Date(d + 'T12:00'); return { d, ...x, nom: j.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }), tip: `${j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : ${pl(x.v, 'commande')}, ${euro(x.ca, 0)} HT` }; });
}
const jaugesRes = b => `<div class="grille g3">${jauge(part(b.vus, b.n), 'IAP contactés', `${b.vus} sur ${b.n}, par appel ou mail`)}${jauge(b.vus ? part(b.pres, b.vus) : null, 'Présentations', `${b.pres} parmi les contactés`)}${jauge(b.vus ? part(b.cmd, b.vus) : null, 'Transformation', `${pl(b.cmd, 'commande')} pour ${pl(b.vus, 'IAP contacté', 'IAP contactés')}`)}</div>`;

// ─── Un ATC (lui-même, ou vu par la direction) ───
function boardResAtc(l, { moi, nom, role }) {
    const b = bilan(l), fini = opeFinie(), nl = l.reduce((t, i) => t + Fil.compter(i.messages, role), 0), jours = parJour(l);
    if (!l.length) return '<div class="card empty">📭 <b>Aucun IAP dans ce portefeuille.</b><br>Le listing n’en attribue pas à ce commercial.</div>';
    const bt = (f, t) => `<button class="btn sm dark" data-va="${f}">${t}</button>`;
    const c = !b.vus ? ['late', '📞', `Aucun IAP contacté sur ${b.n}`, moi ? 'Commence par tes Elite et Premium.' : `${esc(nom)} n’a pas encore enregistré d’action.`, bt('zero', 'Voir la liste')]
        : b.cmd ? ['ok', '🏆', `${euro(b.ca, 0)} HT en ${pl(b.cmd, 'commande')}`, `${pl(b.unites, 'serrure vendue', 'serrures vendues')}.${b.sans ? ` ${pl(b.sans, 'IAP contacté n’a', 'IAP contactés n’ont')} pas commandé.` : ''}`, b.sans ? bt('relance', 'Qui relancer') : '']
        : ['warn', '📋', `${pl(b.vus, 'IAP contacté', 'IAP contactés')}, pas encore de commande`, fini ? 'L’opération est terminée : reste à garder le contact.' : 'Relance ceux qui ont eu la présentation.', bt('relance', 'Qui relancer')];
    return `${constatB(...c)}${jaugesRes(b)}
    <h2 class="sec">${moi ? 'À faire en priorité' : 'Ses priorités'}</h2>
    <div class="grille g4">${tuile('⏰', b.rappel, 'à rappeler', 'date de rappel atteinte', 'jour', b.rappel)}${tuile('📞', b.neuf, 'jamais contactés', 'ni appel, ni mail', 'zero')}${tuile('🔁', b.sans, 'contactés sans commande', 'à relancer', 'relance')}${tuile('💬', nl, nl > 1 ? 'messages non lus' : 'message non lu', moi ? 'de la direction' : '', 'msg', nl)}</div>
    <h2 class="sec">Où en sont ${moi ? 'tes' : 'ses'} IAP</h2><div class="card"><div class="bd">${barreSeg(segRes(l), true)}${legSeg(segRes(l), true)}${fluxRes(l, b)}</div></div>
    <div class="row2">${carteB('🔒 Serrures vendues', ventesRes(l))}${carteB('⭐ Commandes par statut', taux(parStatut(l)) + '<p class="vide">Part des IAP de chaque statut qui ont commandé.</p>')}</div>
    ${jours.length ? `<div style="margin-top:16px">${carteB('📅 Commandes par jour', colonnes(jours))}</div>` : ''}`;
}

// ─── Toute l'équipe ───
function boardResDirection(l, atcs, role, tableau) {
    const b = bilan(l), jours = parJour(l), rec = jours.slice().sort((x, y) => y.v - x.v)[0], st = parStatut(l), par = atcs.map(a => ({ ...a, l: l.filter(i => i.atc === a.nom) })).filter(a => a.l.length).map(a => ({ ...a, b: bilan(a.l) })).sort((x, y) => y.b.ca - x.b.ca || part(y.b.vus, y.b.n) - part(x.b.vus, x.b.n));
    const avec = par.filter(a => +a.objectif), rst = a => Math.max(0, a.objectif - (+a.ca_actuel || 0)), total = avec.reduce((t, a) => t + rst(a), 0), couvert = avec.reduce((t, a) => t + Math.min(rst(a), a.b.ca), 0);
    const zero = par.filter(a => !a.b.cmd), nl = l.reduce((t, i) => t + Fil.compter(i.messages, role), 0), oublies = par.filter(a => a.b.neuf).sort((x, y) => y.b.neuf - x.b.neuf), e = st[0], o = st.at(-1);
    const al = [
        b.sans && ['🔁', `${b.sans} IAP contactés sans commande`, 'Le premier vivier pour la prochaine opération.'],
        rec && b.cmd >= 5 && part(rec.v, b.cmd) >= 40 && ['⏳', `${part(rec.v, b.cmd)} % des commandes le ${new Date(rec.d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}`, `${rec.v} sur ${b.cmd} en une seule journée.`],
        st.length > 1 && part(e.c, e.n) >= part(o.c, o.n) + 10 && ['⭐', `Les ${e.nom} commandent plus`, `${part(e.c, e.n)} % ont commandé, contre ${part(o.c, o.n)} % des ${o.nom}.`],
        zero.length && ['📭', `${pl(zero.length, 'commercial', 'commerciaux')} sans commande`, esc(zero.map(a => a.nom).join(', '))],
        b.neuf && ['📞', `${pl(b.neuf, 'IAP jamais contacté', 'IAP jamais contactés')}`, esc(oublies.slice(0, 4).map(a => `${a.nom} ${a.b.neuf}`).join(', '))],
        nl && ['💬', pl(nl, 'message non lu', 'messages non lus'), 'Dans « Détail des IAP ».'],
    ].filter(Boolean);
    return `${constatB(b.cmd ? 'ok' : 'warn', '🏆', `${euro(b.ca, 0)} HT en ${pl(b.cmd, 'commande')}`, `${opeFinie() ? 'Bilan de l’opération « Coup de boost », terminée le 27 novembre 2026.' : 'Opération « Coup de boost » en cours.'}`)}${jaugesRes(b)}
    <div class="grille g4" style="margin-top:14px">${tuile('🔒', b.unites, 'serrures vendues', b.cmd ? `${(b.unites / b.cmd).toFixed(1).replace('.', ',')} par commande` : '')}${tuile('🧺', b.cmd ? euro(b.ca / b.cmd, 0) : '—', 'panier moyen HT', 'par commande')}${tuile('🔁', b.sans, 'contactés sans commande', 'à relancer', 'relance')}${tuile('🎯', total ? part(couvert, total) + ' %' : '—', 'du reste à faire couvert', total ? `il reste ${euro(total - couvert, 0)} aux ATC` : 'objectifs non saisis')}</div>
    ${alertesB(al)}
    <h2 class="sec">Du premier contact à la commande</h2><div class="card"><div class="bd">${barreSeg(segRes(l), true)}${legSeg(segRes(l), true)}${fluxRes(l, b)}</div></div>
    <h2 class="sec">Commerciaux</h2><div class="card"><div class="bd">${legSeg(segRes(l))}<div class="equipe res">${par.map(a => `<button data-qui="${esc(a.nom)}">${avatar(a.nom)}<span class="nm"><b>${esc(a.nom)}</b><small>${a.l.length} IAP</small></span><span class="br">${barreSeg(segRes(a.l))}</span><span class="ch3"><b>${part(a.b.vus, a.b.n)} %</b><small>contactés</small></span><span class="ch3"><b>🏆 ${a.b.cmd}</b><small>${a.b.cmd > 1 ? 'commandes' : 'commande'}</small></span><span class="ch3"><b>${euro(a.b.ca, 0)}</b><small>HT</small></span><span class="ch3"><b>${+a.objectif ? '🎯 ' + part((+a.ca_actuel || 0) + a.b.ca, a.objectif) + ' %' : '—'}</b><small>de l’objectif</small></span></button>`).join('')}</div>
    <details class="tout"><summary>Voir tous les chiffres</summary><div class="tbl"><table id="atcs">${tableau}</table></div></details></div></div>
    <div class="row2">${carteB('🔒 Serrures vendues', ventesRes(l))}<div style="display:grid;gap:16px">${carteB('📅 Commandes par jour', jours.length ? colonnes(jours) : '<p class="vide">Aucune commande pour l’instant.</p>')}${carteB('⭐ Commandes par statut', taux(st) + '<p class="vide">Part des IAP de chaque statut qui ont commandé.</p>')}</div></div>`;
}
