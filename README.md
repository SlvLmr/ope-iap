# Opé IAP — « Coup de boost pour les ATC »

Opération flash sur les serrures de sécurité, réservée au réseau des Installateurs Agréés Picard (IAP), **du 23 au 27 novembre 2026 (jusqu’à 18h)**.

## Les pages

| Page | Pour qui | Accès |
|---|---|---|
| `index.html` | Présentation de l’opération (visio du 20/11) : 13 slides | Libre |
| `atc.html` | Espace de chaque ATC : sa to-do phoning | Code personnel |
| `suivi.html` | Tableau de suivi : direction, ADV | Code direction ou ADV |
| `bon.html` | Bon de commande imprimable (prérempli depuis l’espace ATC), bloc « Bon pour accord » éditable : signataire, qualité, lieu, date, signature à main levée, cachet en image | Libre, vide par défaut |

### Présentation
Flèches du clavier, espace ou clic pour avancer, `F` pour le plein écran, glisser sur mobile. Les prix et remises sont calculés à partir de `js/offre.js`. Bouton **PDF** (ou touche `P`) : export une slide par page. Slide « Le kit » : un clic sur *Mail type* affiche le mail prêt à copier, *Bon de commande* ouvre le bon, *Fiches produits* renvoie aux slides produits, *Post & vidéo réseaux sociaux* affiche le post à copier et le short vidéo à télécharger. Sur téléphone, les slides s’empilent et se lisent en faisant défiler.

### Espace ATC
- **Objectif annuel** : CA actuel, objectif, reste à faire, et ce que les commandes de l’opération y apportent.
- Uniquement les IAP de l’ATC, triés Elite → Premium → Officiel, avec leurs coordonnées (téléphone cliquable).
- To-do par IAP : **Date / Appel / Mail / Présentation / Commande**. Chaque étape cochée est datée automatiquement.
- Filtres : à traiter, à rappeler, pas encore appelés, commandés.
- Fiche IAP : mail « Proposition et tarification suite à notre échange téléphonique » prérempli (messagerie ou copie mise en forme pour Outlook), bon de commande prérempli, saisie des quantités (montant calculé aux prix promo), date de rappel, commentaire.
- Onglet *Mail, bon de commande & post* : le mail type signé au nom de l’ATC (copie mise en forme ou texte), un bon de commande vierge à son nom le post réseaux sociaux à copier et le short vidéo à télécharger pour les IAP.
- Onglet *Argumentaire & prix* : fiches produits issues de picard-serrures.com.
- Lien direct : `atc.html#code=XXXX-XXXX` connecte l’ATC sans saisie.

### Suivi
- Indicateurs (CA, commandes, serrures vendues, panier moyen, IAP appelés, reste à faire des ATC), entonnoir, ventes par référence, classement des ATC avec CA actuel / objectif / reste à faire / atteinte, activité récente. Actualisation chaque minute.
- Détail de tous les IAP, filtres, **exports Excel** (commandes pour l’ADV, suivi complet).
- Direction uniquement : bouton **« Importer le fichier des IAP »** en haut de page (aperçu avant validation : nouveaux, mis à jour, retirés, changements d’ATC ; modèle Excel téléchargeable), **objectifs annuels** (CA actuel et objectif par ATC, modifiables), **codes d’accès** (bouton **« Envoyer le mail »** par ATC : ouvre Outlook avec le lien, le code et les explications ; e-mail modifiable ; copier les liens, régénérer, désactiver, créer) et **import du listing IAP** (même format que « Listing IAP 2026 »).

Toutes les pages sont utilisables sur téléphone (bon de commande compris : une carte par référence).

