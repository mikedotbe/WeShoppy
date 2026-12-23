# Module : Portefeuille, Cartes de Fidélité & Réseau Xtra

> Statut : `Actif` (évolutions majeures en backlog)
> Dernière mise à jour : 2026-12-22

## 1. Objectif & Périmètre
- **Rôle :** stocker et afficher rapidement en caisse les cartes de fidélité (code-barres / QR code, luminosité maximale via `expo-brightness`), personnelles ou partagées, y compris pour des **enseignes personnalisées (« Autre »)** hors `KNOWN_STORES`.
- **Plan requis :** Free jusqu'à `FREE_LIMITS.maxLoyaltyCards` (`3` cartes personnelles, vérifié dans `useListManagement.js`) ; cartes illimitées et partagées en Pro (`FEATURES.SHARED_LOYALTY_CARDS`).

## 2. Fichiers Clés
- **Composants :** `src/components/WalletScreen.js`, `src/components/WalletModal.js`, `src/components/LoyaltyCardModal.js`, `src/components/StoreLogo.js`, `src/components/StoreStickerWatermark.js`
- **Services / Hooks :** `src/services/listService.js` (`saveLoyaltyCardDoc`, `deleteLoyaltyCardDoc`), `src/hooks/useListManagement.js`
- **Constantes :** `src/constants/stores.js`, `src/constants/features.js`

## 3. Règles Métier Implémentées
- **Cartes personnalisées (« Autre ») :**
  - Stockées sous `users/{uid}.loyaltyCards[custom_<timestamp>]` avec `number` (`string`), `format`, `customName`, `customColor` et `updatedAt`.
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
