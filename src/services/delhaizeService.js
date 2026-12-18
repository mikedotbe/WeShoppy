// Service API Delhaize.be (GraphQL Persisted Query - HeaderSearchAutocomplete)
// Code source court : "del"
// Note : renvoie nom, marque, format, image et segments de rayon, mais pas le prix.

const DELHAIZE_ORIGIN = 'https://www.delhaize.be';
const PERSISTED_QUERY_HASH =
  'eb8d430a526d1898426717153396ead8a1b9603ce79f36015bcc454c4ea999fd';
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const memoryCache = new Map();

function getDelhaizeLang(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl') ? 'nl' : 'fr';
}

function normalizeDelhaizeProduct(rawProduct, barcode = null) {
  if (!rawProduct || !rawProduct.productName) return null;

  const brand = String(rawProduct.manufacturerName || '').trim() || null;
  const cleanProductName = String(rawProduct.productName || '')
    .replace(/\s*\|\s*/g, ' - ')
    .trim();

  const fullName =
    brand && !cleanProductName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} - ${cleanProductName}`
      : cleanProductName;

  const image = rawProduct.thumbnailUrl
    ? rawProduct.thumbnailUrl.startsWith('http')
      ? rawProduct.thumbnailUrl
      : `${DELHAIZE_ORIGIN}${rawProduct.thumbnailUrl}`
    : null;

  const categoriesTags = String(rawProduct.url || '')
    .split('/p/')[0]
    .replace(/^\/shop\//, '')
    .split('/')
    .map((s) => s.replace(/-/g, ' ').trim())
    .filter(Boolean);

  const productUrl = rawProduct.url
    ? rawProduct.url.startsWith('http')
      ? rawProduct.url
      : `${DELHAIZE_ORIGIN}${rawProduct.url}`
    : null;

  return {
    source: 'del',
    barcode: barcode || null,
    externalId: String(rawProduct.code || ''),
    name: fullName,
    productName: cleanProductName,
    brand,
    image,
    price: null,
    priceFormatted: null,
    unitPrice: null,
    packaging: rawProduct.supplementaryPriceLabel2 || null,
    nutriscore: null,
    categoriesTags,
    productUrl,
    fetchedAt: Date.now(),
    debug: `del OK (${rawProduct.code || 'no-code'})`,
  };
}

async function fetchAutocompleteProducts(term, lang, signal) {
  const variables = encodeURIComponent(
    JSON.stringify({
      skipManufacturerName: false,
      fields: 'FULL',
      term,
      channel: 'Web',
      lang,
      uniqueId: `weshoppy_${Date.now()}`,
    })
  );

  const extensions = encodeURIComponent(
    JSON.stringify({
      persistedQuery: {
        version: 1,
        sha256Hash: PERSISTED_QUERY_HASH,
      },
    })
  );

  const url = `${DELHAIZE_ORIGIN}/api/v1/?operationName=HeaderSearchAutocomplete&variables=${variables}&extensions=${extensions}`;

  const res = await fetch(url, {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/graphql-response+json, application/json, */*',
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      Referer: `${DELHAIZE_ORIGIN}/`,
      Origin: DELHAIZE_ORIGIN,
      'x-apollo-operation-name': 'HeaderSearchAutocomplete',
      'apollo-require-preflight': 'true',
    },
  });

  if (!res.ok) return [];
  const rawText = await res.text();
  const json = JSON.parse(rawText);
  const products = json?.data?.searchAutocomplete?.products;
  return Array.isArray(products) ? products : [];
}

/**
 * Recherche un produit Delhaize.be par code-barres EAN.
 */
export async function lookupDelhaizeByBarcode(
  barcode,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanBarcode = String(barcode || '').trim();
  if (!cleanBarcode) return null;

  const lang = getDelhaizeLang(language);
  const cacheKey = `ean:${lang}:${cleanBarcode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const products = await fetchAutocompleteProducts(
      cleanBarcode,
      lang,
      controller.signal
    );
    const normalized = normalizeDelhaizeProduct(products[0], cleanBarcode);
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: normalized });
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche texte de produits sur Delhaize.be (pour la loupe d'ajout).
 */
export async function searchDelhaize(
  query,
  language = 'fr',
  { limit = 6, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const lang = getDelhaizeLang(language);
  const cacheKey = `q:${lang}:${cleanQuery.toLowerCase()}:${limit}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const products = await fetchAutocompleteProducts(
      cleanQuery,
      lang,
      controller.signal
    );
    const results = products
      .slice(0, limit)
      .map((p) => normalizeDelhaizeProduct(p, null))
      .filter(Boolean);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: results });
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}