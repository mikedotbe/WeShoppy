# WeShoppy — Contexte Global & Roadmap

> Dernière mise à jour : 2026-12-21 (fusion des exports Gemini + vérification contre le dépôt `v0.2.4`).
> Les règles quotidiennes transverses restent dans [GEMINI.md](../GEMINI.md) ; les détails par module sont dans [docs/modules/](./README.md).

## 1. Vision & Positionnement Produit
- **Positionnement :** assistant de courses mobile intelligent et collaboratif (scan de codes-barres, tri automatique par rayon, gestion des quantités/unités, cartes de fidélité, partage de listes par foyer ou destinataire).
- **Public cible :** usage quotidien individuel, familial/foyer et entraide (courses pour un proche / personne âgée via filtres par tag/destinataire), avec ancrage principal **Belgique / France** (langues `en`, `fr`, `nl` et enseignes BE/FR).
- **Site vitrine :** `https://www.weshoppy.eu` (en construction, hébergé chez Infomaniak).

## 2. Modèle Free vs Pro (« Mode bankable »)
- **Quotas Free (`src/constants/features.js`) :** `maxLists: 3`, `maxLoyaltyCards: 3`, `maxCustomTags: 5`.
- **Arbitrages produit actés :**
  - Plafond global de **3 listes en Free** (personnelles + partagées cumulées).
  - Maintien des **unités intelligentes (SmartUnits)** en gratuit pour éviter la frustration dès la prise en main.
  - Recentrage de la valeur **Pro** sur : listes illimitées, cartes de fidélité illimitées/partagées, mode bofrost*, couleurs de tags personnalisées et Catalogue Personnel Pro.
- Voir l'état exact du code et les écarts à aligner avant l'Étape 5 dans [modules/plans-pro.md](./modules/plans-pro.md).

## 3. Décisions d'Architecture Validées
- **Stack & builds (`package.json`, `app.json`) :**
  - Expo SDK `~58.1.4`, React `19.3.0`, React Native `0.88.2`, Firebase `^13.4.0`, JavaScript pur uniquement (`.js`/`.jsx`, zéro TypeScript).
  - EAS : `slug: weshoppy-eu`, `package` / `bundleIdentifier: eu.weshoppy.app`, `owner: mikedotbes-team`.
- **Zéro coût Firebase Storage (plan Spark gratuit) :**
  - Photos Galerie/Caméra compressées localement via `expo-image-manipulator` en vignettes carrées **240×240 px JPEG (~15–25 Ko)** encodées en Base64 et stockées dans Firestore (articles et `users/{uid}/catalog/{entryId}`).
- **Catalogue Personnel Pro en sous-collection :**
  - Stockage sous `users/{uid}/catalog/{entryId}` (1 document/produit) pour rester loin de la limite Firestore de 1 Mo/doc et effectuer la recherche en mémoire locale (0 lecture Firestore par frappe).
  - Identifiants générés par l'application (`barcode_*`, `manual_*`) avec fusion/déduplication applicative.
- **Cascade multi-API en parallèle :**
  - Codes sources sur 3 lettres : `mem` (Mémoire Pro), `cag` (Collect&Go), `cbe` (Carrefour.be), `cfr` (Carrefour.fr), `del` (Delhaize.be), `off` (Open Food/Beauty/Products/PetFood Facts), plus `club` / `ol` / `bnf` pour les livres ISBN.
- **Notifications natives Android :**
  - Plugin `expo-notifications` + permissions `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM` dans `app.json`, couplés à la file `pendingNotificationListId` dans `App.js` pour ouvrir la liste uniquement après chargement Firestore.
- **Internationalisation (i18n) :**
  - 100 % des textes UI et mots-clés (`categoryWords`, `ingredientWords`) dans `src/i18n/{en,fr,nl}.js` et `translations.js` ; IDs de rayons anglais stables (`catFruitsVeg`, `catBook`, `catDairyEggs`, etc.) avec rétrocompatibilité via `normalizeCategoryId`.

## 4. Roadmap & Backlog Priorisé

### Terminé (Étapes 1 à 4)
- `AddItemPanelV2` (saisie compacte, parsing quantités/unités, collage multi-articles, validation en rafale, pré-chargement post-scan/suggestion).
- Socle Catalogue Personnel Pro (`catalogService.js`, `usePersonalCatalog.js`, `PersonalCatalogModal.js`).
- Cascade de scan multi-sources + association EAN + Reset intelligent (`sourceDefaults`).
- Mode bofrost* (clôturé) & module Livres / ISBN (Librairie Club + Open Library + BnF SRU).

