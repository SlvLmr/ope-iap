/* ============================================================
   Briques visuelles communes aux tableaux de bord (résidentiel et professionnel)
   ============================================================ */
const part = (a, b) => b ? Math.round(a / b * 100) : 0;
const pl = (n, s, p) => `${n} ${n > 1 ? p || s + 's' : s}`;
function jauge(val, titre, sous) { // val en %, null = pas encore de résultat
    const R = 46, C = 2 * Math.PI * R, v = val == null ? 0 : Math.min(100, val);
    return `<div class="card jauge"><svg viewBox="0 0 116 116" role="img" aria-label="${esc(titre)} : ${val == null ? 'pas encore de résultat' : val + ' %'}"><circle cx="58" cy="58" r="${R}" class="fond"/>${v ? `<circle cx="58" cy="58" r="${R}" class="arc" stroke-dasharray="${C * v / 100} ${C}" transform="rotate(-90 58 58)"/>` : ''}<text x="58" y="66" text-anchor="middle">${val == null ? '—' : val + '%'}</text></svg><div><b>${titre}</b><span>${sous}</span></div></div>`;
}
const tuile = (ic, v, l, s, f, alerte) => `<${f ? 'button' : 'div'} class="card tu ${alerte ? 'alerte' : ''}" ${f ? `data-va="${f}"` : ''}><i>${ic}</i><span><b>${v}</b><em>${l}</em><small>${s || ''}</small></span>${f ? '<u>›</u>' : ''}</${f ? 'button' : 'div'}>`;
// Barres : longueur = chantiers reçus, partie pleine = chantiers contactés
function zones(rangs) {
    const max = Math.max(1, ...rangs.map(r => r.n));
    return `<div class="zones">${rangs.map(r => `<div class="z" tabindex="0" data-tip="${esc(r.nom)} : ${pl(r.n, 'chantier')}, ${pl(r.c, 'contacté')}"><span>${esc(r.nom)}</span><div><i style="width:${r.n / max * 100}%"><u style="width:${part(r.c, r.n)}%"></u></i><b>${r.n}</b>${r.note ? `<em>⚠️ ${r.note}</em>` : ''}</div></div>`).join('')}</div><div class="leg"><span><i class="lp"></i>Contactés</span><span><i class="lv"></i>À contacter</span></div>`;
}
// Étapes successives avec le taux de passage de l'une à l'autre
function etapesFlux(e) {
    return `<div class="parcours">${e.map(([i, n, v], k) => `${k ? `<div class="fl"><b>${part(v, e[k - 1][2])} %</b><span>→</span></div>` : ''}<div class="et2 ${v ? '' : 'zero'}"><i>${i}</i><b>${v}</b><span>${n}</span></div>`).join('')}</div>`;
}
const carteB = (titre, corps, droite = '') => `<div class="card"><div class="hd"><h3>${titre}</h3><div class="sp"></div>${droite}</div><div class="bd">${corps}</div></div>`;
// Info-bulle commune (survol ou clavier)
const bulle = document.createElement('div'); bulle.className = 'tip hidden'; document.body.appendChild(bulle);
const montrer = e => { const t = e.target.closest?.('[data-tip]'); bulle.classList.toggle('hidden', !t); if (!t) return; bulle.textContent = t.dataset.tip; const r = t.getBoundingClientRect(), w = bulle.offsetWidth; bulle.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; bulle.style.top = Math.max(8, r.top - bulle.offsetHeight - 8) + 'px'; };
document.addEventListener('mouseover', montrer); document.addEventListener('focusin', montrer); addEventListener('scroll', () => bulle.classList.add('hidden'), { passive: true });

// Barre segmentée et sa légende. e : [[picto, nom, couleur, nombre], …]
const barreSeg = (e, haut) => { const n = e.reduce((t, x) => t + x[3], 0); return `<div class="seg ${haut ? 'haut' : ''}">${e.filter(x => x[3]).map(([, nom, c, v]) => `<i style="flex:${v};background:${c}${c === '#eda100' ? ';color:#1a1206' : ''}" tabindex="0" data-tip="${nom} : ${v} (${part(v, n)} %)">${haut && v / n >= .08 ? part(v, n) + ' %' : ''}</i>`).join('')}</div>`; };
const legSeg = (e, nb) => `<div class="leg">${e.map(([p, nom, c, v]) => `<span><i style="background:${c}"></i>${p} ${nom}${nb ? ` <b>${v}</b>` : ''}</span>`).join('')}</div>`;
// Colonnes dans le temps. e : [{ nom, v, tip }] ; la valeur est écrite sur la plus haute
const colonnes = e => { const max = Math.max(1, ...e.map(x => x.v)); return `<div class="cols">${e.map(x => `<div class="col ${x.v === max ? 'now' : ''}" tabindex="0" data-tip="${esc(x.tip)}"><div class="tige"><b>${x.v || ''}</b><i style="height:${x.v / max * 100}%"></i></div><span>${x.nom}</span></div>`).join('')}</div>`; };
const alertesB = l => l.length ? `<h2 class="sec">À retenir</h2><div class="alertes">${l.map(([i, t, d]) => `<div class="card"><i>${i}</i><p><b>${t}</b>${d}</p></div>`).join('')}</div>` : '';
const constatB = (k, i, t, d, bouton = '') => `<div class="constat ${k}"><i>${i}</i><div><b>${t}</b><span>${d}</span></div>${bouton}</div>`;
