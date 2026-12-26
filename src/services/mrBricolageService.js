// Service Mr.Bricolage Belgique ("mrb")
// Endpoint PrestaShop ambjolisearch (FR uniquement : id_lang=1)
// Isolé strictement aux listes Mr.Bricolage (storeId === 'mrbricolage').

const MRB_ORIGIN = 'https://www.mr-bricolage.be';
const MRB_SEARCH_ENDPOINT = `${MRB_ORIGIN}/module/ambjolisearch/jolisearch`;

const DEFAULT_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export const MRB_STORE_IDS = ['mrbricolage', 'mr_bricolage', 'mr-bricolage', 'mrb'];

export function isMrBricolageStoreId(storeId = null) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();
  return MRB_STORE_IDS.includes(clean);
}

const memoryCache = new Map();

function decodeHtml(raw = '') {
  return String(raw || '')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
    .replace(/\\\//g, '/')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCharCode(Number.parseInt(dec, 10))
    )
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePriceEur(raw = '') {
  const cleaned = decodeHtml(raw)
    .replace(/[€\s\u00a0]/g, '')
    .replace(',', '.');
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
}

function extractMetaFromUrl(url = '') {
  const cleanUrl = String(url || '');
  const catMatch = cleanUrl.match(/mr-bricolage\.be\/([^/]+)\/(\d+)-/i);
  const eanMatch = cleanUrl.match(/-(\d{13})\.html(?:[?#]|$)/i);
  const slugBrandMatch = cleanUrl.match(
    /-(\d{13})\.html/i
  );

  return {
    categorySlug: catMatch ? decodeURIComponent(catMatch[1]) : null,
    externalId: catMatch ? String(catMatch[2]) : null,
    barcode: eanMatch ? String(eanMatch[1]) : null,
    hasEanSlug: Boolean(slugBrandMatch),
  };
}

function inferBrandFromName(name = '', facetBrands = []) {
  if (Array.isArray(facetBrands) && facetBrands.length === 1) {
    return facetBrands[0].name || null;
  }
  if (!name || !Array.isArray(facetBrands) || !facetBrands.length) {
    return null;
  }
  const upperName = name.toUpperCase();
  const matched = facetBrands.find((b) => {
    const bName = String(b?.name || '').trim().toUpperCase();
    return bName.length >= 2 && upperName.includes(bName);
  });
  return matched ? matched.name : null;
}

/**
 * Parse la réponse JSON/HTML de ambjolisearch.
 */
export function parseMrBricolageResponse(payload, locale = 'fr') {
  const html =
    typeof payload === 'string'
      ? payload
      : String(payload?.rendered_products || '');

  if (!html) {
    return { totalCount: 0, brands: [], items: [] };
  }

  const totalMatch = html.match(
    /Produits\s*<span[^>]*class=["'][^"']*items-count[^"']*["'][^>]*>\s*(\d+)/i
  );
  const totalCount = totalMatch ? Number.parseInt(totalMatch[1], 10) : 0;

  const brands = [];
  const brandRegex =
    /<li[^>]*>[\s\S]*?<a[^>]*href=["']([^"']+)["'][^>]*data-manufacturer-id=["']?(\d+)["']?[^>]*>([\s\S]*?)<\/a>[\s\S]*?<span[^>]*class=["'][^"']*items-count[^"']*["'][^>]*>\s*\((\d+)\)/gi;
  let bMatch;
  while ((bMatch = brandRegex.exec(html)) !== null) {
    brands.push({
      id: String(bMatch[2]),
      name: decodeHtml(bMatch[3]),
      url: decodeHtml(bMatch[1]),
      count: Number.parseInt(bMatch[4], 10),
    });
  }

  const items = [];
  const productBlocks =
    html.match(/<li class=["'][^"']*\bproduct\b[^"']*["'][\s\S]*?<\/li>/gi) ||
    [];

  for (const block of productBlocks) {
    const hrefMatch = block.match(/<a[^>]*href=["']([^"']+)["']/i);
    const imgMatch = block.match(/<img[^>]*src=["']([^"']+)["']/i);
    const nameMatch = block.match(
      /<span[^>]*class=["'][^"']*product-name[^"']*["'][^>]*>([\s\S]*?)<\/span>/i
    );
    const priceMatch = block.match(
      /<span[^>]*class=["'][^"']*product-price[^"']*["'][^>]*>([\s\S]*?)<\/span>/i
    );

    const productUrl = hrefMatch ? decodeHtml(hrefMatch[1]) : null;
    const name = nameMatch ? decodeHtml(nameMatch[1]) : '';
    const priceRaw = priceMatch ? decodeHtml(priceMatch[1]) : null;
    const price = parsePriceEur(priceRaw);
    const image = imgMatch ? decodeHtml(imgMatch[1]) : null;
    const { categorySlug, externalId, barcode } = extractMetaFromUrl(
      productUrl || ''
    );

    if (!name && !productUrl && price === null) continue;

    const brand = inferBrandFromName(name, brands);

    const categoryHint = categorySlug
      ? `store-cat:${String(categorySlug).replace(/-/g, ' ').trim()}`
      : null;

    items.push({
      source: 'mrb',
      locale: 'fr',
      barcode,
      externalId,
      name: name || null,
      productName: name || null,
      brand,
      image,
      price,
      priceFormatted: priceRaw || null,
      unitPrice: null,
      packaging: null,
      nutriscore: null,
      categoriesTags: categoryHint ? [categoryHint] : [],
      productUrl,
      fetchedAt: Date.now(),
      debug: `mrb OK (ID ${externalId || 'no-id'}${priceRaw ? ` · ${priceRaw}` : ''})`,
    });
  }

  return {
    totalCount: totalCount || items.length,
    brands,
    items,
  };
}

/**
 * Recherche texte ou EAN sur Mr. Bricolage Belgique.
 */
export async function searchMrBricolage(
  query,
  { idLang = 1, maxRows = 10, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return { totalCount: 0, brands: [], items: [] };

  const cacheKey = `search:${idLang}:${maxRows}:${cleanQuery.toLowerCase()}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const params = new URLSearchParams({
      s: cleanQuery,
      ajax: 'true',
      id_lang: String(idLang),
      maxRows: String(maxRows),
    });

    const res = await fetch(`${MRB_SEARCH_ENDPOINT}?${params.toString()}`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest',
        Referer: `${MRB_ORIGIN}/`,
      },
    });

    if (!res.ok) return { totalCount: 0, brands: [], items: [] };

    const data = await res.json();
    const locale = idLang === 2 ? 'nl' : 'fr';
    const parsed = parseMrBricolageResponse(data, locale);

    memoryCache.set(cacheKey, { savedAt: Date.now(), value: parsed });
    return parsed;
  } catch {
    return { totalCount: 0, brands: [], items: [] };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lookup code-barres EAN-13 sur Mr.Bricolage Belgique (catalogue FR uniquement : id_lang=1).
 */
export async function lookupMrBricolageByBarcode(
  barcode,
  _language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanBarcode = String(barcode || '').replace(/\D+/g, '').trim();
  if (cleanBarcode.length < 8) return null;

  const cacheKey = `ean:fr:${cleanBarcode}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const result = await searchMrBricolage(cleanBarcode, {
    idLang: 1,
    maxRows: 10,
    timeoutMs,
  });

  const match =
    result.items.find((item) => item.barcode === cleanBarcode) ||
    (result.items.length === 1 ? result.items[0] : null);

  if (!match) {
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: null });
    return null;
  }

  const singleBrand =
    result.brands.length === 1 ? result.brands[0].name : match.brand;

  const candidate = {
    ...match,
    locale: 'fr',
    barcode: match.barcode || cleanBarcode,
    brand: singleBrand || null,
    name: match.name || cleanBarcode,
    debug: `mrb OK (ID ${match.externalId || 'no-id'}${
      match.priceFormatted ? ` · ${match.priceFormatted}` : ''
    })`,
  };

  memoryCache.set(cacheKey, { savedAt: Date.now(), value: candidate });
  return candidate;
}

/**
 * Helper de diagnostic pour le Debug Hub.
 */
export async function fetchMrBricolageRawDebug(
  query,
  { timeoutMs = 10000 } = {}
) {
  const cleanQuery = String(query || '').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const params = new URLSearchParams({
      s: cleanQuery,
      ajax: 'true',
      id_lang: '1',
      maxRows: '10',
    });
    const res = await fetch(`${MRB_SEARCH_ENDPOINT}?${params.toString()}`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest',
        Referer: `${MRB_ORIGIN}/`,
      },
    });
    const rawText = await res.text();
    let parsed = { totalCount: 0, brands: [], items: [] };
    if (res.ok) {
      try {
        parsed = parseMrBricolageResponse(JSON.parse(rawText), 'fr');
      } catch {
        parsed = { totalCount: 0, brands: [], items: [] };
      }
    }
    return {
      status: res.status,
      totalCount: parsed.totalCount,
      brands: parsed.brands,
      items: parsed.items,
      rawText,
    };
  } finally {
    clearTimeout(timer);
  }
}

export default {
  MRB_STORE_IDS,
  isMrBricolageStoreId,
  parseMrBricolageResponse,
  searchMrBricolage,
  lookupMrBricolageByBarcode,
  fetchMrBricolageRawDebug,
};