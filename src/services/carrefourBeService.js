// Service API Carrefour.be (Salesforce Commerce Cloud)
// Code source court : "cbe"
// Pipeline : 1) SearchServices-GetSuggestions (terme/EAN -> PIDs) puis 2) Product-ShowQuickView (PID -> JSON complet)

const CARREFOUR_BE_ORIGIN = 'https://www.carrefour.be';
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const memoryCache = new Map();

function getSfccLocale(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl')
    ? 'default'
    : 'fr_BE';
}

function getCommonHeaders() {
  return {
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    Referer: `${CARREFOUR_BE_ORIGIN}/`,
    'X-Requested-With': 'XMLHttpRequest',
  };
}

function parsePriceNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw == null || raw === '') return null;
  const num = Number.parseFloat(String(raw).replace(/\s+/g, '').replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

function normalizeQuickViewProduct(json, pid, barcode = null) {
  const product = json?.product;
  if (!product || !product.productName) return null;

  const brand =
    String(product.brandLocalized || product.brand || '').trim() || null;
  const productName = String(product.productName || '').trim();
  const fullName =
    brand && !productName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} - ${productName}`
      : productName;

  const image =
    product.images?.['420']?.[0]?.absURL ||
    product.images?.['1200']?.[0]?.absURL ||
    product.images?.['160']?.[0]?.absURL ||
    product.images?.['80']?.[0]?.absURL ||
    null;

  const price = parsePriceNumber(
    product.price?.sales?.value ?? product.price?.sales?.decimalPrice
  );
  const priceFormatted = product.price?.sales?.formatted || null;
  const unitPrice = product.unitPrice || null;
  const packaging = product.packageInformation || null;
  const nutriscore = product.nutriscore?.value || null;

  const categoriesTags = [
    product.level1Category?.name,
    product.level0Category?.name,
  ].filter(Boolean);

  const productUrl = json?.productUrl
    ? `${CARREFOUR_BE_ORIGIN}${json.productUrl}`
    : null;

  return {
    source: 'cbe',
    barcode: barcode || null,
    externalId: String(product.id || pid),
    name: fullName,
    productName,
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
    debug: `cbe OK (PID ${pid}, ${priceFormatted || 'sans prix'})`,
  };
}

async function fetchQuickViewByPid(pid, sfccLocale, signal, barcode = null) {
  const qvUrl = `${CARREFOUR_BE_ORIGIN}/on/demandware.store/Sites-carrefour-be-Site/${sfccLocale}/Product-ShowQuickView?pid=${encodeURIComponent(
    pid
  )}`;

  const qvRes = await fetch(qvUrl, {
    method: 'GET',
    signal,
    headers: {
      ...getCommonHeaders(),
      Accept: 'application/json, */*',
    },
  });

  if (!qvRes.ok) return null;
  const rawText = await qvRes.text();
  const json = JSON.parse(rawText);
  return normalizeQuickViewProduct(json, pid, barcode);
}

async function fetchSuggestionPids(query, sfccLocale, signal, maxPids = 5) {
  const suggestUrl = `${CARREFOUR_BE_ORIGIN}/on/demandware.store/Sites-carrefour-be-Site/${sfccLocale}/SearchServices-GetSuggestions?q=${encodeURIComponent(
    query
  )}`;

  const suggestRes = await fetch(suggestUrl, {
    method: 'GET',
    signal,
    headers: {
      ...getCommonHeaders(),
      Accept: 'text/html, */*',
    },
  });

  if (!suggestRes.ok) return [];
  const suggestHtml = await suggestRes.text();

  const pids = [];
  const regex = /href="[^"]+\/(\d+)\.html"/gi;
  let match;
  while ((match = regex.exec(suggestHtml)) !== null && pids.length < maxPids) {
    const pid = match[1];
    if (pid && !pids.includes(pid)) {
      pids.push(pid);
    }
  }
  return pids;
}

/**
 * Recherche un produit Carrefour.be par code-barres EAN.
 */
export async function lookupCarrefourBeByBarcode(
  barcode,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanBarcode = String(barcode || '').trim();
  if (!cleanBarcode) return null;

  const sfccLocale = getSfccLocale(language);
  const cacheKey = `ean:${sfccLocale}:${cleanBarcode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const pids = await fetchSuggestionPids(
      cleanBarcode,
      sfccLocale,
      controller.signal,
      1
    );
    if (!pids.length) {
      memoryCache.set(cacheKey, { savedAt: Date.now(), value: null });
      return null;
    }

    const normalized = await fetchQuickViewByPid(
      pids[0],
      sfccLocale,
      controller.signal,
      cleanBarcode
    );
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: normalized });
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche texte de produits sur Carrefour.be (pour la loupe d'ajout).
 */
export async function searchCarrefourBe(
  query,
  language = 'fr',
  { limit = 5, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const sfccLocale = getSfccLocale(language);
  const cacheKey = `q:${sfccLocale}:${cleanQuery.toLowerCase()}:${limit}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const pids = await fetchSuggestionPids(
      cleanQuery,
      sfccLocale,
      controller.signal,
      limit
    );
    if (!pids.length) {
      memoryCache.set(cacheKey, { savedAt: Date.now(), value: [] });
      return [];
    }

    const settled = await Promise.allSettled(
      pids.map((pid) => fetchQuickViewByPid(pid, sfccLocale, controller.signal, null))
    );

    const results = settled
      .filter((r) => r.status === 'fulfilled' && r.value?.name)
      .map((r) => r.value);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: results });
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}