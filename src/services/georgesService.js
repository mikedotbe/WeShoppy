// Service Fernand Georges (georges.be) - autocomplétion AJAX Magento/Hyvä
// Code source court : "geo" (ou "georges" selon ta convention)
// Note : les prix sont masqués côté serveur sans session B2B (hideprice).

const GEORGES_ORIGIN = 'https://www.georges.be';
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000;

const memoryCache = new Map();

function getLocalePrefix(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl')
    ? 'nl-be'
    : 'fr-be';
}

function extractSkuFromUrl(url = '') {
  const match = String(url || '').match(/\/(?:fr-be|nl-be)\/([^/?#]+)\/?$/i);
  return match ? match[1] : null;
}

function getHeaders(localePrefix) {
  return {
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    Accept: 'application/json, text/javascript, */*; q=0.01',
    'Accept-Language':
      localePrefix === 'nl-be'
        ? 'nl-BE,nl;q=0.9,fr-BE;q=0.8'
        : 'fr-BE,fr;q=0.9,nl-BE;q=0.8',
    Referer: `${GEORGES_ORIGIN}/${localePrefix}/`,
    'X-Requested-With': 'XMLHttpRequest',
  };
}

function normalizeProduct(raw, localePrefix) {
  if (!raw || raw.type !== 'product' || !raw.title) return null;

  const productUrl = raw.url || null;
  const sku = extractSkuFromUrl(productUrl);
  const priceHtml = String(raw.price || '');
  const requiresLoginForPrice = priceHtml.includes('hideprice');

  return {
    source: 'geo',
    locale: localePrefix,
    barcode: null,
    externalId: sku ? String(sku) : null,
    name: String(raw.title).trim(),
    productName: String(raw.title).trim(),
    brand: null,
    image: raw.image || null,
    price: null,
    priceFormatted: null,
    unitPrice: null,
    packaging: null,
    nutriscore: null,
    categoriesTags: [],
    productUrl,
    requiresLoginForPrice,
    fetchedAt: Date.now(),
    debug: `geo OK (${sku || 'no-sku'}${requiresLoginForPrice ? ', hideprice' : ''})`,
  };
}

async function fetchSuggest(query, language = 'fr', timeoutMs = DEFAULT_TIMEOUT_MS) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return [];

  const localePrefix = getLocalePrefix(language);
  const cacheKey = `${localePrefix}:${cleanQuery.toLowerCase()}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const cacheBuster = Date.now();
    const url = `${GEORGES_ORIGIN}/${localePrefix}/search/ajax/suggest/?q=${encodeURIComponent(
      cleanQuery
    )}&_=${cacheBuster}`;

    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: getHeaders(localePrefix),
    });

    if (!res.ok) return [];

    const text = await res.text();
    const list = JSON.parse(text);
    if (!Array.isArray(list)) return [];

    const products = list
      .map((item) => normalizeProduct(item, localePrefix))
      .filter(Boolean);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: products });
    return products;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function searchGeorges(
  query,
  language = 'fr',
  { limit = 8, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];
  const items = await fetchSuggest(cleanQuery, language, timeoutMs);
  return items.slice(0, limit);
}

export async function lookupGeorgesBySku(
  sku,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanSku = String(sku || '').trim();
  if (!cleanSku) return null;
  const items = await fetchSuggest(cleanSku, language, timeoutMs);
  return (
    items.find(
      (item) => String(item.externalId || '').toLowerCase() === cleanSku.toLowerCase()
    ) ||
    items[0] ||
    null
  );
}

/**
 * Helper de diagnostic pour le Debug Hub.
 */
export async function fetchGeorgesRawDebug(
  query,
  language = 'fr',
  { timeoutMs = 10000 } = {}
) {
  const cleanQuery = String(query || '').trim();
  const localePrefix = getLocalePrefix(language);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${GEORGES_ORIGIN}/${localePrefix}/search/ajax/suggest/?q=${encodeURIComponent(
      cleanQuery
    )}&_=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: getHeaders(localePrefix),
    });
    const rawText = await res.text();
    let items = [];
    if (res.ok) {
      try {
        const list = JSON.parse(rawText);
        if (Array.isArray(list)) {
          items = list
            .map((item) => normalizeProduct(item, localePrefix))
            .filter(Boolean);
        }
      } catch {
        items = [];
      }
    }
    return { status: res.status, items, rawText };
  } finally {
    clearTimeout(timer);
  }
}