## Marché professionnel (`pro.html`)
Mini CRM des chantiers attribués, source **Double Trade**. Après son code (`atc.html`), l’ATC choisit Résidentiel ou Professionnel ; la direction et l’ADV passent de l’un à l’autre dans la barre du haut.
- **ATC** : ses chantiers depuis 2025 (le reste en historique, qu’il peut reprendre), actions datées et répétables (appel, mail, rencontre, présentation, devis), relance, issue (gagné avec montant, perdu avec motif, sans suite), coordonnées à compléter, itinéraire Google Maps / Waze, tournée à plusieurs étapes, carte.
- **Tableaux de bord** (`js/pro-board.js`) : jauges, priorités, entonnoir, rythme des actions, zones ; côté direction, alertes « À retenir » (commerciaux sans action, relances en retard, devis sans réponse, régions sans chantier) et une ligne par commercial, cliquable.
- **Direction** : report par commercial, évolution par semaine ou par mois, export Excel, carte de tous, messages, import et attributions. **ADV** : lecture seule.
- **Taux de contact** = chantiers avec au moins une action ÷ reçus. **Taux de réussite** = gagnés ÷ (gagnés + perdus).
- **Messages** (`js/messages.js`) : un fil par société ou par IAP, visible par l’ATC et la direction.
- **Import** (`js/pro-import.js`) : lit le fichier « société attributaires », ne garde que Double Trade, remet chantier et donneur d’ordre dans l’ordre (colonnes inversées avant 2023). Ne touche jamais aux saisies ; un chantier absent est archivé. L’onglet « Import & attributions » dit à qui va chaque nom du fichier.
- Base : [`sql/pro.sql`](sql/pro.sql), à exécuter après `schema.sql`. `data/communes.json` (geo.api.gouv.fr) place les sociétés sur leur commune ; fond de carte IGN.

## Tableaux de bord et aperçu
- `js/visuels.js` et `css/visuels.css` : jauges, tuiles, barres, info-bulles, communs aux deux marchés. `js/res-board.js` : résidentiel. `js/pro-board.js` : professionnel.
- `js/apercu.js` : **« Voir en tant que »**, dans la barre du haut pour la direction. Affiche l’espace d’un ATC en lecture seule (rien n’est enregistré, les messages ne sont pas marqués comme lus) ; le choix suit d’un marché à l’autre jusqu’au retour à la vue direction.

## Short réseaux sociaux
`short/` : vidéo de 20 s au format Instagram 4:5 (1080 × 1350, MP4 ; acceptée dans le fil Instagram / Facebook et en Reel) pour les pages des IAP, qui reprend le post réseaux sociaux et les produits de l’offre, sans les prix revendeurs. Elle se termine par l’appel à l’action et l’animation Picard Serrures.
- `short/index.html` : l’animation (aperçu en boucle dans le navigateur) ;
- `short/render.js` : régénère la vidéo (`node short/render.js`, nécessite Playwright et ffmpeg) ;
- `short/short-coup-de-boost-4x5.mp4` : la vidéo, sans musique (à ajouter dans l’application du réseau social).

## Données et sécurité

- Base Supabase du projet **COMMERCE**, tables séparées `boost_*` (aucun lien avec PICARD-ATC). Schéma : [`sql/schema.sql`](sql/schema.sql).
- **Aucune donnée IAP dans ce dépôt** : le listing est importé dans la base (le `.gitignore` bloque les fichiers Excel).
- Les tables ne sont pas lisibles directement : tout passe par des fonctions qui vérifient le code. Un ATC ne voit et ne modifie que ses IAP ; l’ADV est en lecture seule ; la direction gère les codes et le listing.
- Chaque modification est historisée (`boost_journal`).
- Les chiffres (CA, objectifs) sont stockés dans la base, jamais dans ce dépôt.
- Les codes ne sont pas écrits ici : ils se consultent dans `suivi.html`, onglet *Codes & listing*.

## Modifier l’offre
Les produits, prix et textes (mail type) sont dans [`js/offre.js`](js/offre.js). Un changement de prix doit aussi être reporté dans la fonction `boost_prix` de la base (calcul du montant côté serveur).

## Mise en ligne
GitHub Pages : *Settings → Pages → Deploy from a branch → `main` / root*. Adresse : `https://slvlmr.github.io/ope-iap/`.
