# Module : Livres, ISBN & Librairie Club

> Statut : `Actif`
> Dernière mise à jour : 2026-12-21

## 1. Objectif & Périmètre
- **Rôle :** détecter les codes-barres ISBN-13 (`978` / `979`), enrichir automatiquement la fiche livre (titre, auteur, éditeur, genre, couverture, prix si dispo), proposer un affichage dédié et reconnaître les listes librairie (ex. Librairie Club).
- **Plan requis :** disponible dès Free (création de liste soumise au quota Free `maxLists: 3`).

## 2. Fichiers Clés
- **Services :** `src/services/bookService.js`
- **Composants :** `src/components/BookItemRow.js`, `src/components/BookDetailModal.js`, `src/components/BookDetectedModal.js`, `src/components/AddItemPanelV2.js`
- **Constantes / i18n :** `src/constants/categories.js` (`catBook`), clés `bookGenre*` et livres dans `src/i18n/{en,fr,nl}.js`

## 3. Règles Métier & Invariants
- **Détection ISBN :** `isIsbnBarcode(barcode)` via `/^97[89]\d{10}$/` (toujours manipulé en `string`).
- **Détection d'une liste Livres (`isBookList`) :** `list.listType === 'book'` ou `storeId` inclus dans `BOOK_STORE_IDS` (`['club', 'librairie', 'books']`).
- **Cascade de lookup (`lookupBookByIsbn`) :**
  1. **Librairie Club (`club`)** : autocomplete `librairieclub.be` + fiche produit.
  2. **Open Library (`ol`)** : fallback international.
  3. **BnF SRU (`bnf`)** : fallback francophone.
- **Genres canoniques (`BOOK_GENRE_OPTIONS`) :** `roman`, `thriller`, `bd`, `manga`, `sf_fantasy`, `jeunesse`, `essai`, `pratique`, `livre` — normalisés via `normalizeBookGenreId` (rétrocompatibilité multilingue `LEGACY_GENRE_TO_ID`) et traduits via `getBookGenreLabel`.
- **Résilience :** timeout `DEFAULT_TIMEOUT_MS = 6500` et cache mémoire `CACHE_TTL_MS = 5 min` ; échec silencieux d'une source pour laisser la cascade continuer.

## 4. Points d'Attention & Cas Limites
- Ne jamais coder en dur les libellés de genres : passer par `getBookGenreLabel(rawGenre, language)`.
- Si un livre est scanné dans une liste classique et propose la création d'une liste Librairie Club (`BookDetectedModal`), respecter le quota Free (`FREE_LIMITS.maxLists`).
