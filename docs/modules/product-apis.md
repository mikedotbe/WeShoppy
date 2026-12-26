# Module : APIs Produits, Scanner & Prix

> Statut : `Actif`
> Dernière mise à jour : 2026-12-24

## 1. Objectif & Périmètre
- **Rôle :** identifier les produits par code-barres (EAN) ou recherche texte en interrogeant la Mémoire Pro puis plusieurs enseignes en parallèle, détecter automatiquement le rayon et suivre les prix par enseigne.
- **Hors périmètre :** livres ISBN `978`/`979` (gérés par [books.md](./books.md)) et catalogue bofrost* (géré par [bofrost.md](./bofrost.md)).

## 2. Fichiers Clés
- **Services :** `src/services/productService.js`, `src/services/collectAndGoService.js`, `src/services/carrefourBeService.js`, `src/services/carrefourFrService.js`, `src/services/delhaizeService.js`, `src/services/actionBeService.js`, `src/services/huboService.js`, `src/services/mrBricolageService.js`, `src/services/georgesService.js`, `src/services/vandenBorreService.js`, `src/services/coolblueService.js`
- **Hooks :** `src/hooks/useBarcodeScanner.js`
- **Composants :** `src/components/ScannerModal.js`, `src/components/BarcodeLookupDebugModal.js`
- **Constantes :** `src/constants/categories.js`, `src/constants/stores.js`

## 3. Règles Métier & Invariants
- **Codes sources courts (3 lettres, partout : UI, debug, Firestore) :**
  - `mem` : Mémoire Pro (Catalogue Personnel Pro)
  - `cag` : Collect & Go (`collectAndGoService.js`)
  - `cbe` : Carrefour Belgique (`carrefourBeService.js`)
  - `cfr` : Carrefour France (`carrefourFrService.js`) — **isolé uniquement si `storeId === 'carrefour_fr'` ou `country === 'FR'`** (pastille pays `BE`/`FR` sur les listes Carrefour, verrouillée tant que `items.length > 0`)
  - `del` : Delhaize Belgique (`delhaizeService.js`, GraphQL Persisted Query)
  - `act` : Action Belgique (`actionBeService.js`, GraphQL Persisted Query) — **isolé uniquement si `storeId === 'action'`**
  - `hub` : Hubo Belgique (`huboService.js`, Algolia + clé dynamique) — **isolé uniquement si `storeId === 'hubo'`**
  - `mrb` : Mr.Bricolage Belgique (`mrBricolageService.js`, PrestaShop `ambjolisearch`, FR uniquement `id_lang=1`) — **isolé uniquement si `storeId === 'mrbricolage'`**
  - `geo` : Fernand Georges (`georgesService.js`, AJAX Magento/Hyvä `georges.be`) — **recherche texte uniquement sur les listes `diy` hors Hubo et Mr.Bricolage** (`brico`, `gamma`, `leroymerlin`, liste libre `diy`)
  - `vdb` : Vanden Borre (`vandenBorreService.js`, Algolia `RUN_Product_FR` / `RUN_Product_NL`) — **isolé uniquement si `storeId === 'vandenborre'`**
  - `cbl` : Coolblue Belgique (`coolblueService.js`, Server Action RSC `fetcher`) — **isolé uniquement si `storeId === 'coolblue'`**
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
- **Hubo Belgique (`hub`) :** Algolia (`prod_hubo_products_fr_BE` / `prod_hubo_products_nl_BE`) avec génération dynamique de la Secured API Key via `POST https://api.hubo.be/web/Hubo_Base_Store/search/parameters` (`LANGUAGE: fr_BE|nl_BE`, jamais de clé en dur ; rafraîchissement automatique sur 401/403). Supporte la recherche texte et les EAN-13 directs ; sélectionne uniquement les miniatures `.jpg` (`440x330` / `302x226`, exclusion des `.tif`). **Strictement isolé aux listes Hubo (`storeId === 'hubo'`)**, avec fallback `off`.
- **Mr.Bricolage Belgique (`mrb`) :** PrestaShop `ambjolisearch` (`https://www.mr-bricolage.be/module/ambjolisearch/jolisearch`, FR uniquement `id_lang=1`). Supporte la recherche texte et les EAN-13 directs ; renvoie titre, marque (via facettes), EAN extrait de l'URL, prix EUR, photo JPEG et catégorie. **Strictement isolé aux listes Mr.Bricolage (`storeId === 'mrbricolage'`)**, avec fallback `off`.
- **Fernand Georges (`geo`) :** autocomplétion AJAX (`https://www.georges.be/{fr-be|nl-be}/search/ajax/suggest/?q=...`) ; renvoie titre pro et photo JPEG sans prix public (B2B `hideprice`), pas d'indexation EAN-13. Utilisé uniquement en **recherche texte** pour les listes `diy` hors Hubo et Mr.Bricolage (`brico`, `gamma`, `leroymerlin`, liste libre `diy`).
- **Vanden Borre (`vdb`) :** Algolia (`RUN_Product_FR` / `RUN_Product_NL`, clé publique *Search-Only* + `Referer: https://www.vandenborre.be/`). Supporte la recherche texte FR/NL et les EAN-13 directs ; renvoie titre, marque, `ean` en `string`, prix TTC (`price.total`), famille/rubrique et miniature JPEG `300px`. **Strictement isolé aux listes Vanden Borre (`storeId === 'vandenborre'`)**, avec fallback `off`.
- **Coolblue Belgique (`cbl`) :** Next.js Server Action RSC `fetcher` (`https://www.coolblue.be/fr` et `/nl`), avec auto-découverte dynamique du hash `Next-Action` dans les chunks JS si Coolblue redéploie son front-end. Supporte la recherche texte FR/NL et les EAN-13 directs ; renvoie titre, marque, prix TVAC (`salesPrice.includingVat`), avis et miniature JPEG `300xauto`. **Strictement isolé aux listes Coolblue (`storeId === 'coolblue'`)**, avec fallback `off`.
- **Open Food Facts (`off`) :** photos utilisateurs souvent médiocres → fallback uniquement.

## 5. Évolutions Prévues / TODO
- [ ] **Audit champs EAN bruts :** vérifier dans `BarcodeLookupDebugModal` quels champs (`DefaultBarcode`, `BarcodeType`, `attributes.ean`, etc.) sont exposés par `cag`, `cbe`, `cfr`, `del` en recherche texte.
- [ ] **Rattachement EAN depuis la recherche texte :** normaliser `barcode`/`ean` en sortie des services, avec confirmation sur les cas ambigus (multi-formats).
- [ ] **Pôle Pharmacie (Newpharma + Farmaline.be) :**
  - **Newpharma (`newpharmaService.js`) :** conserver dans le réseau Xtra (recherche texte) ; `New-Pharma-Csrf-Token` dynamique (ne jamais coder en dur : préchauffer `https://www.newpharma.be/`, cache mémoire, refresh sur HTTP 401) ; privilégier le prix TVAC du bloc `price__sale` ; n'indexe pas les EAN-13 issus des GS1 DataMatrix.
  - **Farmaline.be :** shop/endpoint principal envisagé pour les articles pharmacie et codes-barres (API Algolia + GS1 DataMatrix). Médicaments sur prescription en saisie manuelle uniquement.
- [ ] **Étape 6 (ultérieure) :** recherche d'images Web via relais serveur (`api.weshoppy.eu`, jamais de clé API payante dans l'APK).
