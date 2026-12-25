// Service API Vanden Borre (Algolia - RUN_Product_FR / RUN_Product_NL)
// Code source court : "vdb"
// Isolé strictement aux listes Vanden Borre (storeId === 'vandenborre').

const VDB_ORIGIN = 'https://www.vandenborre.be';
const VDB_IMAGE_BASE = 'https://www.vandenborre.be/WEB/images/products/300/';
const ALGOLIA_APP_ID = 'I0UZ5TJXJ6';
const ALGOLIA_SEARCH_KEY = '2a9ba8fd30e8181af0add6e21c6f6411';
const ALGOLIA_URL = `https://${ALGOLIA_APP_ID.toLowerCase()}-dsn.algolia.net/1/indexes/*/queries`;
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const memoryCache = new Map();

export function isVandenBorreStoreId(storeId = null) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();
  return (
    clean === 'vandenborre' ||
    clean === 'vanden_borre' ||
    clean === 'vanden-borre' ||
    clean === 'vdb'
  );
}

function getVandenBorreLang(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl') ? 'nl' : 'fr';
}

function getVandenBorreIndexName(lang) {
  return lang === 'nl' ? 'RUN_Product_NL' : 'RUN_Product_FR';
}

function buildVandenBorreImageUrl(rawImage) {
  const uri =
    typeof rawImage === 'string'
      ? rawImage.trim()
      : String(rawImage?.uri || '').trim();
  if (!uri) return null;
  if (uri.startsWith('http://') || uri.startsWith('https://')) return uri;
  if (uri.startsWith('//')) return `https:${uri}`;
  if (uri.startsWith('/')) return `${VDB_ORIGIN}${uri}`;
  return `${VDB_IMAGE_BASE}${uri}`;
}

function normalizeVandenBorreProduct(hit, fallbackBarcode = null) {
  if (!hit) return null;

  const cleanProductName = String(
    hit.name || hit.fullname || hit.commercialName || ''
  ).trim();
  if (!cleanProductName) return null;

  const brand = String(hit.brand || '').trim() || null;
  const fullName =
    brand && !cleanProductName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} - ${cleanProductName}`
      : cleanProductName;

  const rawEan =
    hit.ean !== undefined && hit.ean !== null
      ? String(hit.ean).split(',')[0].trim()
      : '';
  const eanStr = rawEan || (fallbackBarcode ? String(fallbackBarcode).trim() : null);
  const externalId = String(hit.id || hit.objectID || '').trim();

  const rawPrice =
    typeof hit.price?.total === 'number' && Number.isFinite(hit.price.total)
      ? Math.round(hit.price.total * 100) / 100
      : typeof hit.price === 'number' && Number.isFinite(hit.price)
      ? Math.round(hit.price * 100) / 100
      : null;

  const priceFormatted =
    rawPrice !== null ? `${rawPrice.toFixed(2).replace('.', ',')} €` : null;

  const levelValues =
    hit.category?.level && typeof hit.category.level === 'object'
      ? Object.values(hit.category.level)
      : [];

  const categoriesTags = Array.from(
    new Set(
      [
        hit.family?.rubric?.name,
        hit.family?.universe?.name,
        ...levelValues,
      ]
        .filter(Boolean)
        .map((label) => `store-cat:${String(label).trim()}`)
    )
  );

  const rawUrl = String(hit.product_page_url || '').trim();
  const productUrl = rawUrl
    ? rawUrl.startsWith('//')
      ? `https:${rawUrl}`
      : rawUrl.startsWith('http')
      ? rawUrl
      : `${VDB_ORIGIN}${rawUrl}`
    : null;

  return {
    source: 'vdb',
    barcode: eanStr,
    externalId,
    name: fullName,
    productName: cleanProductName,
    brand,
    image: buildVandenBorreImageUrl(hit.image || hit.product_image),
    price: rawPrice,
    priceFormatted,
    unitPrice: null,
    packaging: null,
    nutriscore: null,
    categoriesTags,
    productUrl,
    isAvailable: hit.isAvailable !== false,
    fetchedAt: Date.now(),
    debug: `vdb OK (${externalId || 'no-id'}${priceFormatted ? ` · ${priceFormatted}` : ''})`,
  };
}

async function queryVandenBorreAlgolia(term, lang, { hitsPerPage = 8, signal } = {}) {
  const indexName = getVandenBorreIndexName(lang);

  const res = await fetch(ALGOLIA_URL, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Algolia-Application-Id': ALGOLIA_APP_ID,
      'X-Algolia-API-Key': ALGOLIA_SEARCH_KEY,
      Origin: VDB_ORIGIN,
      Referer: `${VDB_ORIGIN}/${lang}/`,
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    },
    body: JSON.stringify({
      requests: [
        {
          indexName,
          query: term,
          hitsPerPage,
        },
      ],
    }),
  });

  const rawText = await res.text();
  if (!res.ok) {
    return { status: res.status, hits: [], nbHits: 0, rawText };
  }

  const json = JSON.parse(rawText);
  const firstResult = json?.results?.[0];
  const hits = firstResult?.hits;
  return {
    status: res.status,
    hits: Array.isArray(hits) ? hits : [],
    nbHits: firstResult?.nbHits ?? 0,
    rawText,
  };
}

/**
 * Recherche un produit Vanden Borre par code-barres EAN-13 ou ID produit.
 * Échoue silencieusement (return null) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function lookupVandenBorreByBarcode(
  barcode,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanCode = String(barcode || '').trim();
  if (!cleanCode) return null;

  const lang = getVandenBorreLang(language);
  const cacheKey = `ean:${lang}:${cleanCode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { hits } = await queryVandenBorreAlgolia(cleanCode, lang, {
      hitsPerPage: 5,
      signal: controller.signal,
    });
    const exactMatch =
      hits.find((h) => String(h?.ean ?? '').trim() === cleanCode) ||
      hits.find((h) => String(h?.id || h?.objectID || '').trim() === cleanCode) ||
      hits[0];

    const normalized = normalizeVandenBorreProduct(exactMatch, cleanCode);
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: normalized });
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche texte de produits sur Vanden Borre (pour les listes Vanden Borre).
 * Échoue silencieusement (return []) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function searchVandenBorre(
  query,
  language = 'fr',
  { limit = 8, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const lang = getVandenBorreLang(language);
  const cacheKey = `q:${lang}:${cleanQuery.toLowerCase()}:${limit}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { hits } = await queryVandenBorreAlgolia(cleanQuery, lang, {
      hitsPerPage: limit,
      signal: controller.signal,
    });
    const results = hits
      .slice(0, limit)
      .map((h) => normalizeVandenBorreProduct(h, null))
      .filter(Boolean);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: results });
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Helper de diagnostic pour le Debug Hub.
 */
export async function fetchVandenBorreRawDebug(
  query,
  language = 'fr',
  { timeoutMs = 10000 } = {}
) {
  const cleanQuery = String(query || '').trim();
  const lang = getVandenBorreLang(language);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { status, hits, nbHits, rawText } = await queryVandenBorreAlgolia(
      cleanQuery,
      lang,
      { hitsPerPage: 5, signal: controller.signal }
    );
    const items = hits
      .map((h) => normalizeVandenBorreProduct(h, null))
      .filter(Boolean);
    return { status, nbHits, items, rawText };
  } finally {
    clearTimeout(timer);
  }
}
