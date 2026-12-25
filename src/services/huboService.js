// Service API Hubo.be (Algolia + clé dynamique via api.hubo.be)
// Code source court : "hub"
// Isolé strictement aux listes Hubo (storeId === 'hubo').

const HUBO_ORIGIN = 'https://www.hubo.be';
const HUBO_PARAMS_URL = 'https://api.hubo.be/web/Hubo_Base_Store/search/parameters';
const DEFAULT_APP_ID = 'IAT3OBS59Q';
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const KEY_FALLBACK_TTL_MS = 45 * 60 * 1000; // 45 minutes (validUntil = ~1h)

const memoryCache = new Map();
const algoliaKeyCache = new Map();

export function isHuboStoreId(storeId = null) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();
  return (
    clean === 'hubo' ||
    clean === 'hubo_be' ||
    clean === 'hubo-be' ||
    clean === 'hubo.be' ||
    clean === 'hub'
  );
}

function getHuboLang(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl') ? 'nl' : 'fr';
}

function getHuboLocaleHeader(lang) {
  return lang === 'nl' ? 'nl_BE' : 'fr_BE';
}

function getHuboIndexName(lang) {
  return lang === 'nl'
    ? 'prod_hubo_products_nl_BE'
    : 'prod_hubo_products_fr_BE';
}

function parseValidUntilFromKey(apiKey) {
  try {
    if (!apiKey || typeof atob !== 'function') return null;
    const decoded = atob(apiKey);
    const match = decoded.match(/validUntil=(\d+)/);
    if (!match) return null;
    const tsSec = Number(match[1]);
    if (!Number.isFinite(tsSec) || tsSec <= 0) return null;
    // Marge de sécurité de 5 minutes avant expiration
    return tsSec * 1000 - 5 * 60 * 1000;
  } catch {
    return null;
  }
}

async function fetchAlgoliaCredentials(lang, signal, { forceRefresh = false } = {}) {
  const cached = algoliaKeyCache.get(lang);
  if (!forceRefresh && cached && Date.now() < cached.expiresAt) {
    return cached;
  }

  const localeHeader = getHuboLocaleHeader(lang);
  const userToken = `anonymous-weshoppy-${Date.now()}`;

  const res = await fetch(HUBO_PARAMS_URL, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      LANGUAGE: localeHeader,
      Origin: HUBO_ORIGIN,
      Referer: `${HUBO_ORIGIN}/${lang}/`,
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    },
    body: JSON.stringify({ userToken }),
  });

  if (!res.ok) {
    throw new Error(`Hubo params HTTP ${res.status}`);
  }

  const json = await res.json();
  const appId = String(json?.appId || DEFAULT_APP_ID).trim();
  const searchApiKey = String(json?.searchApiKey || '').trim();
  if (!searchApiKey) {
    throw new Error('Hubo searchApiKey absente');
  }

  const parsedExpiry = parseValidUntilFromKey(searchApiKey);
  const expiresAt =
    parsedExpiry && parsedExpiry > Date.now() + 60 * 1000
      ? parsedExpiry
      : Date.now() + KEY_FALLBACK_TTL_MS;

  const entry = { appId, searchApiKey, userToken, expiresAt };
  algoliaKeyCache.set(lang, entry);
  return entry;
}

function pickHuboImage(hit) {
  const medias = hit?.mainImages?.[0]?.medias;
  if (!Array.isArray(medias) || medias.length === 0) return null;

  const isWebImage = (url) => {
    const u = String(url || '').toLowerCase();
    if (!u || u.endsWith('.tif') || u.endsWith('.tiff')) return false;
    return true;
  };

  const preferredFormats = ['440x330', '302x226', '800x600', '146x109', '110x82'];
  for (const fmt of preferredFormats) {
    const found = medias.find(
      (m) => String(m?.format || '') === fmt && isWebImage(m?.url)
    );
    if (found?.url) {
      return found.url.startsWith('http')
        ? found.url
        : `${HUBO_ORIGIN}${found.url}`;
    }
  }

  const fallback = medias.find((m) => isWebImage(m?.url));
  if (!fallback?.url) return null;
  return fallback.url.startsWith('http')
    ? fallback.url
    : `${HUBO_ORIGIN}${fallback.url}`;
}

