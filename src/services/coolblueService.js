// Service API Coolblue (Next.js Server Action RSC - fetcher)
// Code source court : "cbl"
// Isolé strictement aux listes Coolblue (storeId === 'coolblue').

const DEFAULT_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const COOLBLUE_IMAGE_BASE = 'https://image.coolblue.be/max';
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

// Hash Next-Action courant de la Server Action "fetcher" (auto-rafraîchi si Coolblue redéploie)
const INITIAL_NEXT_ACTION_HASH = '60e5089e702bd1158be6b8a3c686b76ed95f7597d0';

const PRESETS = {
  'be-fr': { id: 'be-fr', origin: 'https://www.coolblue.be', basePath: '/fr' },
  'be-nl': { id: 'be-nl', origin: 'https://www.coolblue.be', basePath: '/nl' },
  'nl-nl': { id: 'nl-nl', origin: 'https://www.coolblue.nl', basePath: '/nl' },
  'de-de': { id: 'de-de', origin: 'https://www.coolblue.de', basePath: '/de' },
};

const suggestionsCache = new Map();
let activeNextActionHash = INITIAL_NEXT_ACTION_HASH;
let lastHashRefreshAttemptAt = 0;

export function isCoolblueStoreId(storeId = null) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();
  return (
    clean === 'coolblue' ||
    clean === 'coolblue_be' ||
    clean === 'coolblue-be' ||
    clean === 'coolblue.be' ||
    clean === 'cbl'
  );
}

export function getCoolbluePreset(presetId = 'be-fr') {
  return PRESETS[presetId] || PRESETS['be-fr'];
}

function getCoolbluePresetIdForLanguage(language = 'fr') {
  return String(language || '').toLowerCase().startsWith('nl')
    ? 'be-nl'
    : 'be-fr';
}

export function buildCoolblueImageUrl(primaryImageId, size = '300xauto') {
  if (!primaryImageId) return null;
  const cleanId = String(primaryImageId).trim();
  if (!/^\d+$/.test(cleanId)) return null;
  return `${COOLBLUE_IMAGE_BASE}/${size}/products/${cleanId}`;
}

export function parseCoolblueRscSuggestions(
  rawText,
  presetId = 'be-fr',
  fallbackBarcode = null
) {
  if (!rawText || typeof rawText !== 'string') return [];

  const preset = getCoolbluePreset(presetId);
  const line = rawText
    .split(/\r?\n/)
    .find((l) => l.startsWith('1:'));

  if (!line) return [];

  let payload;
  try {
    payload = JSON.parse(line.slice(2));
  } catch {
    return [];
  }

  const suggestions = payload?.product?.suggestions;
  if (!Array.isArray(suggestions)) return [];

  return suggestions
    .map((item) => {
      const productId = String(item?.productId || '').trim();
      const cleanName = String(item?.fullName || '').trim();
      if (!productId || !cleanName) return null;

      const brand = String(item?.brand?.name || '').trim() || null;
      const relOrAbsUrl = item?.urls?.product || null;
      const productUrl = relOrAbsUrl
        ? relOrAbsUrl.startsWith('http')
          ? relOrAbsUrl
          : `${preset.origin}${relOrAbsUrl}`
        : null;

      const price =
        typeof item?.salesPrice?.includingVat === 'number' &&
        Number.isFinite(item.salesPrice.includingVat)
          ? Math.round(item.salesPrice.includingVat * 100) / 100
          : null;

      const priceFormatted =
        price !== null ? `${price.toFixed(2).replace('.', ',')} €` : null;
      const currency = item?.salesPrice?.currency || 'EUR';
      const imageId = item?.primaryImageId ?? null;

      return {
        source: 'cbl',
        sitePresetId: preset.id,
        externalId: productId,
        barcode: fallbackBarcode ? String(fallbackBarcode).trim() : null,
        name: cleanName,
        productName: cleanName,
        brand,
        image: buildCoolblueImageUrl(imageId, '300xauto'),
        detailImage: buildCoolblueImageUrl(imageId, '500xauto'),
        imageId,
        price,
        priceFormatted,
        priceExclVat: item?.salesPrice?.excludingVat ?? null,
        unitPrice: null,
        packaging: null,
        nutriscore: null,
        categoriesTags: [],
        currency,
        isCoolbluesChoice: Boolean(item?.isCoolbluesChoice),
        rating: item?.reviews?.averageRating ?? null,
        reviewsCount: item?.reviews?.count ?? 0,
        productUrl,
        unit: 'p',
        fetchedAt: Date.now(),
        debug: `cbl OK (#${productId}${priceFormatted ? ` · ${priceFormatted}` : ''})`,
      };
    })
    .filter(Boolean);
}

/**
 * Découvre dynamiquement le hash Next-Action de `fetcher` dans les chunks JS Coolblue
 * lorsque Coolblue redéploie son front-end.
 */
