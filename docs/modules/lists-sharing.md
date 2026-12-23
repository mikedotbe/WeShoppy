# Module : Listes, Partage, Déplacement & Saisie (`AddItemPanelV2`)

> Statut : `Actif`
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** création/gestion des listes classiques et partagées, ajout rapide d'articles (`AddItemPanelV2`), déplacement d'articles entre listes, synchronisation Firestore temps réel et routage depuis les notifications natives.

## 2. Fichiers Clés
- **Services :** `src/services/listService.js`, `src/services/notificationService.js`, `src/services/unitConversionService.js`
- **Hooks :** `src/hooks/useFirestoreSync.js`, `src/hooks/useListManagement.js`, `src/hooks/useItemActions.js`
- **Composants :** `src/components/AddItemPanelV2.js`, `src/components/ListHeaderBar.js`, `src/components/ManageListModal.js`, `src/components/NewListModal.js`, `src/components/ShareListModal.js`, `src/components/MoveItemModal.js`, `src/components/SwipeableItemRow.js`
- **App :** `App.js`

## 3. Règles Métier & Invariants
- **Domaines de liste (`primaryType` + `secondaryTypes[]`) :**
  - Chaque liste porte un `primaryType` dicté par son enseigne (`stores.js` → `DOMAIN_TYPES`) ou choisi librement sur liste sans enseigne, plus un tableau optionnel `secondaryTypes: string[]` (rétrocompatible avec l'ancien champ `secondaryType` string, ex. Carrefour `grocery` + `['library']`), éditables dans `NewListModal` et `ManageListModal`.
  - **Enseignes à domaines verrouillés (`lockDomains: true`) :** `bofrost` (`bofrost`), `club` (`library`), `brico` / `gamma` / `hubo` / `leroymerlin` (`diy` + `defaultSecondaryTypes: ['garden']`), `newpharma` / `farmaline` (`pharmacy`), `tomandco` / `maxi_zoo` (`pets`). Aucun choix de domaine secondaire n'est affiché sur ces listes.
  - `detectStoreFromListName` utilise des frontières de mots pour éliminer les faux positifs (`di`, `ah`, `ava`, `bol`, `hm`) ; `StoreDropdownPicker` filtre `showInLists !== false` et exclut `s.domain` de la recherche.
- **Déplacement entre listes classiques (`moveItemToListDoc`) :**
  - Autorisé uniquement entre listes classiques (`isClassicList`) ; interdit depuis/vers bofrost* (`BOFROST_MOVE_FORBIDDEN`).
  - Fusionne automatiquement les quantités si un article non coché équivalent existe déjà dans la cible (même unité, tag, note, et même barcode ou nom).
  - Ajoute automatiquement le tag à la liste cible s'il en est absent.
- **Partage & rôles :**
  - Tous les membres d'une liste partagée voient exactement le même contenu/vignette.
  - Hiérarchie des rôles : propriétaire (`ownerUid`) → coéditeurs (`adminUids`) → simples membres (`memberUids`).
- **Notifications natives Android (`pendingNotificationListId` dans `App.js`) :**
  - Met en file l'ID de liste reçu au clic notification et ne bascule sur la liste qu'une fois `lists` chargé depuis Firestore (`activeListReady`).
- **Saisie rapide (`AddItemPanelV2`) :**
  - Couleur/bordures calées sur `activeListColor`.
  - Simple croix `×` de fermeture (sans texte « Fermer »), catégorie masquée (sélection auto silencieuse).
  - Masquer les onglets de listes et la barre de filtres quand le panneau est ouvert.
  - Parsing bidirectionnel quantités/unités (`2 kg pommes`, `baguette x2`, `pommes 500g`) avec surlignage temps réel, badge `×N`, sélecteur tactile `[- 1 +]` et collage multi-articles (`parseMultiItemPaste`).
  - Validation en rafale : OK ajoute l'article, vide le texte, remet l'unité sur `p`, conserve le Tag actif et garde le clavier ouvert.

## 4. Historique & Nettoyage
- **2026-12-21 :** Suppression des reliquats de test `DEBUG_MOCK_SUGGESTIONS` (et prop `debugMode` devenue inutile dans `AddItemPanelV2.js`) ainsi que des clés i18n orphelines `debugAddPanelV2` / `debugAddPanelClassic`.

## 5. Évolutions Prévues / TODO
- [ ] Ajouter le compteur « restant à prendre » par tag dans `TagFilterBar` (en réutilisant `isItemCompleted` de `listService.js`).