function normalizeHuboProduct(hit, fallbackBarcode = null) {
  if (!hit) return null;

  const cleanTitle = String(hit.productTitle || hit.name || '').trim();
  if (!cleanTitle) return null;

  const brand = String(hit.brand || '').trim() || null;
  const fullName =
    brand && !cleanTitle.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} - ${cleanTitle}`
      : cleanTitle;

  const eanStr = String(hit.ean || fallbackBarcode || '').trim() || null;
  const externalId = String(hit.sku || hit.objectID || '').trim();

  const rawPrice =
    hit.price?.displayPrice !== false &&
    typeof hit.price?.currentPrice === 'number' &&
    Number.isFinite(hit.price.currentPrice)
      ? Math.round(hit.price.currentPrice * 100) / 100
      : null;

  const priceFormatted =
    rawPrice !== null ? `${rawPrice.toFixed(2).replace('.', ',')} €` : null;

  const urlCategorySegments = String(hit.categoryUrl || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\/(?:fr|nl)\/a\//i, '')
    .split('/')
    .map((seg) => seg.replace(/-/g, ' ').trim())
    .filter(Boolean);

  const categoriesTags = Array.from(
    new Set(
      [hit.categoryName, ...urlCategorySegments]
        .filter(Boolean)
        .map((label) => `store-cat:${String(label).trim()}`)
    )
  );

  const productUrl = hit.url
    ? String(hit.url).startsWith('http')
      ? String(hit.url)
      : `${HUBO_ORIGIN}${hit.url}`
    : null;

  return {
    source: 'hub',
    barcode: eanStr,
    externalId,
    name: fullName,
    productName: cleanTitle,
    brand,
    image: pickHuboImage(hit),
    price: rawPrice,
    priceFormatted,
    unitPrice: null,
    packaging: null,
    nutriscore: null,
    categoriesTags,
    productUrl,
    fetchedAt: Date.now(),
    debug: `hub OK (${externalId || 'no-sku'}${priceFormatted ? ` · ${priceFormatted}` : ''})`,
  };
}

async function queryHuboAlgolia(term, lang, { hitsPerPage = 8, signal } = {}) {
  const indexName = getHuboIndexName(lang);

  const runWithCreds = async (creds) => {
    const algoliaUrl = `https://${creds.appId.toLowerCase()}-dsn.algolia.net/1/indexes/*/queries`;
    const res = await fetch(algoliaUrl, {
      method: 'POST',
      signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Algolia-Application-Id': creds.appId,
        'X-Algolia-API-Key': creds.searchApiKey,
        'X-Algolia-Usertoken': creds.userToken,
        Origin: HUBO_ORIGIN,
        Referer: `${HUBO_ORIGIN}/${lang}/`,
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
    return res;
  };

  let creds = await fetchAlgoliaCredentials(lang, signal);
  let res = await runWithCreds(creds);

  // Si la clé vient d'expirer (401/403), rafraîchit une seule fois
  if (res.status === 401 || res.status === 403) {
    algoliaKeyCache.delete(lang);
    creds = await fetchAlgoliaCredentials(lang, signal, { forceRefresh: true });
    res = await runWithCreds(creds);
  }

  const rawText = await res.text();
  if (!res.ok) {
    return { status: res.status, hits: [], rawText };
  }

  const json = JSON.parse(rawText);
  const hits = json?.results?.[0]?.hits;
  return {
    status: res.status,
    hits: Array.isArray(hits) ? hits : [],
    nbHits: json?.results?.[0]?.nbHits ?? 0,
    rawText,
  };
}

/**
 * Recherche un produit Hubo.be par code-barres EAN-13 ou SKU.
 * Échoue silencieusement (return null) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function lookupHuboByBarcode(
  barcode,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanCode = String(barcode || '').trim();
  if (!cleanCode) return null;

  const lang = getHuboLang(language);
  const cacheKey = `ean:${lang}:${cleanCode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { hits } = await queryHuboAlgolia(cleanCode, lang, {
      hitsPerPage: 5,
      signal: controller.signal,
    });
    const exactMatch =
      hits.find((h) => String(h?.ean || '').trim() === cleanCode) ||
      hits.find((h) => String(h?.sku || h?.objectID || '').trim() === cleanCode) ||
      hits[0];

    const normalized = normalizeHuboProduct(exactMatch, cleanCode);
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: normalized });
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche texte de produits sur Hubo.be (pour les listes Hubo).
 * Échoue silencieusement (return []) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function searchHubo(
  query,
  language = 'fr',
  { limit = 8, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const lang = getHuboLang(language);
  const cacheKey = `q:${lang}:${cleanQuery.toLowerCase()}:${limit}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { hits } = await queryHuboAlgolia(cleanQuery, lang, {
      hitsPerPage: limit,
      signal: controller.signal,
    });
    const results = hits
      .slice(0, limit)
      .map((h) => normalizeHuboProduct(h, null))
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
 * Helper de diagnostic pour le Debug Hub (expose statut HTTP + nbHits + premier produit normalisé).
 */
export async function fetchHuboRawDebug(
  query,
  language = 'fr',
  { timeoutMs = 10000 } = {}
) {
  const cleanQuery = String(query || '').trim();
  const lang = getHuboLang(language);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { status, hits, nbHits, rawText } = await queryHuboAlgolia(
      cleanQuery,
      lang,
      { hitsPerPage: 5, signal: controller.signal }
    );
    const items = hits.map((h) => normalizeHuboProduct(h, null)).filter(Boolean);
    return { status, nbHits, items, rawText };
  } finally {
    clearTimeout(timer);
  }
}
