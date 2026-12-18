// Service API Livres (ISBN-13 : préfixes 978 / 979)
// Cascade : 1) Librairie Club ("club" + fiche produit) -> 2) Open Library ("ol") -> 3) BnF SRU ("bnf")
import { t } from '../i18n/translations';

const LIBRAIRIE_CLUB_ORIGIN = 'https://www.librairieclub.be';
const LIBRAIRIE_CLUB_AUTOCOMPLETE_URL =
  `${LIBRAIRIE_CLUB_ORIGIN}/services/Ecom-Club/fr-BE/SuggestionSearch/Autocomplete` +
  '?dataSource=%7BDECFDF39-DC39-4706-B61B-27D0FB06CE38%7D&language=fr-BE';

const DEFAULT_TIMEOUT_MS = 6500;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const ISBN_REGEX = /^97[89]\d{10}$/;

export const BOOK_STORE_IDS = ['club', 'librairie', 'books'];

export const BOOK_GENRE_OPTIONS = [
  { id: 'roman', labelKey: 'bookGenreRoman', icon: 'book-outline', color: '#4338CA' },
  { id: 'thriller', labelKey: 'bookGenreThriller', icon: 'eye-outline', color: '#B91C1C' },
  { id: 'bd', labelKey: 'bookGenreBd', icon: 'chatbubbles-outline', color: '#D97706' },
  { id: 'manga', labelKey: 'bookGenreManga', icon: 'sparkles-outline', color: '#DB2777' },
  { id: 'sf_fantasy', labelKey: 'bookGenreSfFantasy', icon: 'planet-outline', color: '#7C3AED' },
  { id: 'jeunesse', labelKey: 'bookGenreJeunesse', icon: 'happy-outline', color: '#059669' },
  { id: 'essai', labelKey: 'bookGenreEssai', icon: 'school-outline', color: '#0369A1' },
  { id: 'pratique', labelKey: 'bookGenrePratique', icon: 'bulb-outline', color: '#0D9488' },
  { id: 'livre', labelKey: 'bookGenreLivre', icon: 'book-outline', color: '#64748B' },
];

const LEGACY_GENRE_TO_ID = {
  roman: 'roman',
  novel: 'roman',
  'policier / thriller': 'thriller',
  'crime / thriller': 'thriller',
  'misdaad / thriller': 'thriller',
  thriller: 'thriller',
  bd: 'bd',
  comics: 'bd',
  strips: 'bd',
  manga: 'manga',
  'sf / fantasy': 'sf_fantasy',
  'sci-fi / fantasy': 'sf_fantasy',
  sf_fantasy: 'sf_fantasy',
  jeunesse: 'jeunesse',
  'children & ya': 'jeunesse',
  jeugd: 'jeunesse',
  'essai / document': 'essai',
  'non-fiction / essay': 'essai',
  'non-fictie / essay': 'essai',
  essai: 'essai',
  'vie pratique': 'pratique',
  'lifestyle & cooking': 'pratique',
  'koken & vrije tijd': 'pratique',
  pratique: 'pratique',
  livre: 'livre',
  livres: 'livre',
  book: 'livre',
  boek: 'livre',
  autres: 'livre',
};

const memoryCache = new Map();

export function isIsbnBarcode(barcode) {
  return ISBN_REGEX.test(String(barcode || '').trim());
}

export function isBookList(list) {
  if (!list) return false;
  if (list.listType === 'book') return true;
  const storeId = String(list.storeId || '').trim().toLowerCase();
  return BOOK_STORE_IDS.includes(storeId);
}

export function normalizeBookGenreId(rawGenre) {
  const key = String(rawGenre || '').trim().toLowerCase();
  return LEGACY_GENRE_TO_ID[key] || 'livre';
}

export function getBookGenreConfig(rawGenre) {
  const id = normalizeBookGenreId(rawGenre);
  return (
    BOOK_GENRE_OPTIONS.find((g) => g.id === id) ||
    BOOK_GENRE_OPTIONS[BOOK_GENRE_OPTIONS.length - 1]
  );
}

export function getBookGenreLabel(rawGenre, language = 'fr') {
  const cfg = getBookGenreConfig(rawGenre);
  return t(language, cfg.labelKey);
}

function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCharCode(Number.parseInt(dec, 10))
    )
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractXmlTag(xml, tagName) {
  const match = xml.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i')
  );
  return match ? decodeHtmlEntities(match[1]) : null;
}

