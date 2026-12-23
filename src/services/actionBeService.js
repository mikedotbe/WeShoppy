// Service API Action.be (GraphQL Persisted Query - SearchProductsWithSuggestions)
// Code source court : "act"
// Isolé strictement aux listes de type Action (storeId === 'action').

const ACTION_ORIGIN = 'https://www.action.com';
const OPERATION_NAME = 'SearchProductsWithSuggestions';
const PERSISTED_QUERY_HASH =
  '3acbb3bfc26cd52387028f110b0b59b7f658d11cb790ce12eb766f6b53e94348';
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const memoryCache = new Map();

export function isActionBeStoreId(storeId) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();
  return (
    clean === 'action' ||
    clean === 'action_be' ||
    clean === 'action-be' ||
    clean === 'action.be' ||
    clean === 'act'
  );
}

function getActionBeLocale(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl')
    ? 'nl-BE'
    : 'fr-BE';
}

function cleanFormattedString(str) {
  if (!str) return null;
  const cleaned = String(str).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || null;
}

function normalizeActionBeProduct(rawEntry, barcode = null) {
  const p = rawEntry?.product || rawEntry;
  if (!p || !p.title) return null;

  const brand = String(p.brand || '').trim() || null;
  const cleanTitle = String(p.title || '').trim();
  const fullName =
    brand && !cleanTitle.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} - ${cleanTitle}`
      : cleanTitle;

  const rawImage =
    p.image || (Array.isArray(p.assets) && p.assets.length > 0 ? p.assets[0] : null);
  const image = rawImage
    ? String(rawImage).startsWith('http')
      ? String(rawImage)
      : `${ACTION_ORIGIN}${rawImage}`
    : null;

  const priceAmount =
    typeof p.price?.current?.amount === 'number' &&
    Number.isFinite(p.price.current.amount)
      ? Math.round(p.price.current.amount * 100) / 100
      : null;

  const priceFormatted =
    cleanFormattedString(p.price?.current?.formatted) ||
    (priceAmount !== null
      ? `${priceAmount.toFixed(2).replace('.', ',')} €`
      : null);

  const unitPrice = cleanFormattedString(p.price?.unitInfo?.formatted);
  const packaging = String(p.description || '').trim() || null;
  const externalId = String(p.code || p.id || '').trim();

  const productUrl = p.href
    ? String(p.href).startsWith('http')
      ? String(p.href)
      : `${ACTION_ORIGIN}${p.href}`
    : null;

  return {
    source: 'act',
    barcode: barcode ? String(barcode).trim() : null,
    externalId,
    name: fullName,
    productName: cleanTitle,
    brand,
    image,
    price: priceAmount,
    priceFormatted,
    unitPrice,
    packaging,
    nutriscore: null,
    categoriesTags: [],
    productUrl,
    isAvailable: p.isAvailable !== false,
    fetchedAt: Date.now(),
    debug: `act OK (${externalId || 'no-code'}${priceFormatted ? ` · ${priceFormatted}` : ''})`,
  };
}

async function fetchActionSearchProducts(searchTerm, locale, signal) {
  const variables = encodeURIComponent(
    JSON.stringify({
      input: { searchTerm },
    })
  );

  const extensions = encodeURIComponent(
    JSON.stringify({
      persistedQuery: {
        sha256Hash: PERSISTED_QUERY_HASH,
        version: 1,
      },
      headers: {
        'Accept-Language': locale,
      },
    })
  );

  const url = `${ACTION_ORIGIN}/api/graphql?operationName=${OPERATION_NAME}&variables=${variables}&extensions=${extensions}`;

  const res = await fetch(url, {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/json, */*',
      'Accept-Language': locale,
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      Referer: `${ACTION_ORIGIN}/${locale.toLowerCase()}/`,
      Origin: ACTION_ORIGIN,
      'x-apollo-operation-name': OPERATION_NAME,
      'apollo-require-preflight': 'true',
    },
  });

  if (!res.ok) return [];
  const rawText = await res.text();
  const json = JSON.parse(rawText);
  const searchProducts =
    json?.data?.searchWithSuggestions?.productResults?.searchProducts;
  return Array.isArray(searchProducts) ? searchProducts : [];
}

/**
 * Recherche un produit Action.be par code article Action (7 chiffres) ou code-barres.
 * Échoue silencieusement (return null) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function lookupActionBeByBarcode(
  code,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return null;

  const locale = getActionBeLocale(language);
  const cacheKey = `code:${locale}:${cleanCode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const items = await fetchActionSearchProducts(
      cleanCode,
      locale,
      controller.signal
    );
    const exactMatch =
      items.find(
        (entry) =>
          String(entry?.product?.code || entry?.product?.id || '').trim() ===
          cleanCode
      ) || items[0];

    const normalized = normalizeActionBeProduct(exactMatch, cleanCode);
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: normalized });
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche texte de produits sur Action.be (pour la loupe d'ajout sur liste Action).
 * Échoue silencieusement (return []) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function searchActionBe(
  query,
  language = 'fr',
  { limit = 8, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const locale = getActionBeLocale(language);
  const cacheKey = `q:${locale}:${cleanQuery.toLowerCase()}:${limit}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const items = await fetchActionSearchProducts(
      cleanQuery,
      locale,
      controller.signal
    );
    const results = items
      .slice(0, limit)
      .map((entry) => normalizeActionBeProduct(entry, null))
      .filter(Boolean);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: results });
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
