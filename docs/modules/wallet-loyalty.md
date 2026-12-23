# Module : Portefeuille, Cartes de Fidélité & Réseau Xtra

> Statut : `Actif` (évolutions majeures en backlog)
> Dernière mise à jour : 2026-12-22

## 1. Objectif & Périmètre
- **Rôle :** stocker et afficher rapidement en caisse les cartes de fidélité (code-barres / QR code, luminosité maximale via `expo-brightness`), personnelles ou partagées, y compris pour des **enseignes personnalisées (« Autre »)** hors `KNOWN_STORES`.
- **Plan requis :** cartes personnelles et personnalisées (« Autre ») **sans limite de quota** ; cartes partagées avec une liste en Pro (`FEATURES.SHARED_LOYALTY_CARDS`).

## 2. Fichiers Clés
- **Composants :** `src/components/WalletScreen.js`, `src/components/WalletModal.js`, `src/components/LoyaltyCardModal.js`, `src/components/StoreLogo.js`, `src/components/StoreStickerWatermark.js`
- **Services / Hooks :** `src/services/listService.js` (`saveLoyaltyCardDoc`, `deleteLoyaltyCardDoc`), `src/hooks/useListManagement.js`
- **Constantes :** `src/constants/stores.js` (`DOMAIN_TYPES`, `LOYALTY_NETWORKS`, `resolveLoyaltyCardKey`, `getWalletSelectableStores`), `src/constants/features.js`

## 3. Règles Métier Implémentées
- **Séparation stricte Enseignes vs Cartes de fidélité (`showInLists`, `showInWallet`, `isLoyaltyNetwork`) :**
  - `xtra` n'est pas une enseigne (`type: null`, `isLoyaltyNetwork: true`, `showInLists: false`, `showInWallet: true`).
  - Les 16 enseignes sans programme de fidélité connu (`aldi`, `weba`, `maisondu`, `jysk`, `ohgreen`, `selexion`, `vandenborre`, `coolblue`, `krefel`, `broze`, `amazon`, `bol`, `farmaline`, `zeeman`, `primark`, `zara`) ainsi que `bofrost` ont `showInWallet: false` (exclues du sélecteur Wallet tout en conservant leur `type` pour les listes).
  - Programmes de fidélité FR renseignés : `intermarche`, `leclerc`, `carrefour_fr` (alias `carrefour_be` → `carrefour`).
  - Recherche dans `WalletScreen` insensible aux accents ; `LoyaltyCardModal` protège strictement `canEdit === false`, adopte un layout anti-troncature et affiche un avertissement explicite avant suppression d'une carte réseau Xtra.
- **Cartes personnalisées (« Autre ») :**
  - Stockées sous `users/{uid}.loyaltyCards[custom_<timestamp>]` avec `number` (`string`), `format`, `customName` / `customStoreName` (rétrocompatibles), `customColor` et `updatedAt`, sans limite de quota.
  - Bouton dédié « Autre enseigne (carte personnalisée) » en tête du sélecteur de magasins de `WalletScreen` (pré-remplit le nom avec la recherche en cours) ; nom et couleur (pastilles `CUSTOM_CARD_COLORS`) préservés dans `walletTarget` lors d'un scan caméra.
- **Distinction stricte icônes listes vs stickers cartes de fidélité :**
  - **Listes & petites pastilles (`StoreLogo.js`, 18–34 px) :** scan automatique de `assets/icons/` (`PNG`, `JPG`, `WEBP`, `SVG` — un `.svg` dans `assets/icons/` prime sur un `.png`/`.jpg` de même nom). Priorité : icône locale `assets/icons/` (100 % hors-ligne, instantanée) → favicon Google S2 en ligne → repli SVG `assets/logos/` → initiales colorées.
  - **Cartes de fidélité (`StoreStickerWatermark.js`, 135×135 px) :** utilisation exclusive des **logos SVG locaux grand format** (`assets/logos/*.svg`) avec contour blanc façon sticker.
- **Couleur des cartes connues :**
  - Priorité appliquée dans `WalletScreen`, `WalletModal` et `LoyaltyCardModal` : `store.color` (couleurs officielles curatées dans `src/constants/stores.js`, alignées sur les logos actuels : Lunch Garden `#008F67`, Brico `#ffd600`, Carrefour `#004E9E`, Club `#FFD100`, Krëfel `#01A6F9`, WEBA `#009DE2`, AVA `#57BA5A`, Aveve `#0994DC`, CoMarché `#1B8357`, OKay `#0F54A3`, Newpharma `#213163`, etc.) → `card.customColor` (cartes « Autre ») → `getStoreSvgColor(storeId)` en secours uniquement.
- **Déduplication Perso / Listes partagées :**
  - Dans `WalletScreen`, `WalletModal` et le compteur `totalSavedCardsCount` (`useListManagement.js`), les cartes sont dédupliquées par `(enseigne ou réseau canonique + numéro normalisé)`.
  - Si une liste partagée porte exactement le même numéro que la carte personnelle, une seule carte s'affiche avec le libellé fusionné `Perso · Partagée (<liste>)` ; si plusieurs listes partagées partagent le même numéro (distinct du perso), elles sont également regroupées en une seule entrée.
- **Réseau Carte Xtra & Mode Partenaire (`loyaltyNetworkId: 'xtra'`) :**
  - Architecture générique via `LOYALTY_NETWORKS` et helpers dans `src/constants/stores.js` (`getListSelectableStores`, `getLoyaltyNetworkForStore`, `getLoyaltyCardStorageKey`, `getLoyaltyNetworkPartners`, `resolvePersonalLoyaltyCard`, `countUniquePersonalLoyaltyCards`).
  - **Liaison bidirectionnelle automatique :** scanner/enregistrer une carte sur `xtra` ou sur n'importe quel partenaire la stocke sous la clé canonique `users/{uid}.loyaltyCards.xtra` (en nettoyant les éventuelles clés partenaires redondantes) et la rend immédiatement disponible sur Xtra et tous ses partenaires (compte pour 1 seule carte dans le quota Free).
  - **Partenaires listes + wallet :** Colruyt (`colruyt`), Bio-Planet (`bioplanet`), OKay (`okay`), Collect&Go (`collectandgo`), Spar (`spar`), CoMarché (`comarche`), DreamLand (`dreamland`), Newpharma (`newpharma`).
  - **Wallet / partenaire Xtra uniquement (`walletOnly: true`, exclus de `StoreDropdownPicker` et `detectStoreFromListName`) :** Xtra (`xtra`), DATS 24 (`dats24`).
  - **Colruyt Group Academy :** exclu des deux.

## 4. Décisions Backlog Validées (non encore codées)
- **Partage de cartes de fidélité enrichi :**
  - Partage direct hors liste (`sharedCards/{cardId}`), mode Foyer, partage ponctuel hors app (vignette image).
  - Lecture seule pour les destinataires, cache hors-ligne en caisse, switch rapide Perso/Partagée, mémo titulaire.

## 5. Évolutions Prévues / TODO
- [ ] Implémenter le partage direct `sharedCards/{cardId}`, le cache hors-ligne caisse et le switch Perso/Partagée.