function cleanBnfCreator(rawCreator) {
  if (!rawCreator) return null;
  const withoutRole = rawCreator.split('.')[0].trim();
  if (withoutRole.includes(',')) {
    const [last, first] = withoutRole.split(',').map((s) => s.trim());
    return first && last ? `${first} ${last}` : withoutRole;
  }
  return withoutRole;
}

function cleanBnfPublisher(rawPublisher) {
  if (!rawPublisher) return null;
  return rawPublisher.replace(/\s*\([^)]*\)\s*$/, '').trim() || rawPublisher.trim();
}

function parsePriceNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw * 100) / 100;
  }
  if (raw == null || raw === '') return null;
  const num = Number.parseFloat(String(raw).replace(/\s+/g, '').replace(',', '.'));
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
}

/**
 * Détecte l'identifiant canonique du genre à partir des indices FR / NL / EN.
 */
export function detectBookGenre(hints = []) {
  const rawText = (Array.isArray(hints) ? hints : [hints])
    .filter(Boolean)
    .join(' | ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!rawText) return 'livre';

  // Ignore les rayons parents combinés (FR / NL / EN) pour ne pas classer toutes les BD en Manga
  const hasCombinedComics = /\b(?:bd|strips?|comics?)\s*(?:&|et|en|and)\s*mangas?\b/.test(
    rawText
  );
  const text = rawText.replace(
    /\b(?:bd|strips?|comics?)\s*(?:&|et|en|and)\s*mangas?\b/g,
    ' '
  );

  if (/\b(manga|mangas|shonen|seinen|shojo|kodomo|bd japonais|bd japonaises)\b/.test(text)) {
    return 'manga';
  }
  if (
    /\b(bande dessinee|bandes dessinees|bd|comic|comics|roman graphique|graphic novel|strip|strips|stripverhaal|stripverhalen)\b/.test(
      text
    ) ||
    hasCombinedComics
  ) {
    return 'bd';
  }
  if (/\b(thriller|policier|polar|suspense|crime|detective|enquete|mystery|misdaad|spanning|speurder)\b/.test(text)) {
    return 'thriller';
  }
  if (/\b(fantasy|science fiction|science-fiction|sci-fi|sf|fantastique|dystopie|dystopia)\b/.test(text)) {
    return 'sf_fantasy';
  }
  if (/\b(jeunesse|enfant|enfants|album jeunesse|adolescent|young adult|juvenile|children|kids|jeugd|kinderboek|kinderboeken|prentenboek)\b/.test(text)) {
    return 'jeunesse';
  }
  if (/\b(cuisine|recette|recettes|jardinage|bricolage|vie pratique|sante|bien etre|bien-etre|developpement personnel|loisirs|cooking|cookbook|recipes|gardening|lifestyle|health|koken|kookboek|recepten|tuinieren|vrije tijd|gezondheid)\b/.test(text)) {
    return 'pratique';
  }
  if (/\b(histoire|politique|essai|sciences humaines|biographie|societe|economie|psychologie|philosophie|document|history|politics|essay|biography|science|non-fiction|nonfiction|geschiedenis|politiek|biografie|wetenschap|non-fictie)\b/.test(text)) {
    return 'essai';
  }
  if (/\b(roman|romans|litterature|fiction|nouvelle|nouvelles|poesie|theatre|novel|novels|literature|literatuur|fictie|poezie)\b/.test(text)) {
    return 'roman';
  }

  return 'livre';
}

function extractEncodedJsonField(html, fieldName) {
  const regex = new RegExp(
    `(?:&quot;|")${fieldName}(?:&quot;|")\\s*:\\s*(?:&quot;|")([^"&]+)(?:&quot;|")`,
    'i'
  );
  const match = regex.exec(html);
  return match ? decodeHtmlEntities(match[1]) : null;
}

/**
 * Enrichit un livre Librairie Club depuis sa page produit HTML (JSON-LD + rayons + format).
 */
async function fetchLibrairieClubDetails(productUrl, signal) {
  if (!productUrl) return null;

  try {
    const res = await fetch(productUrl, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'fr-BE,fr;q=0.9',
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      },
    });

    if (!res.ok) return null;
    const html = await res.text();

    // 1. JSON-LD Schema.org Book
    let bookLd = null;
    const ldRegex =
      /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let ldMatch;
    while ((ldMatch = ldRegex.exec(html)) !== null) {
      try {
        const parsed = JSON.parse(ldMatch[1].trim());
        if (parsed?.['@type'] === 'Book') {
          bookLd = parsed;
          break;
        }
      } catch {
        // Ignore les blocs JSON-LD invalides
      }
    }

    const price = parsePriceNumber(bookLd?.offers?.price);
    const priceFormatted =
      price !== null ? `${price.toFixed(2).replace('.', ',')} €` : null;

    const publisher =
      (Array.isArray(bookLd?.publisher)
        ? bookLd.publisher[0]?.name
        : bookLd?.publisher?.name) || null;

    const pages = bookLd?.workExample?.numberOfPages
      ? Number(bookLd.workExample.numberOfPages)
      : null;
    const publishedDate = bookLd?.workExample?.datePublished || null;
    const description = bookLd?.description
      ? decodeHtmlEntities(bookLd.description)
      : null;

    // 2. Format physique, langue et rayons depuis les métadonnées embarquées
    const bookFormat = extractEncodedJsonField(html, 'form');
    const bookLanguage = extractEncodedJsonField(html, 'variant');
    const cat2 = extractEncodedJsonField(html, 'category2');
    const cat3 = extractEncodedJsonField(html, 'category3');
    const cat4 = extractEncodedJsonField(html, 'category4');

    const bcMatch = /bread-crumbs="([^"]+)"/i.exec(html);
    const breadcrumbs = bcMatch
      ? decodeHtmlEntities(bcMatch[1])
          .split('>')
          .map((s) => s.trim())
          .filter(
            (s) =>
              s &&
              s.toLowerCase() !== 'home' &&
              s.toLowerCase() !== 'livres'
          )
      : [];

    const rawCategories = Array.from(
      new Set([cat2, cat3, cat4, ...breadcrumbs.slice(0, -1)].filter(Boolean))
    );

    const genre = detectBookGenre([...rawCategories, description]);

    return {
      price,
      priceFormatted,
      publisher: publisher ? String(publisher).trim() : null,
      bookFormat: bookFormat || null,
      bookLanguage: bookLanguage || null,
      pages: Number.isFinite(pages) ? pages : null,
      publishedDate,
      description,
      genre,
      categoriesTags: rawCategories.length ? rawCategories : [genre],
    };
  } catch {
    return null;
  }
}

