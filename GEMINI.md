# WeShoppy — Instructions Projet pour Gemini

## 1. Identité & Stack Technique
- **Application :** WeShoppy (application mobile de listes de courses intelligentes et collaboratives).
- **Stack :** Expo / React Native, Firebase / Firestore.
- **Langage strict :** **JavaScript pur uniquement (`.js` / `.jsx`)**. Ne jamais générer de TypeScript (`.ts` / `.tsx`) ni d'annotations de type TS.
- **Charte graphique officielle :**
  - Forest Green : `#113127`
  - Mint Green : `#10D38A`
  - Soft Sage : `#DCEFE6`
  - Off-White : `#FAF9F6`
  - Charcoal Ink : `#1C2421`

## 2. Règles de Travail & Git
- **Ne jamais deviner :** toujours lire les fichiers réels du dépôt avant de proposer ou d'appliquer une modification (vérifier les noms exacts d'exports, signatures de fonctions et props).
- **Autonomie Git / Build :** ne jamais exécuter `git commit`, `git push` ni lancer de build EAS (`eas build`) sans demande explicite.
- **Modifications propres :** privilégier des changements ciblés et cohérents avec l'architecture existante (hooks dans `src/hooks/`, services dans `src/services/`, composants dans `src/components/`, constantes dans `src/constants/`).

## 3. Internationalisation (i18n)
- **Langues supportées :** `en`, `fr`, `nl` dans `src/i18n/en.js`, `src/i18n/fr.js`, `src/i18n/nl.js` (et `src/i18n/translations.js`).
- **Zéro texte en dur :** aucun libellé UI ni mot-clé multilingue ne doit être codé en dur dans les composants ou services (y compris les mots-clés de détection de rayons `categoryWords` et d'ingrédients `ingredientWords`).
- **Structure des fichiers langue :** conserver les commentaires de regroupement par section et garder l'ordre EN, FR, NL lors de mises à jour groupées.
- **Rayons (`src/constants/categories.js`) :** utiliser les IDs anglais stables (`catFruitsVeg`, `catBook`, `catDairyEggs`, `catOther`, etc.) avec rétrocompatibilité Firestore via `normalizeCategoryId`.

## 4. Conventions Métier & Données
- **Codes produits & codes-barres :** toujours manipuler les EAN, ISBN et codes articles (notamment bofrost*, ex. `"02814"`, `"00616"`) en **`string`** pour préserver les zéros initiaux.
- **Catalogue Personnel Pro (`src/services/catalogService.js`, `src/hooks/usePersonalCatalog.js`) :**
  - Stockage Firestore sous `users/{uid}/catalog/{entryId}` avec préfixes `barcode_*` / `manual_*`.
  - Seuil de recherche/suggestions : **3 caractères minimum** (`CATALOG_MIN_SEARCH_LENGTH = 3`).
  - Normalisation canonique (accents, `œ`/`oe`, pluriels simples) en préservant les conditionnements (`x12`, `50cl`, `500g`).
  - Toujours préserver `sourceDefaults` pour le bouton **Reset** et ne jamais écraser les alias utilisateur lors de l'association d'un code-barres.
- **Mode bofrost* :**
  - Recherche déclenchée à partir de **3 caractères minimum**.
  - Le type de liste et le site/langue bofrost* sont **verrouillés tant que `items.length > 0`** (le déverrouillage passe par le vidage complet de la liste).
  - Photos verrouillées (non modifiables par l'utilisateur), pas de champ commentaire, quantités en pièces (`p`) et calcul du total de la liste.
- **Plan Free / Pro & Debug :**
  - Les quotas et restrictions sont centralisés dans `src/constants/features.js`.
  - Tous les outils de diagnostic (boutons de test API, override Free/Pro, modale debug) doivent rester strictement conditionnés à `canDebug && debugMode`.

## 5. APIs Produits & Résilience Réseau
- **Codes sources (`src/services/productService.js`) :**
  - `cag` : Collect & Go
  - `cbe` : Carrefour Belgique
  - `cfr` : Carrefour France (isolé uniquement si `storeId === 'carrefour_fr'` ou `country === 'FR'`)
  - `del` : Delhaize Belgique (GraphQL Persisted Query)
  - `off` : Open Food / Beauty / Products Facts (fallback)
  - Livres (`src/services/bookService.js` -> `lookupBookByIsbn`) : détection ISBN `978`/`979` via Librairie Club (`club`), puis Open Library (`ol`), puis fallback BnF SRU (`bnf`).
- **Tolérance aux erreurs :** tout appel API externe doit avoir un timeout court et échouer silencieusement (notamment en cas de HTTP 403 / Akamai ou token expiré) afin de laisser la cascade continuer sans jamais bloquer un scan.
- **Prix :** conserver `pricesByStore` et fusionner l'historique glissant `priceHistory` (max 12 entrées) via `mergePriceHistory`.

## 6. Documentation & Mémoire Modulaire (`docs/`)
- **Index central :** [docs/README.md](docs/README.md) recense les modules documentés et leurs fichiers sources clés.
- **Contexte global & Roadmap :** [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) regroupe la vision produit, les décisions transverses, la roadmap et les questions ouvertes.
- **Fiches par module :** chaque module dispose de sa propre fiche dans `docs/modules/<module>.md` basée sur [docs/modules/_TEMPLATE.md](docs/modules/_TEMPLATE.md).
- **Règle d'utilisation :**
  - Avant de modifier un module existant, vérifier dans `docs/README.md` si une fiche `docs/modules/<module>.md` existe et la lire.
  - Lors de la création d'un nouveau module ou d'une évolution métier significative, créer ou mettre à jour la fiche `docs/modules/<module>.md` correspondante et tenir `docs/README.md` à jour.
  - Garder `GEMINI.md` concis (règles globales uniquement) et placer les détails spécifiques dans `docs/modules/`.
