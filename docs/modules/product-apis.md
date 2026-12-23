# Module : APIs Produits, Scanner & Prix

> Statut : `Actif`
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** identifier les produits par code-barres (EAN) ou recherche texte en interrogeant la Mémoire Pro puis plusieurs enseignes en parallèle, détecter automatiquement le rayon et suivre les prix par enseigne.
- **Hors périmètre :** livres ISBN `978`/`979` (gérés par [books.md](./books.md)) et catalogue bofrost* (géré par [bofrost.md](./bofrost.md)).

## 2. Fichiers Clés
- **Services :** `src/services/productService.js`, `src/services/collectAndGoService.js`, `src/services/carrefourBeService.js`, `src/services/carrefourFrService.js`, `src/services/delhaizeService.js`, `src/services/actionBeService.js`
- **Hooks :** `src/hooks/useBarcodeScanner.js`
- **Composants :** `src/components/ScannerModal.js`, `src/components/BarcodeLookupDebugModal.js`
- **Constantes :** `src/constants/categories.js`, `src/constants/stores.js`

## 3. Règles Métier & Invariants
- **Codes sources courts (3 lettres, partout : UI, debug, Firestore) :**
  - `mem` : Mémoire Pro (Catalogue Personnel Pro)
  - `cag` : Collect & Go (`collectAndGoService.js`)
  - `cbe` : Carrefour Belgique (`carrefourBeService.js`)
  - `cfr` : Carrefour France (`carrefourFrService.js`) — **isolé uniquement si `storeId === 'carrefour_fr'` ou `country === 'FR'`**
  - `del` : Delhaize Belgique (`delhaizeService.js`, GraphQL Persisted Query)
  - `act` : Action Belgique (`actionBeService.js`, GraphQL Persisted Query) — **isolé uniquement si `storeId === 'action'`**
  - `off` : Open Food / Beauty / Products / PetFood Facts (fallback)
- **Cascade & sélection :**
  - Priorité absolue à la Mémoire Pro (`mem`), puis interrogation en parallèle (`Promise.allSettled`) des enseignes.
  - Sélection de la fiche gagnante par **affinité avec `activeStoreId`** (`resolvePreferredSourceForStore`), sinon par **score de complétude** (`+3` image, `+2` prix, `+2` nom+marque, `+1` rayon, `+1` langue), avec complétion silencieuse des champs manquants.
- **Prix :**
  - Conserver `pricesByStore`.
  - Fusionner l'historique glissant `priceHistory` (**max 12 entrées**, `PRICE_HISTORY_MAX_ENTRIES = 12`) via `mergePriceHistory`.
- **Résilience réseau obligatoire :**
  - Tout appel externe doit avoir un **timeout court**, un cache mémoire si pertinent et **échouer silencieusement** (`return null` / `[]`) sur HTTP 401/403 (Akamai / Cloudflare / token expiré) ou changement de format pour ne jamais bloquer un scan.
- **Metro / imports :** toujours utiliser des `import` statiques sur les services (jamais de `require()` dynamique).

## 4. Spécificités & Contraintes par Source
- **Collect & Go (`cag`) :** `mediaBaseUrl` configurée dans `collectAndGoService.js` (`https://images.collectandgo.be/images/step/JPG`) ; dépend d'en-têtes (`X-Cg-Apikey`, `Wcauthtoken`) et cookies anti-bot (`reese84`) potentiellement éphémères → tolérance 401/403 obligatoire.
- **Carrefour.be (`cbe`) :** 2 étapes (`SearchServices-GetSuggestions` → extraction `pid` via `/(\d+)\.html` → `Product-ShowQuickView?pid=...`), segments `fr_BE` et `default` (NL) ; risque Cloudflare 403.
- **Delhaize (`del`) :** pas de prix exploitable actuellement, dépendance au `sha256Hash` GraphQL et risque Cloudflare 403.
- **Action Belgique (`act`) :** GraphQL Persisted Query `SearchProductsWithSuggestions` (`https://www.action.com/api/graphql`, en-têtes `x-apollo-operation-name`, `apollo-require-preflight: true` et `Accept-Language: fr-BE|nl-BE`) ; renvoie titre, marque, conditionnement (`description`), image, prix et prix unitaire. **Strictement isolé aux listes Action (`storeId === 'action'`)** ; supporte la recherche texte et les codes articles Action (7 chiffres), avec fallback `off` sur les scans EAN non indexés.
- **Open Food Facts (`off`) :** photos utilisateurs souvent médiocres → fallback uniquement.

## 5. Évolutions Prévues / TODO
- [ ] **Audit champs EAN bruts :** vérifier dans `BarcodeLookupDebugModal` quels champs (`DefaultBarcode`, `BarcodeType`, `attributes.ean`, etc.) sont exposés par `cag`, `cbe`, `cfr`, `del` en recherche texte.
- [ ] **Rattachement EAN depuis la recherche texte :** normaliser `barcode`/`ean` en sortie des services, avec confirmation sur les cas ambigus (multi-formats).
- [ ] **Pôle Pharmacie (Newpharma + Farmaline.be) :**
  - **Newpharma (`newpharmaService.js`) :** conserver dans le réseau Xtra (recherche texte) ; `New-Pharma-Csrf-Token` dynamique (ne jamais coder en dur : préchauffer `https://www.newpharma.be/`, cache mémoire, refresh sur HTTP 401) ; privilégier le prix TVAC du bloc `price__sale` ; n'indexe pas les EAN-13 issus des GS1 DataMatrix.
  - **Farmaline.be :** shop/endpoint principal envisagé pour les articles pharmacie et codes-barres (API Algolia + GS1 DataMatrix). Médicaments sur prescription en saisie manuelle uniquement.
- [ ] **Étape 6 (ultérieure) :** recherche d'images Web via relais serveur (`api.weshoppy.eu`, jamais de clé API payante dans l'APK).