async function discoverCoolblueActionHash(preset, signal) {
  // Évite les boucles de rafraîchissement rapprochées (cooldown 2 minutes)
  if (Date.now() - lastHashRefreshAttemptAt < 2 * 60 * 1000) {
    return null;
  }
  lastHashRefreshAttemptAt = Date.now();

  try {
    const homeRes = await fetch(`${preset.origin}${preset.basePath}`, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'text/html',
        'User-Agent': DEFAULT_USER_AGENT,
      },
    });
    if (!homeRes.ok) return null;
    const html = await homeRes.text();

    const chunkUrls = [];
    const regex = /src="([^"]*\/_next\/static\/chunks\/[^"]+\.js[^"]*)"/g;
    let m;
    while ((m = regex.exec(html)) !== null) {
      const rawUrl = m[1];
      const fullUrl = rawUrl.startsWith('http')
        ? rawUrl
        : `${preset.origin}${rawUrl}`;
      if (!chunkUrls.includes(fullUrl)) chunkUrls.push(fullUrl);
    }

    // Parcourt par lots de 6 chunks pour rester rapide
    for (let i = 0; i < Math.min(chunkUrls.length, 30); i += 6) {
      const batch = chunkUrls.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map(async (url) => {
          const r = await fetch(url, {
            method: 'GET',
            signal,
            headers: { 'User-Agent': DEFAULT_USER_AGENT },
          });
          if (!r.ok) return null;
          const js = await r.text();
          const match = js.match(
            /createServerReference\)\("([0-9a-f]{40,42})",[^,]+,void 0,[^,]+,"fetcher"\)/
          );
          return match ? match[1] : null;
        })
      );

      for (const s of settled) {
        if (s.status === 'fulfilled' && s.value) {
          activeNextActionHash = s.value;
          return s.value;
        }
      }
    }
  } catch {
    // Échec silencieux
  }
  return null;
}

async function postCoolblueRsc(cleanQuery, preset, hash, includeAdvice, signal) {
  const url = `${preset.origin}${preset.basePath}`;
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'text/x-component',
      'Content-Type': 'text/plain;charset=UTF-8',
      'Next-Action': hash,
      'User-Agent': DEFAULT_USER_AGENT,
    },
    body: JSON.stringify([cleanQuery, Boolean(includeAdvice)]),
  });
  const rawText = await res.text();
  const hasValidPayload =
    res.ok &&
    rawText
      .split(/\r?\n/)
      .some((l) => l.startsWith('1:') && l.includes('"product"'));
  return { status: res.status, ok: res.ok, hasValidPayload, rawText };
}

/**
 * Appelle la Server Action RSC Coolblue (avec auto-découverte du hash en cas de redéploiement).
 */
export async function searchCoolblueSuggestions(
  query,
  {
    presetId = 'be-fr',
    nextActionHash = null,
    includeAdvice = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    bypassCache = false,
    fallbackBarcode = null,
  } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const preset = getCoolbluePreset(presetId);
  const cacheKey = `${preset.id}:${cleanQuery.toLowerCase()}:${fallbackBarcode || ''}`;
  if (!bypassCache) {
    const cached = suggestionsCache.get(cacheKey);
    if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      return cached.value;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let hashToUse = nextActionHash || activeNextActionHash;
    let resp = await postCoolblueRsc(
      cleanQuery,
      preset,
      hashToUse,
      includeAdvice,
      controller.signal
    );

    // Si le hash a changé suite à un déploiement Coolblue, tente une auto-découverte unique
    if (!resp.hasValidPayload && !nextActionHash) {
      const refreshedHash = await discoverCoolblueActionHash(
        preset,
        controller.signal
      );
      if (refreshedHash && refreshedHash !== hashToUse) {
        hashToUse = refreshedHash;
        resp = await postCoolblueRsc(
          cleanQuery,
          preset,
          hashToUse,
          includeAdvice,
          controller.signal
        );
      }
    }

    if (!resp.ok) {
      return [];
    }

    const parsed = parseCoolblueRscSuggestions(
      resp.rawText,
      preset.id,
      fallbackBarcode
    );
    suggestionsCache.set(cacheKey, { savedAt: Date.now(), value: parsed });
    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche un produit Coolblue par code-barres EAN-13 ou ID produit Coolblue.
 * Échoue silencieusement (return null) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function lookupCoolblueByBarcode(
  barcode,
  language = 'fr',
  { timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanCode = String(barcode || '').trim();
  if (!cleanCode) return null;

  const presetId = getCoolbluePresetIdForLanguage(language);
  const items = await searchCoolblueSuggestions(cleanCode, {
    presetId,
    includeAdvice: false,
    timeoutMs,
    fallbackBarcode: cleanCode,
  });

  if (!items.length) return null;
  const exactId = items.find((it) => String(it.externalId) === cleanCode);
  return exactId || items[0];
}

/**
 * Recherche texte de produits sur Coolblue (pour les listes Coolblue).
 * Échoue silencieusement (return []) en cas d'erreur réseau, timeout ou HTTP 401/403.
 */
export async function searchCoolblue(
  query,
  language = 'fr',
  { limit = 8, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  const presetId = getCoolbluePresetIdForLanguage(language);
  const items = await searchCoolblueSuggestions(cleanQuery, {
    presetId,
    includeAdvice: false,
    timeoutMs,
  });
  return items.slice(0, limit);
}

/**
 * Helper de diagnostic pour le Debug Hub.
 */
export async function fetchCoolblueRawDebug(
  query,
  language = 'fr',
  { timeoutMs = 10000 } = {}
) {
  const cleanQuery = String(query || '').trim();
  const presetId = getCoolbluePresetIdForLanguage(language);
  const preset = getCoolbluePreset(presetId);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let usedHash = activeNextActionHash;
    let resp = await postCoolblueRsc(
      cleanQuery,
      preset,
      usedHash,
      false,
      controller.signal
    );

    if (!resp.hasValidPayload) {
      const refreshedHash = await discoverCoolblueActionHash(
        preset,
        controller.signal
      );
      if (refreshedHash && refreshedHash !== usedHash) {
        usedHash = refreshedHash;
        resp = await postCoolblueRsc(
          cleanQuery,
          preset,
          usedHash,
          false,
          controller.signal
        );
      }
    }

    const items = resp.ok
      ? parseCoolblueRscSuggestions(resp.rawText, preset.id, null)
      : [];
    return {
      status: resp.status,
      usedHash,
      items,
      rawText: resp.rawText,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function clearCoolblueCache() {
  suggestionsCache.clear();
}
