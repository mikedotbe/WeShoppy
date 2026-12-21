# Documentation & Mémoire Projet — WeShoppy

Ce dossier centralise la mémoire durable du projet WeShoppy (décisions produit, règles métier, architecture par module et roadmap). Il complète [GEMINI.md](../GEMINI.md) sans surcharger le contexte global.

## Structure

```text
docs/
├── README.md                  # Cet index central
├── PROJECT_CONTEXT.md         # Vision globale, décisions transverses, roadmap & contraintes
└── modules/
    ├── _TEMPLATE.md           # Modèle à copier pour chaque nouveau module
    └── <nom-du-module>.md     # Une fiche par module fonctionnel
```

## Index des modules

| Module | Fichier | Statut | Fichiers sources clés |
| --- | --- | --- | --- |
| Contexte global & Roadmap | [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) | Actif | `App.js`, `app.json`, `package.json` |
| Livres & ISBN | [modules/books.md](./modules/books.md) | Actif | `src/services/bookService.js`, `src/components/Book*.js` |
| Mode bofrost* | [modules/bofrost.md](./modules/bofrost.md) | Actif (clôturé) | `src/services/bofrostService.js`, `src/utils/bofrostTotals.js`, `src/components/Bofrost*.js` |
| Catalogue Personnel Pro | [modules/personal-catalog.md](./modules/personal-catalog.md) | Actif | `src/services/catalogService.js`, `src/hooks/usePersonalCatalog.js`, `src/components/PersonalCatalogModal.js` |
| APIs Produits & Scanner | [modules/product-apis.md](./modules/product-apis.md) | Actif | `src/services/productService.js`, `src/services/*Service.js`, `src/hooks/useBarcodeScanner.js` |
| Listes, Partage & Saisie | [modules/lists-sharing.md](./modules/lists-sharing.md) | Actif | `src/services/listService.js`, `src/hooks/useFirestoreSync.js`, `src/hooks/useListManagement.js`, `src/components/AddItemPanelV2.js` |
| Portefeuille & Fidélité | [modules/wallet-loyalty.md](./modules/wallet-loyalty.md) | Actif | `src/components/WalletScreen.js`, `src/components/WalletModal.js`, `src/components/LoyaltyCardModal.js` |
| Plans Free / Pro | [modules/plans-pro.md](./modules/plans-pro.md) | En cours (Étape 5) | `src/constants/features.js`, `src/hooks/useUserPlan.js`, `src/components/ProGateModal.js` |
| Tags & Personnes | `modules/tags-people.md` | À créer | `src/hooks/useTagsManager.js`, `src/components/TagsManagerModal.js`, `src/components/PeopleManagerModal.js`, `src/components/TagFilterBar.js` |

## Conventions de maintenance

1. **Nommage :** `kebab-case` en anglais simple (ex. `docs/modules/books.md`, `docs/modules/personal-catalog.md`).
2. **Création d'un module :** copier [modules/_TEMPLATE.md](./modules/_TEMPLATE.md) et mettre à jour le tableau ci-dessus (statut `Actif` + lien cliquable).
3. **Synchronisation :** à chaque nouvelle règle métier ou évolution importante d'un module, mettre à jour sa fiche dans la même session.
4. **Règles transverses :** les conventions qui s'appliquent à tout le projet restent dans [GEMINI.md](../GEMINI.md) ; les détails propres à un module vont dans `docs/modules/<module>.md`.
