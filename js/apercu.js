/* ============================================================
   « Voir en tant que » : la direction regarde l'espace d'un ATC, en lecture seule
   Le choix suit d'un marché à l'autre, dans cet onglet uniquement.
   ============================================================ */
const Apercu = (() => {
    const CLE = 'ope_comme';
    const lire = () => { try { return sessionStorage.getItem(CLE) || ''; } catch (e) { return ''; } };
    const ecrire = n => { try { n ? sessionStorage.setItem(CLE, n) : sessionStorage.removeItem(CLE); } catch (e) {} };
    const complet = a => [a.prenom, a.nom].filter(Boolean).join(' ');
    // Liste déroulante de la barre du haut (direction uniquement) et bandeau d'aperçu
    function dessiner(atcs, change) {
        api.change = change;
        const q = document.querySelector('#qui'), nom = lire(), a = atcs.find(x => x.nom === nom);
        q.className = 'comme'; q.innerHTML = `<span>👁 Voir en tant que</span><select aria-label="Voir en tant que"><option value="">Direction</option>${atcs.map(x => `<option value="${esc(x.nom)}" ${x.nom === nom ? 'selected' : ''}>${esc(complet(x))}</option>`).join('')}</select>`;
        const aller = n => { ecrire(n); change(n); }; q.querySelector('select').onchange = e => aller(e.target.value);
        let b = document.querySelector('.bandeau');
        if (!a) { b?.remove(); return; }
        if (!b) { b = document.createElement('div'); b.className = 'bandeau'; document.querySelector('.topbar').after(b); }
        b.innerHTML = `<div>${avatar(nom)}<span>👁 Vous voyez l’espace de <b>${esc(complet(a))}</b>, en lecture seule.</span><button class="btn sm dark">← Revenir à la vue direction</button></div>`;
        b.querySelector('button').onclick = () => aller('');
    }
    const api = { nom: lire, sortir: () => ecrire(''), dessiner, complet };
    return api;
})();
