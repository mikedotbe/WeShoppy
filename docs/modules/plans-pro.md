# Module : Plans Free / Pro (« Mode bankable »)

> Statut : `En cours` (Étape 5 à finaliser)
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** centraliser les quotas Free, les fonctionnalités réservées Pro, la gestion du déclassement Pro → Free sans perte de données, et l'override Debug pour tester les deux profils.

## 2. Fichiers Clés
- **Constantes :** `src/constants/features.js`
- **Hooks :** `src/hooks/useUserPlan.js`, `src/hooks/useListManagement.js`
- **Composants :** `src/components/ProGateModal.js`, `src/components/ManageListModal.js`, `src/components/ShareListModal.js`
- **App :** `App.js`

## 3. État Réel Actuel du Code (`src/constants/features.js`)
- **`FREE_LIMITS` :** `maxLists: 3`, `maxLoyaltyCards: 3`, `maxCustomTags: 5`.
- **`PRO_ONLY_FEATURES` actuel :**
  - `UNLIMITED_LISTS`
  - `SHARED_LOYALTY_CARDS`
  - `AI_UNIT_CONVERSION` *(à retirer selon décision SmartUnits Free)*
  - `CUSTOM_TAG_COLORS`
  - `BOFROST_MODE`
  - `PERSONAL_CATALOG`
  - *(Note : `SHARE_LISTS` existe dans `FEATURES` mais n'est **pas** dans `PRO_ONLY_FEATURES` actuellement.)*
- **Contrôles déjà présents dans le code :**
  - `FREE_LIMITS.maxLists` vérifié dans `useListManagement.js` et `App.js`.
  - `FREE_LIMITS.maxLoyaltyCards` vérifié dans `useListManagement.js`.
- **Contrôles encore absents du code :**
  - `FREE_LIMITS.maxCustomTags` (déclaré mais non encore vérifié).
  - Verrouillage complet du déclassement Pro → Free (`canReorderLists` gelé, onglets verrouillés à partir de l'index 3, repli sur la 1re liste, contrôle du quota destinataire dans `handleShareList`).

## 4. Règles Métier Cibles (Étape 5)
- **Plafond Free de 3 listes :** personnelles + partagées cumulées ; contrôler également le quota du destinataire lors d'une invitation (`handleShareList`).
- **Déclassement Pro → Free sans suppression :**
  - Historique et données conservés.
  - Onglets à partir de l'index 3 verrouillés (appui simple et appui long).
  - Repli automatique sur la 1re liste au démarrage.
  - Réordonnancement (`canReorderLists`) gelé tant que `lists.length > 3` (l'utilisateur peut quitter ou supprimer une liste pour libérer un emplacement).
- **SmartUnits en Free :** garder les unités intelligentes accessibles sans abonnement Pro.
- **Debug :** l'override Free/Pro reste strictement conditionné à `canDebug && debugMode`.

## 5. Évolutions Prévues / TODO
- [ ] Confirmer le statut final de `SHARE_LISTS` (Pro vs Free dans la limite des 3 listes) et retirer `AI_UNIT_CONVERSION` de `PRO_ONLY_FEATURES`.
- [ ] Appliquer `FREE_LIMITS.maxCustomTags` dans le gestionnaire de tags.
- [ ] Implémenter tous les verrous Étape 5 (`useListManagement.js`, `ManageListModal.js`, `ShareListModal.js`, `ProGateModal.js`, déclassement Pro → Free).
- [ ] Valider les profils Free et Pro via l'override Debug.
