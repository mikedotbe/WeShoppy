# Module : Portefeuille, Cartes de Fidélité & Réseau Xtra

> Statut : `Actif` (évolutions majeures en backlog)
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** stocker et afficher rapidement en caisse les cartes de fidélité (code-barres / QR code, luminosité maximale via `expo-brightness`), personnelles ou partagées.
- **Plan requis :** Free jusqu'à `FREE_LIMITS.maxLoyaltyCards` (`3` cartes personnelles, vérifié dans `useListManagement.js`) ; cartes illimitées et partagées en Pro (`FEATURES.SHARED_LOYALTY_CARDS`).

## 2. Fichiers Clés
- **Composants :** `src/components/WalletScreen.js`, `src/components/WalletModal.js`, `src/components/LoyaltyCardModal.js`
- **Services / Hooks :** `src/services/listService.js` (`saveLoyaltyCardDoc`, `deleteLoyaltyCardDoc`), `src/hooks/useListManagement.js`
- **Constantes :** `src/constants/stores.js`, `src/constants/features.js`

## 3. Décisions Backlog Validées (non encore codées)
- **Partage de cartes de fidélité enrichi :**
  - Partage direct hors liste (`sharedCards/{cardId}`), mode Foyer, partage ponctuel hors app (vignette image).
  - Lecture seule pour les destinataires, cache hors-ligne en caisse, switch rapide Perso/Partagée, mémo titulaire.
- **Carte Xtra & Mode Partenaire :**
  - Architecture générique par réseau (`loyaltyNetworkId: 'xtra'`) avec liaison/conversion bidirectionnelle automatique.
  - **Partenaires inclus dans le réseau Xtra (listes + wallet) :** Colruyt, Bio-Planet, Okay, Collect&Go, Spar, CoMarché, DreamLand, Newpharma.
  - **DATS 24 :** Wallet / partenaire Xtra uniquement (**hors** création de listes de courses).
  - **Colruyt Group Academy :** exclu des deux (ni listes, ni wallet).

## 4. Évolutions Prévues / TODO
- [ ] Implémenter le réseau générique `loyaltyNetworkId: 'xtra'` et la liaison bidirectionnelle partenaires.
- [ ] Implémenter le partage direct `sharedCards/{cardId}`, le cache hors-ligne caisse et le switch Perso/Partagée.
