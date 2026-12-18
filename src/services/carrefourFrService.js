// Service API Carrefour.fr (FR uniquement)
// Code source court : "cfr"
// Non lancé en parallèle du groupe BE (cag / cbe / del) : utilisé uniquement pour les listes France.

const CARREFOUR_FR_ORIGIN = 'https://www.carrefour.fr';
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const memoryCache = new Map();

function parsePriceNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw == null || raw === '') return null;
  const num = Number.parseFloat(String(raw).replace(/\s+/g, '').replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

function normalizeCarrefourFrProduct(item, fallbackBarcode = null) {
  const attrs = item?.attributes;
  if (!attrs || !(attrs.title || attrs.shortTitle)) return null;

  const brand = String(attrs.brand || '').trim() || null;
  const rawTitle = String(attrs.title || attrs.shortTitle || '').trim();
  const fullName =
    brand && !rawTitle.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} - ${rawTitle}`
      : rawTitle;

  const rawImagePattern =
    attrs.images?.paths?.[0] ||
    attrs.images?.withFormats?.[0]?.pattern ||
    null;
  const preferredFormat = attrs.images?.formats?.largest || '540x540';
  const image = rawImagePattern
    ? rawImagePattern.replace('p_FORMAT', `p_${preferredFormat}`)
    : null;

  const categoriesTags = Array.isArray(attrs.categories)
    ? attrs.categories.map((c) => c?.label).filter(Boolean)
    : [attrs.topCategoryName].filter(Boolean);

  const eanKey = attrs.ean || fallbackBarcode || null;
  const offersForEan = (eanKey && attrs.offers?.[eanKey]) || null;
  const offerObj =
    (attrs.offerServiceId && offersForEan?.[attrs.offerServiceId]) ||
    (offersForEan ? Object.values(offersForEan)[0] : null);
  const priceObj = offerObj?.attributes?.price || null;

  const price = parsePriceNumber(priceObj?.price);
  const priceFormatted =
    price !== null ? `${price.toFixed(2).replace('.', ',')} €` : null;
  const unitPrice = priceObj?.perUnitLabel || null;

  const packaging =
    [attrs.packaging, attrs.format].filter(Boolean).join(' · ') || null;
  const nutriscore = attrs.nutriscore?.value || null;
  const productUrl = item?.links?.self
    ? `${CARREFOUR_FR_ORIGIN}${item.links.self}`
    : null;

  return {
    source: 'cfr',
    barcode: eanKey,
    externalId: String(attrs.cdbase || item.id || eanKey || ''),
    name: fullName,
    productName: rawTitle,
    brand,
    image,
    price,
    priceFormatted,
    unitPrice,
    packaging,
    nutriscore,
    categoriesTags,
    productUrl,
    fetchedAt: Date.now(),
    debug: `cfr OK (${priceFormatted || 'sans prix'})`,
  };
}

async function fetchCarrefourFrAutocomplete(query, maxResults, signal) {
  const url = `${CARREFOUR_FR_ORIGIN}/autocomplete?q=${encodeURIComponent(
    query
  )}&maxResults=${maxResults}&productCard=true`;

  const res = await fetch(url, {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/json, text/plain, */*',
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      Referer: `${CARREFOUR_FR_ORIGIN}/`,
      'X-Requested-With': 'XMLHttpRequest',
    },
  });

  if (!res.ok) return [];
  const rawText = await res.text();
  const json = JSON.parse(rawText);
  const products = json?.data?.products;
  return Array.isArray(products) ? products : [];
}

/**
 * Recherche un produit Carrefour.fr par code-barres EAN (FR uniquement).
 */
export async function lookupCarrefourFrByBarcode(
  barcode,
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanBarcode = String(barcode || '').trim();
  if (!cleanBarcode) return null;

  const cacheKey = `ean:${cleanBarcode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const products = await fetchCarrefourFrAutocomplete(
      cleanBarcode,
      4,
      controller.signal
    );
    const normalized = normalizeCarrefourFrProduct(products[0], cleanBarcode);
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: normalized });
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche texte de produits sur Carrefour.fr (FR uniquement, pour la loupe d'ajout).
 */
export async function searchCarrefourFr(
  query,
  { limit = 8, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const cacheKey = `q:${cleanQuery.toLowerCase()}:${limit}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const products = await fetchCarrefourFrAutocomplete(
      cleanQuery,
      limit,
      controller.signal
    );
    const results = products
      .slice(0, limit)
      .map((item) => normalizeCarrefourFrProduct(item, null))
      .filter(Boolean);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: results });
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}