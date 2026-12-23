# Module : Catalogue Personnel Pro

> Statut : `Actif`
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** mémoriser les produits habituels de l'utilisateur (scannés ou saisis manuellement) afin de proposer des suggestions instantanées, conserver ses préférences (nom, image, rayon, unité, alias) et enrichir la cascade de scan (`mem`).
- **Plan requis :** Pro (`FEATURES.PERSONAL_CATALOG` dans `src/constants/features.js`).
- **Hors périmètre :** stockage de fichiers dans Firebase Storage (vignettes compressées en Base64 directement dans Firestore).

## 2. Fichiers Clés
- **Services :** `src/services/catalogService.js`
- **Hooks :** `src/hooks/usePersonalCatalog.js`
- **Composants :** `src/components/PersonalCatalogModal.js`, `src/components/AddItemPanelV2.js`
- **Utils / Tests :** `src/utils/catalogTestFixture.js`, `src/utils/imageUtils.js`

## 3. Règles Métier & Invariants
- **Seuil de recherche :** `CATALOG_MIN_SEARCH_LENGTH = 3` caractères minimum avant de déclencher suggestions/recherche.
- **Domaines (`primaryType` unique) & origines (`originStoreIds[]` cumulatif) :**
  - Chaque fiche mémorisée porte un `primaryType` unique (hérité de la liste active, sauf exception source explicite : `club`/`ol`/`bnf` → `library`, `bofrost` → `bofrost`, `act` → `action`) et un tableau cumulatif dédupliqué `originStoreIds[]` (fusionné au merge et lors des associations code-barres / imports partagés).
  - Rétrocompatibilité des anciennes fiches sans `primaryType` : `getEffectiveEntryDomain` infère automatiquement `'grocery'` pour les sources supermarché (`cag`, `cbe`, `cfr`, `del`, `off`) et les rayons alimentaires, et `'library'` pour `catBook`, empêchant leur apparition sur les listes non alimentaires (`action`, `diy`, `pets`, `pharmacy`, `library`, `ikea`, `picard`).
  - Isolation mutuelle des domaines dans `searchCatalogEntries` (`AddItemPanelV2.js`) selon `activePrimaryType` + `activeSecondaryTypes[]`, tri par priorité domaine (+25/+10) puis bonus `originStoreIds` (+15).
  - Dans `PersonalCatalogModal.js` : badges icônes d'enseigne (`StoreLogo` / `assets/icons/`) sur chaque fiche + barre de filtres rapides et recherche par nom d'enseigne ou domaine.
- **Normalisation canonique :** casse, accents, `œ`→`oe`, `æ`→`ae`, pluriels simples (`stemCatalogToken`), tout en **préservant strictement les conditionnements** (`x12`, `50cl`, `500g`, `1l`, `6p`).
- **Relation N-à-N via `aliases[]` :**
  - Un même mot-clé remonte tous les produits correspondants.
  - Associer un code-barres à un article manuel fusionne/remplace l'ancienne fiche manuelle orpheline après transfert de ses alias et préférences vers la fiche code-barres.
  - Associer un EAN déjà en mémoire sur un nouveau libellé enrichit `aliases[]` sans écraser la fiche.
- **Règle stricte du Reset (`sourceDefaults`) :**
  - Ne réinitialise **que** les champs issus des sources API (`sourceDefaults` : nom, image, catégorie) si l'utilisateur les a modifiés.
  - Ne touche jamais aux articles manuels purs ni aux `aliases[]`.
- **Import doux depuis listes partagées (`syncSharedItemsIntoCatalog` / `importSharedItemsToCatalogDoc`) :**
  - Ne doit **jamais** écraser une fiche locale existante ni ses `sourceDefaults`.
- **Priorité en cas de conflit (partage/foyer) :** propriétaire de la liste (`ownerUid`) → coéditeurs (`adminUids`) → simples membres (`memberUids`).

## 4. Données & Persistance (Firestore)
- **Sous-collection :** `users/{uid}/catalog/{entryId}` (1 document par produit pour rester loin de la limite 1 Mo/doc et rechercher localement avec 0 lecture Firestore par frappe).
- **Stratégie d'IDs :** identifiants générés par l'application (`buildBarcodeCatalogId` → `barcode_*`, `buildManualCatalogId` → `manual_*`), avec fusion/déduplication applicative.
- **Codes-barres :** toujours manipulés en `string` ; validation via `sanitizeBarcode` et `isSuspectCatalogBarcode`.
- **Photos locales :** vignettes carrées 240×240 px JPEG (~15–25 Ko) en Base64 via `expo-image-manipulator`.

## 5. UX / UI & Comportements Attendus
- Pré-chargement dans `AddItemPanelV2` après scan ou clic sur une suggestion pour ajuster la quantité avant ajout.
- Bandeau d'ajustement rapide `[- +]` de 4 s après association d'un code-barres.
- **Doublons dans `PersonalCatalogModal` :** affichage sur **2 lignes obligatoires** (texte pleine largeur puis bouton « Garder » dessous) ; disparition complète de la section doublons une fois épurée.

## 6. Points d'Attention & Cas Limites
- **Question ouverte bofrost\* :** trancher entre l'exclusion totale des articles bofrost* (`source === 'bofrost'` / `bofrostCode` ignorés à l'enregistrement et nettoyés) ou leur isolation stricte aux listes bofrost*.
- **Garde-fous catalogue partagé :** définir le filtrage/validation exact de `syncSharedItemsIntoCatalog` lors de l'évolution vers le Catalogue partagé Foyer (mix B+C).

## 7. Évolutions Prévues / TODO
- [ ] Finaliser les améliorations UI de `PersonalCatalogModal` : doublons 2 lignes, disparition section doublons épurée, filtres rapides (`Tous`, `Avec code-barres`, `Manuels`, `Doublons`).
- [ ] Trancher le comportement vis-à-vis des articles bofrost*.
- [ ] Catalogue partagé Foyer (mix B+C) avec socle EAN prioritaire et priorité par rôle.