### Court terme (Étape 5 & Catalogue Pro)
- *(Nettoyage pré-prod effectué : `DEBUG_MOCK_SUGGESTIONS`, `AddItemPanel.js` et les clés `debugAddPanelV2` / `debugAddPanelClassic` ont été supprimés.)*
- **Étape 5 — Mode bankable :** finaliser tous les verrous Free/Pro (`features.js`, `useListManagement.js`, `ManageListModal.js`, `ShareListModal.js`, `ProGateModal.js`, déclassement Pro → Free avec `canReorderLists` gelé et onglets verrouillés à partir de l'index 3) et valider les deux profils via l'override Debug.
- **Améliorations Catalogue Personnel Pro (`PersonalCatalogModal.js`) :** doublons sur 2 lignes (texte pleine largeur + bouton « Garder » dessous), disparition complète du bloc doublons une fois épuré, filtres rapides (`Tous`, `Avec code-barres`, `Manuels`, `Doublons`), fusion à l'association code-barres.

### Backlog produit (validé, non encore codé)
- **Cartes de fidélité & partage enrichi :** partage direct hors liste (`sharedCards/{cardId}`), mode Foyer, partage ponctuel hors app (vignette image), lecture seule pour destinataires, cache hors-ligne en caisse, switch rapide Perso/Partagée, mémo titulaire.
- **Carte Xtra & Mode Partenaire :** réseau générique (`loyaltyNetworkId: 'xtra'`) avec conversion bidirectionnelle (voir [modules/wallet-loyalty.md](./modules/wallet-loyalty.md)).
- **Pôle Pharmacie (Newpharma + Farmaline.be) :** voir [modules/product-apis.md](./modules/product-apis.md).
- **Tags — compteur « restant à prendre » :** afficher le nombre d'articles restants par tag sur `TagFilterBar` (en réutilisant `isItemCompleted` de `listService.js`).
- **Catalogue partagé Foyer (mix B+C) :** socle EAN prioritaire + merge d'articles + priorité par rôle (`ownerUid` → `adminUids` → `memberUids`) tout en isolant les spécificités MDD/enseigne.
- **Rattachement EAN depuis la recherche texte :** normaliser `barcode`/`ean` en sortie des services (`cag`, `cbe`, `cfr`, `del`) avec confirmation sur les cas ambigus.
- **Prix & arbitrage multi-enseignes :** exploitation de l'historique des prix et répartition automatique vers la liste la moins chère.
- **Backend perso (`api.weshoppy.eu`) & Étape 6 (recherche d'images Web) :** API légère Docker + Caddy sur VM Ubuntu avec vérification Firebase ID Token et rate limiting (relais pour clés tierces payantes et cache EAN partagé).
- **Sélecteur de pays / géolocalisation (BE / FR) :** plutôt que de dupliquer les enseignes (ex. Carrefour BE vs Carrefour France), ajouter un sélecteur de pays (idéalement pré-détecté par géolocalisation ou profil utilisateur) pour router automatiquement les APIs et programmes de fidélité selon le pays.

## 5. Contraintes Techniques & Points de Vigilance
- **APIs magasins non officielles :** timeout court, cache mémoire et échec silencieux (`return null` / `[]`) obligatoires sur HTTP 401/403.
- **Metro / React Native :** pas de `require()` dynamiques sur les services (cause `nullthrows: Got unexpected undefined`) ; uniquement des `import` statiques (`npx expo start -c` si besoin).
- **Expo Go vs builds natifs :** notifications natives et `expo-file-system` / `expo-sharing` (double chemin API legacy `cacheDirectory`/`writeAsStringAsync` vs SDK 58 `Paths`/`File`) à valider sur build natif / dev client. Tout ajout de plugin natif impose un rebuild EAS ; utiliser `npx expo install --fix` et `npx expo-doctor` pour maintenir les checks au vert.
- **Sécurité des clés tierces :** ne jamais embarquer de clé payante (Serper.dev, Brave Search, etc.) dans l'APK ; passer obligatoirement par un relais serveur.
- **Debug strictement isolé :** tous les outils de diagnostic conditionnés à `canDebug && debugMode`.

## 6. Préférences UI/UX Globales
- **Charte officielle :** Forest Green `#113127`, Mint Green `#10D38A`, Soft Sage `#DCEFE6`, Off-White `#FAF9F6`, Charcoal Ink `#1C2421`, typographie sans-serif géométrique (Plus Jakarta Sans / Inter). Référence visuelle : `src/Charte.webp`.
- **AddItemPanelV2 :** couleur calée sur `activeListColor`, simple croix `×` (sans texte « Fermer »), catégorie auto masquée, masquage des onglets et filtres pendant l'ouverture, validation en rafale (ajout, vidage texte, unité remise sur `p`, Tag conservé, clavier ouvert).

## 7. Questions Ouvertes
- **Articles bofrost* dans le Catalogue Personnel Pro :** trancher entre exclusion totale (`source === 'bofrost'` / `bofrostCode` ignorés et nettoyés) ou isolation stricte aux listes bofrost*.
- **Alignement `features.js` (Étape 5) :** confirmer le statut Free vs Pro de `SHARE_LISTS` (actuellement **autorisé en Free** dans le code) et retirer `AI_UNIT_CONVERSION` de `PRO_ONLY_FEATURES` pour aligner avec la gratuité de SmartUnits.
- **Audit des champs EAN bruts :** vérifier dans `BarcodeLookupDebugModal` quels champs (`DefaultBarcode`, `BarcodeType`, `attributes.ean`, etc.) sont exposés par chaque service (`cag`, `cbe`, `cfr`, `del`) en recherche texte.
- **Identité visuelle finale :** finaliser la validation du logo / icône app (caddie vs panier avec « W ») sur la palette officielle.
