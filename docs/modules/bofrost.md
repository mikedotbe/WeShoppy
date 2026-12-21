# Module : Mode bofrost*

> Statut : `Actif` (clôturé)
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** permettre la gestion de listes dédiées bofrost* avec recherche d'articles par code ou mot-clé sur les sites bofrost* régionaux, fiches détaillées, calcul du total de commande et rappels de livraison.
- **Plan requis :** Pro (`FEATURES.BOFROST_MODE` dans `src/constants/features.js`).
- **Hors périmètre :** édition manuelle des photos, commentaires d'articles, unités autres que pièces (`p`), déplacement d'articles vers/depuis des listes classiques.

## 2. Fichiers Clés
- **Services :** `src/services/bofrostService.js`, `src/services/listService.js` (`isBofrostList`, `isBofrostStoreId`, `isBofrostListLockedDoc`), `src/services/notificationService.js`
- **Utils :** `src/utils/bofrostTotals.js`
- **Composants :** `src/components/BofrostAddModal.js`, `src/components/BofrostDeliveryDateModal.js`, `src/components/BofrostEditItemModal.js`, `src/components/BofrostItemRow.js`, `src/components/BofrostListHeader.js`, `src/components/BofrostProductDetailModal.js`

## 3. Règles Métier & Invariants
- **Activation :** uniquement si `listType === 'bofrost'` ou `storeId === 'bofrost'`.
- **Presets disponibles (`BOFROST_PRESETS`) :** `be-fr` (`DEFAULT_BOFROST_PRESET`), `be-nl`, `lu-fr`, `lu-de`, `de-de`, `at-de`, `fr-fr`.
- **Codes articles :** toujours manipulés en **`string`** pour préserver les zéros initiaux (ex. `"02814"`, `"00616"`, `"00574"`).
- **Recherche :** déclenchée à partir de **3 caractères minimum** avec debounce et cache mémoire (`autocompleteCache`, `productDetailsCache`).
- **Verrouillage (`LIST_TYPE_LOCKED`) :** impossible de changer `storeId`, `listType` ou `sitePresetId` tant que `items.length > 0` ; le déverrouillage exige un vidage complet (`clearAllItemsDoc`).
- **Restrictions d'édition :**
  - Photos verrouillées (non modifiables par l'utilisateur).
  - `comment` forcé à `null`.
  - `unit` forcé à `'p'` (pièces).
  - Calcul du total de la liste via `bofrostTotals.js`.
- **Déplacement interdit (`BOFROST_MOVE_FORBIDDEN`) :** `moveItemToListDoc` bloque tout transfert depuis ou vers une liste bofrost*.

## 4. Données & Persistance (APIs / Notifications)
- **Extraction d'images :** URLs extraites de `primaryImage` (`productMainLG.url`, `productTileSM`, etc.) en conservant la query `?context=...` et en résolvant les chemins relatifs contre l'origine du preset via `resolveBofrostUrl`.
- **Timeout & résilience :** timeout court (`DEFAULT_TIMEOUT_MS = 7000`), décodage d'entités HTML (`decodeHtmlEntities`), extraction d'allergènes (`extractAllergensFromHtml`).
- **Rappels de livraison :** `syncBofrostDeliveryReminders`, `scheduleBofrostTestAtTime`, `triggerBofrostTestReminder` (dépend des permissions natives Android dans `app.json`).

## 5. Points d'Attention & Cas Limites
- Module considéré **clôturé** : éviter toute régression sur les zéros initiaux des codes articles ou le verrou `LIST_TYPE_LOCKED`.
- **Interaction avec Catalogue Personnel Pro :** voir question ouverte dans [personal-catalog.md](./personal-catalog.md) (exclusion totale vs isolation aux listes bofrost*).
