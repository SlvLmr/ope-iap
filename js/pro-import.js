/* ============================================================
   Lecture du fichier « société attributaires » : seules les lignes Double Trade sont gardées
   ============================================================ */
const ProImport = (() => {
    const t = v => String(v ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
    const vide = v => ['', 'x', '-', '/', '0'].includes(t(v).toLowerCase());
    const ou = v => vide(v) ? null : t(v);
    const brut = s => t(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    const compact = s => brut(s).replace(/[^A-Z0-9]/g, '');
    const normSoc = s => brut(s).replace(/[^A-Z0-9]+/g, ' ').replace(/\b(SAS|SARL|SA|EURL|SASU|SOCIETE|STE|ETS|ENTREPRISE|ETABLISSEMENTS)\b/g, '').replace(/ /g, '') || compact(s);
    const normVille = s => compact(brut(s).replace(/[^A-Z0-9]+/g, ' ').replace(/\bSAINT(E?)\b/g, 'ST$1').replace(/\bCEDEX\b.*$/, ''));
    const RE_PROJET = /travaux|construction|r[ée]habilit|r[ée]nov|logement|remplacement|am[ée]nagement|r[ée]sidence|extension|restructuration|menuiser|serrurerie|\blot\b/i;

    function tel(v) {
        if (vide(v)) return null;
        let d = t(v).replace(/\D/g, ''); if (d.length === 9) d = '0' + d;
        return d.length === 10 ? d.replace(/(\d\d)(?=\d)/g, '$1 ') : t(v);
    }
    function dateIso(v) {
        if (typeof v === 'number') { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}` : null; }
        const m = t(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
    }
    function position(cp, ville, communes) {
        const v = normVille(ville); let l = communes[cp];
        // Code CEDEX ou erroné : on cherche la commune par son nom dans le même département
        if (!l) { if (!cp || !v) return [null, null]; const d = cp.slice(0, 2), x = Object.keys(communes).filter(k => k.startsWith(d)).flatMap(k => communes[k]).find(c => c[0] === v); return x ? [x[1], x[2]] : [null, null]; }
        const c = l.find(x => x[0] === v) || l.find(x => v && (x[0].startsWith(v) || v.startsWith(x[0]))) || l[0];
        return [c[1], c[2]];
    }

    function lire(classeur, communes) {
        const f = classeur.Sheets[classeur.SheetNames[0]];
        const L = XLSX.utils.sheet_to_json(f, { header: 1, defval: null, raw: true });
        const h = L.slice(0, 5).findIndex(r => { const x = r.map(v => t(v).toLowerCase()); return x[0] === 'date' && x[2] === 'société' && x[10] === 'source' && x[15] === 'atc'; });
        if (h < 0) throw new Error('Format non reconnu : la ligne d’en-tête doit contenir Date, Société, Source et ATC aux mêmes places que d’habitude.');
        const r = { lignes: [], total: 0, autres: 0, ignorees: 0, doublons: 0, sansPosition: 0 };
        const vus = new Map();
        for (const x of L.slice(h + 1)) {
            if (!x.some(v => !vide(v))) continue;
            r.total++;
            if (!/double\s*trade/i.test(t(x[10]))) { r.autres++; continue; }
            const date = dateIso(x[0]), nom = ou(x[2]);
            if (!date || !nom) { r.ignorees++; continue; }
            // Chantier et donneur d'ordre ont changé de colonne en 2023 : on les reconnaît à leur contenu, sinon à l'année
            const a = ou(x[11]), b = ou(x[12]), pa = !!a && RE_PROJET.test(a), pb = !!b && RE_PROJET.test(b);
            const projetEnA = pa !== pb ? pa : date < '2023';
            const projet = projetEnA ? a : b, moa = projetEnA ? b : a;
            let cp = t(x[6]).replace(/\s/g, ''); cp = /^\d{4,5}$/.test(cp) ? cp.padStart(5, '0') : null;
            const ville = ou(x[8]), [lat, lng] = position(cp, ville, communes);
            const dep = cp ? cp.slice(0, cp.startsWith('97') || cp.startsWith('98') ? 3 : 2) : '', soc = normSoc(nom) + '|' + dep;
            const note = [x[14], x[16]].map(ou).filter(v => v && !/^pas contact/i.test(v)).join(' · ') || null;
            const ligne = { cle: [date, soc, compact(projet).slice(0, 80), compact(moa).slice(0, 40)].join('|'), soc, nom, adresse: ou(x[5]), cp, ville, lat, lng,
                tel: tel(x[3]), mail: t(x[4]).includes('@') ? t(x[4]).toLowerCase() : null, contact: ou(x[9]), date, projet, moa,
                valeur: typeof x[13] === 'number' && x[13] > 0 ? x[13] : null, atc: ou(x[15]) ? brut(x[15]) : null, etat: +x[17] || null, note };
            if (vus.has(ligne.cle)) { r.doublons++; const o = vus.get(ligne.cle); for (const k of ['tel', 'mail', 'contact', 'note', 'valeur']) o[k] ??= ligne[k]; if ((ligne.etat || 0) > (o.etat || 0)) o.etat = ligne.etat; continue; }
            if (lat == null) r.sansPosition++;
            vus.set(ligne.cle, ligne); r.lignes.push(ligne);
        }
        if (!r.lignes.length) throw new Error('Aucune ligne Double Trade trouvée dans ce fichier.');
        return r;
    }
    return { lire };
})();