async function fetchFromLibrairieClub(isbn, signal) {
  try {
    const res = await fetch(LIBRAIRIE_CLUB_AUTOCOMPLETE_URL, {
      method: 'POST',
      signal,
      headers: {
        Accept: 'application/json, */*',
        'Accept-Language': 'fr-BE,fr;q=0.9',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        Referer: `${LIBRAIRIE_CLUB_ORIGIN}/`,
        Origin: LIBRAIRIE_CLUB_ORIGIN,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: `searchText=${encodeURIComponent(isbn)}`,
    });

    if (!res.ok) return null;
    const json = await res.json();

    const groups = Array.isArray(json?.autocomplete) ? json.autocomplete : [];
    const items = groups.flatMap((g) =>
      Array.isArray(g?.autocompletes) ? g.autocompletes : []
    );
    if (!items.length) return null;

    const book =
      items.find((it) => String(it?.relativeUrl || '').includes(isbn)) ||
      items[0];

    const title = String(book?.text || book?.searchText || '').trim();
    if (!title) return null;

    const author = String(book?.subText || '').trim() || null;
    const image = book?.imageUrl
      ? book.imageUrl.startsWith('http')
        ? book.imageUrl
        : `${LIBRAIRIE_CLUB_ORIGIN}${book.imageUrl}`
      : null;
    const productUrl = book?.relativeUrl
      ? `${LIBRAIRIE_CLUB_ORIGIN}${book.relativeUrl}`
      : null;

    // Enrichissement depuis la fiche produit (prix, format, genre, pages, résumé)
    const details = await fetchLibrairieClubDetails(productUrl, signal);

    return {
      source: 'club',
      barcode: isbn,
      externalId: isbn,
      name: author ? `${title} — ${author}` : title,
      productName: title,
      brand: author,
      image,
      price: details?.price ?? null,
      priceFormatted: details?.priceFormatted ?? null,
      unitPrice: null,
      packaging: details?.bookFormat || details?.publisher || null,
      bookFormat: details?.bookFormat || null,
      publisher: details?.publisher || null,
      genre: details?.genre || 'livre',
      pages: details?.pages ?? null,
      publishedDate: details?.publishedDate || null,
      bookLanguage: details?.bookLanguage || null,
      description: details?.description || null,
      nutriscore: null,
      categoriesTags: details?.categoriesTags || ['livre'],
      productUrl,
      fetchedAt: Date.now(),
      debug: `club: OK (${title}${details?.genre ? ` · ${details.genre}` : ''})`,
    };
  } catch {
    return null;
  }
}

async function fetchFromOpenLibrary(isbn, signal) {
  try {
    const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(
      isbn
    )}&format=json&jscmd=data`;

    const res = await fetch(url, {
      method: 'GET',
      signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) return null;
    const json = await res.json();
    const book = json?.[`ISBN:${isbn}`];
    if (!book?.title) return null;

    const title = String(book.title).trim();
    const authors = Array.isArray(book.authors)
      ? book.authors.map((a) => a?.name).filter(Boolean).join(', ')
      : null;
    const publisher = Array.isArray(book.publishers)
      ? book.publishers[0]?.name || null
      : null;
    const image =
      book.cover?.medium || book.cover?.large || book.cover?.small || null;
    const subjects = Array.isArray(book.subjects)
      ? book.subjects.map((s) => s?.name).filter(Boolean)
      : [];
    const genre = detectBookGenre(subjects);

    return {
      source: 'ol',
      barcode: isbn,
      externalId: isbn,
      name: authors ? `${title} — ${authors}` : title,
      productName: title,
      brand: authors || publisher || null,
      image,
      price: null,
      priceFormatted: null,
      unitPrice: null,
      packaging: publisher || null,
      bookFormat: null,
      publisher,
      genre,
      pages: book.number_of_pages ? Number(book.number_of_pages) : null,
      publishedDate: book.publish_date || null,
      bookLanguage: null,
      description: null,
      nutriscore: null,
      categoriesTags: subjects.length ? subjects : [genre],
      productUrl: book.url || null,
      fetchedAt: Date.now(),
      debug: `ol: OK (${title} · ${genre})`,
    };
  } catch {
    return null;
  }
}

async function fetchFromBnf(isbn, signal) {
  try {
    const url = `https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.isbn%20all%20%22${encodeURIComponent(
      isbn
    )}%22&recordSchema=dublincore`;

    const res = await fetch(url, {
      method: 'GET',
      signal,
      headers: { Accept: 'application/xml, text/xml, */*' },
    });

    if (!res.ok) return null;
    const xml = await res.text();
    const count = Number.parseInt(
      extractXmlTag(xml, 'srw:numberOfRecords') || '0',
      10
    );
    if (!count) return null;

    const rawTitle = extractXmlTag(xml, 'dc:title');
    if (!rawTitle) return null;

    const title = rawTitle.split(' / ')[0].trim();
    const creator = cleanBnfCreator(extractXmlTag(xml, 'dc:creator'));
    const publisher = cleanBnfPublisher(extractXmlTag(xml, 'dc:publisher'));
    const subject = extractXmlTag(xml, 'dc:subject');
    const genre = detectBookGenre([subject, rawTitle]);

    return {
      source: 'bnf',
      barcode: isbn,
      externalId: isbn,
      name: creator ? `${title} — ${creator}` : title,
      productName: title,
      brand: creator || publisher || null,
      image: null,
      price: null,
      priceFormatted: null,
      unitPrice: null,
      packaging: publisher || null,
      bookFormat: null,
      publisher,
      genre,
      pages: null,
      publishedDate: extractXmlTag(xml, 'dc:date') || null,
      bookLanguage: null,
      description: null,
      nutriscore: null,
      categoriesTags: subject ? [subject] : [genre],
      productUrl: null,
      fetchedAt: Date.now(),
      debug: `bnf: OK (${title} · ${genre})`,
    };
  } catch {
    return null;
  }
}

/**
 * Recherche un livre par code-barres ISBN-13 (978 / 979).
 */
export async function lookupBookByIsbn(
  barcode,
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanIsbn = String(barcode || '').trim();
  if (!isIsbnBarcode(cleanIsbn)) return null;

  const cached = memoryCache.get(cleanIsbn);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let result = await fetchFromLibrairieClub(cleanIsbn, controller.signal);
    if (!result && !controller.signal.aborted) {
      result = await fetchFromOpenLibrary(cleanIsbn, controller.signal);
    }
    if (!result && !controller.signal.aborted) {
      result = await fetchFromBnf(cleanIsbn, controller.signal);
    }

    memoryCache.set(cleanIsbn, { savedAt: Date.now(), value: result });
    return result;
  } finally {
    clearTimeout(timer);
  }
}