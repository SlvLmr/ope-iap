/* ============================================================
   Messages ATC ↔ direction : même fil côté résidentiel (IAP) et professionnel (sociétés)
   ============================================================ */
// Photo d'un ATC (reprise de PICARD-ATC), sinon ses initiales
const Photos = { liste: {}, async charger() { try { this.liste = await API.photos(); } catch (e) { /* initiales */ } return Object.keys(this.liste).length > 0; } };
const avatar = (nom, cl = '') => { const p = Photos.liste[nom]; return /^data:image\//.test(p || '') ? `<img class="av ${cl}" src="${esc(p)}" alt="">` : `<i class="av ${cl}">${esc((nom === '?' ? '?' : nom || '').slice(0, 2).toUpperCase())}</i>`; };

const Fil = (() => {
    const quand = ts => new Date(ts).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const cote = role => role === 'atc' ? 'atc' : 'dir';
    const nonLu = (m, role) => role === 'atc' ? !m.lu_atc : role === 'direction' ? !m.lu_dir : false;
    const compter = (msgs, role) => (msgs || []).filter(m => nonLu(m, role)).length;

    // opts : { moi, chantiers: [{id, nom}], rappel: bool }
    function html(msgs, opts) {
        const liste = msgs.length ? msgs.map(m => {
            const ch = opts.chantiers?.find(c => c.id === m.chantier_id);
            return `<div class="msg ${cote(m.role) === cote(opts.moi.role) ? 'moi' : ''}"><div class="qui">${avatar(m.auteur, 'mini')}<b>${esc(m.auteur)}</b> · ${quand(m.created_at)}</div>
            ${ch ? `<div class="sur">🏗 ${esc(ch.nom)}</div>` : ''}<div class="tx">${esc(m.texte)}</div></div>`;
        }).join('') : '<div class="muted" style="font-size:13px">Aucun message pour le moment.</div>';
        if (opts.moi.role === 'adv' || opts.moi.apercu) return `<div class="fil">${liste}</div>`;
        return `<div class="fil">${liste}</div>
        <form class="ecrire">
            <textarea class="input" name="texte" maxlength="4000" placeholder="${opts.moi.role === 'atc' ? 'Une note pour toi et la direction…' : 'Votre message à l’ATC…'}" required></textarea>
            <div class="bas">
                ${opts.chantiers?.length ? `<select name="chantier" class="input"><option value="">Concerne : la société</option>${opts.chantiers.map(c => `<option value="${c.id}" ${c.id === opts.actif ? 'selected' : ''}>🏗 ${esc(c.nom.slice(0, 60))}</option>`).join('')}</select>` : ''}
                <label class="rap">Relancer le <input type="date" name="rappel" class="input"></label>
                <button class="btn primary sm">Envoyer</button>
            </div>
            <div class="muted" style="font-size:12px">Les messages sont visibles par l’ATC et la direction.</div>
        </form>`;
    }

    // cible : { iap } ou { societe, atc } ; envoye(message, rappel) après enregistrement
    function brancher(racine, cible, envoye) {
        const f = racine.querySelector('.ecrire'); if (!f) return;
        const sel = f.elements.chantier, rap = f.querySelector('.rap');
        if (sel) { const voir = () => { rap.classList.toggle('hidden', !sel.value); if (!sel.value) f.elements.rappel.value = ''; }; sel.onchange = voir; voir(); }
        f.onsubmit = async e => {
            e.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
            try {
                const r = f.elements.rappel.value || null;
                const m = await API.message({ ...cible, chantier: sel?.value ? +sel.value : null, texte: f.elements.texte.value, rappel: r });
                toast(r ? 'Message envoyé, relance programmée ✓' : 'Message envoyé ✓'); envoye(m, r);
            } catch (err) { toast(err.message, true); b.disabled = false; }
        };
    }
    async function lire(msgs, cible, moi) {
        if (moi.apercu || !compter(msgs, moi.role)) return false;
        try { await API.messagesLus(cible); const t = new Date().toISOString(); msgs.forEach(m => { m[moi.role === 'atc' ? 'lu_atc' : 'lu_dir'] ||= t; }); return true; } catch (e) { return false; }
    }

    // Fenêtre autonome pour un fil (utilisée depuis le suivi et la vue Messages)
    function ouvrir({ titre, sous, msgs, cible, moi, change }) {
        let m = document.querySelector('#filModal');
        if (!m) { m = document.createElement('div'); m.id = 'filModal'; m.className = 'modal'; document.body.appendChild(m); }
        const rendre = () => {
            m.innerHTML = `<div class="sheet"><header><h3>${esc(titre)}<div class="muted" style="font-size:13px;font-weight:500">${esc(sous || '')}</div></h3><button class="btn sm ghost" data-close>✕</button></header><div class="body">${html(msgs, { moi })}</div></div>`;
            brancher(m, cible, (x, r) => { msgs.push(x); rendre(); change?.(x, r); });
        };
        rendre(); m.classList.remove('hidden');
        m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); };
        lire(msgs, cible, moi).then(ok => ok && change?.());
    }
    return { html, brancher, lire, ouvrir, compter, quand };
})();

// Itinéraire (Google Maps s'ouvre dans l'application sur téléphone)
const adresseTexte = (...x) => x.filter(Boolean).join(', ');
const itineraire = dest => `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(dest)}`;
