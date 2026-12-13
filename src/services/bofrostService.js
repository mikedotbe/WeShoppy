import {
  syncScopedNotifications,
  scheduleTestNotification,
  scheduleLocalNotification,
} from './notificationService';

const DEFAULT_TIMEOUT_MS = 7000;
const GENERIC_CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const BOFROST_PRESETS = {
  'be-nl': {
    id: 'be-nl',
    label: 'Belgique (NL)',
    origin: 'https://www.bofrost.be',
    basePath: '',
    lang: 'nl',
  },
  'be-fr': {
    id: 'be-fr',
    label: 'Belgique (FR)',
    origin: 'https://www.bofrost.be',
    basePath: '/fr',
    lang: 'fr',
  },
  'lu-de': {
    id: 'lu-de',
    label: 'Luxembourg (DE)',
    origin: 'https://www.bofrost.lu',
    basePath: '',
    lang: 'de',
  },
  'lu-fr': {
    id: 'lu-fr',
    label: 'Luxembourg (FR)',
    origin: 'https://www.bofrost.lu',
    basePath: '/fr',
    lang: 'fr',
  },
  'de-de': {
    id: 'de-de',
    label: 'Allemagne (DE)',
    origin: 'https://www.bofrost.de',
    basePath: '',
    lang: 'de',
  },
  'at-de': {
    id: 'at-de',
    label: 'Autriche (DE)',
    origin: 'https://www.bofrost.at',
    basePath: '',
    lang: 'de',
  },
  'fr-fr': {
    id: 'fr-fr',
    label: 'France (FR)',
    origin: 'https://www.bofrost.fr',
    basePath: '',
    lang: 'fr',
  },
};
export const DEFAULT_BOFROST_PRESET = 'be-fr';
export const BOFROST_PRESET_LIST = Object.values(BOFROST_PRESETS);

const autocompleteCache = new Map();
const productDetailsCache = new Map();

export function getBofrostPreset(sitePresetId = 'be-fr') {
  return BOFROST_PRESETS[sitePresetId] || BOFROST_PRESETS['be-fr'];
}

export function resolveBofrostUrl(urlOrPath, origin) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${cleanOrigin}${cleanPath}`;
}

const NAMED_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&euro;': '€',
  '&oelig;': 'œ',
  '&OElig;': 'Œ',
  '&auml;': 'ä',
  '&ouml;': 'ö',
  '&uuml;': 'ü',
  '&Auml;': 'Ä',
  '&Öuml;': 'Ö',
  '&Uuml;': 'Ü',
  '&szlig;': 'ß',
  '&eacute;': 'é',
  '&egrave;': 'è',
  '&ecirc;': 'ê',
  '&agrave;': 'à',
  '&ccedil;': 'ç',
};

export function decodeHtmlEntities(text = '') {
  return String(text || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number.parseInt(dec, 10)))
    .replace(
      /&[a-zA-Z0-9#]+;/g,
      (entity) => NAMED_ENTITIES[entity] ?? entity
    );
}

export function stripHtmlTags(html = '', { preserveLineBreaks = false } = {}) {
  if (!html || typeof html !== 'string') return '';
  let cleaned = html
    // Nettoie les balises vides type <i></i> ou <strong></strong>
    .replace(/<([a-zA-Z0-9]+)(?:\s[^>]*)?>\s*<\/\1>/g, '');

  if (preserveLineBreaks) {
    cleaned = cleaned.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n');
  }

  cleaned = cleaned.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(cleaned)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

/**
 * Extrait les segments d'allergènes mis en valeur dans `ingredientInfo` (ex: <strong>saumon</strong>).
 */
export function extractAllergensFromHtml(ingredientInfoHtml = '') {
  if (!ingredientInfoHtml || typeof ingredientInfoHtml !== 'string') return [];
  const matches = [];
  const regex = /<(?:strong|b)(?:\s[^>]*)?>([\s\S]*?)<\/(?:strong|b)>/gi;
  let match;
  while ((match = regex.exec(ingredientInfoHtml)) !== null) {
    const label = stripHtmlTags(match[1]);
    if (label && !matches.includes(label)) {
      matches.push(label);
    }
  }
  return matches;
}

function parsePriceNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0
      ? Math.round(value * 100) / 100
      : null;
  }
  if (typeof value === 'string') {
    const cleaned = value
      .replace(/\u00a0/g, ' ')
      .replace(/[^\d,.-]/g, '')
      .trim();
    if (!cleaned) return null;
    const normalized =
      cleaned.includes(',') && cleaned.includes('.')
        ? cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
          ? cleaned.replace(/\./g, '').replace(',', '.')
          : cleaned.replace(/,/g, '')
        : cleaned.replace(',', '.');
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) && parsed >= 0
      ? Math.round(parsed * 100) / 100
      : null;
  }
  return null;
}

function extractAttr(tagHtml, attrName) {
  const regex = new RegExp(`${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = regex.exec(tagHtml);
  return match ? decodeHtmlEntities(match[1] ?? match[2] ?? '').trim() : '';
}

function extractThumbUrlFromHtml(blockHtml, origin) {
  const thumbMatch =
    /<a[^>]*class="[^"]*product__list--thumb[^"]*"[^>]*>/i.exec(blockHtml) ||
    /<[^>]*class="[^"]*product__list--thumb[^"]*"[^>]*>/i.exec(blockHtml);
  if (!thumbMatch) return null;

  const styleAttr = extractAttr(thumbMatch[0], 'style');
  const bgMatch = /background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(
    styleAttr
  );
  if (!bgMatch) return null;

  return resolveBofrostUrl(decodeHtmlEntities(bgMatch[1]), origin);
}

function extractNameAndUrlFromBlock(blockHtml, origin, fallbackCode = '') {
  const nameLinkMatch =
    /<a[^>]*class="[^"]*product__list--name[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(
      blockHtml
    );
  const href = nameLinkMatch ? extractAttr(nameLinkMatch[0], 'href') : '';
  const linkText = nameLinkMatch ? stripHtmlTags(nameLinkMatch[1]) : '';

  const trackingSpanMatch =
    /<span[^>]*id="js-econda-product-tracking-info-[^"]*"[^>]*>/i.exec(blockHtml);
  const trackingCode = trackingSpanMatch
    ? extractAttr(trackingSpanMatch[0], 'data-code')
    : '';
  const trackingName = trackingSpanMatch
    ? extractAttr(trackingSpanMatch[0], 'data-name')
    : '';
  const trackingPrice = trackingSpanMatch
    ? extractAttr(trackingSpanMatch[0], 'data-price')
    : '';
  const categoryPath = trackingSpanMatch
    ? extractAttr(trackingSpanMatch[0], 'data-categoryPath') ||
      extractAttr(trackingSpanMatch[0], 'data-categories')
    : '';

  const additionalsMatch =
    /<div[^>]*class="[^"]*item-product-additionals[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(
      blockHtml
    );
  const additionalsText = additionalsMatch ? stripHtmlTags(additionalsMatch[1]) : '';

  const code = String(trackingCode || fallbackCode || '').trim();
  const name = String(trackingName || linkText || '').trim();

  return {
    code,
    name,
    unitPrice: parsePriceNumber(trackingPrice),
    productUrl: href ? resolveBofrostUrl(href, origin) : null,
    categoryPath: categoryPath || null,
    additionalsText: additionalsText || null,
  };
}

/**
 * Parse un bloc HTML issu de `content.products` (`/search/autocomplete`).
 */
export function parseAutocompleteProductHtml(blockHtml, sitePresetId = 'be-fr') {
  if (!blockHtml || typeof blockHtml !== 'string') return null;
  const preset = getBofrostPreset(sitePresetId);
  const meta = extractNameAndUrlFromBlock(blockHtml, preset.origin);

  if (!meta.code && !meta.name) return null;

  const thumbnail = extractThumbUrlFromHtml(blockHtml, preset.origin);

  // Essaie d'isoler le grammage si présent (ex: "16 pièces = 480 g" ou "600 g")
  let grammage = null;
  let basePriceText = null;
  if (meta.additionalsText) {
    const parenMatch = /\(([^)]+)\)/.exec(meta.additionalsText);
    if (parenMatch) {
      basePriceText = `(${parenMatch[1].trim()})`;
      const rest = meta.additionalsText.replace(parenMatch[0], '').trim();
      if (rest) grammage = rest;
    } else if (/kg|l\b|ml|g\b|pièces|stück/i.test(meta.additionalsText)) {
      grammage = meta.additionalsText;
    } else {
      basePriceText = meta.additionalsText;
    }
  }

  return {
    bofrostCode: meta.code || null,
    name: meta.name,
    unitPrice: meta.unitPrice,
    unit: 'p',
    quantity: 1,
    category: meta.categoryPath || 'Surgelés',
    categoryPath: meta.categoryPath,
    grammage,
    basePriceText,
    image: thumbnail,
    productUrl: meta.productUrl,
    sitePresetId: preset.id,
    source: 'bofrost',
  };
}

async function fetchWithTimeout(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/html, */*',
        'User-Agent': GENERIC_CHROME_USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} sur ${url}`);
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Recherche / autocomplétion bofrost* (déclenchée à partir de 3 caractères minimum).
 * Résultats mis en cache par `${sitePresetId}:${normalizedTerm}`.
 */
export async function searchBofrostAutocomplete(
  term,
  sitePresetId = 'be-fr',
  { bypassCache = false } = {}
) {
  const cleanTerm = String(term || '').trim();
  if (cleanTerm.length < 3) {
    return [];
  }

  const preset = getBofrostPreset(sitePresetId);
  const cacheKey = `${preset.id}:${cleanTerm.toLowerCase()}`;

  if (!bypassCache && autocompleteCache.has(cacheKey)) {
    return autocompleteCache.get(cacheKey);
  }

  const url = `${preset.origin}${preset.basePath}/search/autocomplete?term=${encodeURIComponent(
    cleanTerm
  )}&searchType=product`;

  const response = await fetchWithTimeout(url);
  const data = await response.json();

  const htmlBlocks = Array.isArray(data?.content?.products)
    ? data.content.products
    : [];

  const parsedItems = htmlBlocks
    .map((html) => parseAutocompleteProductHtml(html, preset.id))
    .filter((item) => item && item.name);

  autocompleteCache.set(cacheKey, parsedItems);
  return parsedItems;
}

function selectImageByKeys(primaryImage, keys, origin) {
  if (!primaryImage || typeof primaryImage !== 'object') return null;
  for (const key of keys) {
    const candidate = primaryImage[key]?.url;
    if (candidate) {
      return resolveBofrostUrl(candidate, origin);
    }
  }
  return null;
}

/**
 * Normalise un objet produit issu de `json[code]` (`/econda/products`).
 */
export function normalizeEcondaProduct(rawProduct, code, sitePresetId = 'be-fr') {
  if (!rawProduct || typeof rawProduct !== 'object') return null;

  const preset = getBofrostPreset(sitePresetId);
  const stringCode = String(rawProduct.code ?? code ?? '').trim();

  const unitPrice =
    parsePriceNumber(rawProduct.price?.value) ??
    parsePriceNumber(rawProduct.grossPrice?.value) ??
    parsePriceNumber(rawProduct.price?.formattedValue) ??
    null;

  const formattedPrice =
    rawProduct.price?.formattedValue ||
    rawProduct.grossPrice?.formattedValue ||
    (unitPrice !== null ? `${unitPrice.toFixed(2).replace('.', ',')} €` : null);

  const primaryImage = rawProduct.primaryImage || {};
  const thumbnail =
    selectImageByKeys(
      primaryImage,
      [
        'productThumbnailXL',
        'retinaProductThumbnailXL',
        'productThumbnail',
        'productTileSM',
      ],
      preset.origin
    ) || null;

  const detailImage =
    selectImageByKeys(
      primaryImage,
      [
        'productMainLG',
        'productMainMD',
        'productMainSM',
        'productTileLG',
        'productThumbnail',
      ],
      preset.origin
    ) ||
    thumbnail ||
    null;

  const categoryName =
    rawProduct.defaultCategory?.name ||
    (Array.isArray(rawProduct.defaultCategory?.pathAsList) &&
    rawProduct.defaultCategory.pathAsList.length > 0
      ? rawProduct.defaultCategory.pathAsList[
          rawProduct.defaultCategory.pathAsList.length - 1
        ]
      : null) ||
    rawProduct.econdaCategoryPath ||
    'Surgelés';

  const ingredientHtml = rawProduct.ingredientInfo || '';
  const badges = Array.isArray(rawProduct.interferers)
    ? rawProduct.interferers.map((entry) => ({
        code: entry?.code || null,
        text: stripHtmlTags(entry?.text || ''),
        description: stripHtmlTags(entry?.description || ''),
        display: entry?.display || null,
        imageUrl: resolveBofrostUrl(entry?.image?.url, preset.origin),
      }))
    : [];

  return {
    bofrostCode: stringCode || null,
    erpId: rawProduct.erpId ? String(rawProduct.erpId) : null,
    name: String(rawProduct.name || '').trim(),
    unitPrice,
    formattedPrice,
    currencyIso: rawProduct.price?.currencyIso || 'EUR',
    taxPercentage: rawProduct.tax?.taxPercentage ?? null,
    grammage: rawProduct.grammage || null,
    basePriceText: rawProduct.basePriceText || null,
    purchasable: rawProduct.purchasable !== false,
    category: categoryName,
    categoryPath:
      rawProduct.econdaCategoryPath ||
      (Array.isArray(rawProduct.defaultCategory?.pathAsList)
        ? rawProduct.defaultCategory.pathAsList.join(' / ')
        : categoryName),
    productUrl: rawProduct.url ? resolveBofrostUrl(rawProduct.url, preset.origin) : null,
    image: thumbnail,
    detailImage,
    salesInfo: stripHtmlTags(rawProduct.salesInfo || '', { preserveLineBreaks: true }),
    ingredientInfoHtml: ingredientHtml,
    ingredientInfo: stripHtmlTags(ingredientHtml, { preserveLineBreaks: true }),
    allergens: extractAllergensFromHtml(ingredientHtml),
    storageInfo: stripHtmlTags(rawProduct.storageInfo || '', { preserveLineBreaks: true }),
    productOriginInfo: stripHtmlTags(rawProduct.productOriginInfo || '', {
      preserveLineBreaks: true,
    }),
    salesCompany: stripHtmlTags(rawProduct.salesCompany || '', {
      preserveLineBreaks: true,
    }),
    badges,
    unit: 'p',
    quantity: 1,
    sitePresetId: preset.id,
    source: 'bofrost',
  };
}

/**
 * Récupère les détails d'un ou plusieurs codes articles via `/econda/products?productCodes=...`
 * avec cache individuel par `${sitePresetId}:${code}`.
 * Retourne un dictionnaire `{ [code]: normalizedProduct }`.
 */
export async function fetchBofrostProductsByCodes(
  productCodes,
  sitePresetId = 'be-fr',
  { bypassCache = false } = {}
) {
  const codesArray = (Array.isArray(productCodes) ? productCodes : [productCodes])
    .map((c) => String(c ?? '').trim())
    .filter(Boolean);

  if (codesArray.length === 0) return {};

  const preset = getBofrostPreset(sitePresetId);
  const resultMap = {};
  const missingCodes = [];

  for (const code of codesArray) {
    const cacheKey = `${preset.id}:${code}`;
    if (!bypassCache && productDetailsCache.has(cacheKey)) {
      resultMap[code] = productDetailsCache.get(cacheKey);
    } else if (!missingCodes.includes(code)) {
      missingCodes.push(code);
    }
  }

  if (missingCodes.length > 0) {
    const joinedCodes = missingCodes.map((c) => encodeURIComponent(c)).join(',');
    const url = `${preset.origin}${preset.basePath}/econda/products?productCodes=${joinedCodes}`;

    const response = await fetchWithTimeout(url);
    const json = await response.json();

    for (const code of missingCodes) {
      const normalized = normalizeEcondaProduct(json?.[code], code, preset.id);
      if (normalized) {
        productDetailsCache.set(`${preset.id}:${code}`, normalized);
        resultMap[code] = normalized;
      }
    }
  }

  return resultMap;
}

export function clearBofrostCache() {
  autocompleteCache.clear();
  productDetailsCache.clear();
}

const BOFROST_REMINDER_PREFIX = 'bofrost-delivery-';
const BOFROST_CHANNEL_ID = 'bofrost-delivery-reminders';
const BOFROST_REMINDER_HOUR = 18; // Rappel la veille à 18h00
const BOFROST_REMINDER_MINUTE = 0;

const BOFROST_REMINDER_COPY = {
  fr: {
    channelName: 'Rappels de passage bofrost*',
    title: 'Passage bofrost* demain ❄️',
    body: (listName) =>
      `La livraison pour « ${listName} » est prévue demain. Pensez à vérifier votre liste !`,
  },
  nl: {
    channelName: 'bofrost*-leveringsherinneringen',
    title: 'bofrost*-levering morgen ❄️',
    body: (listName) =>
      `De levering voor "${listName}" staat morgen gepland. Controleer nog snel je lijst!`,
  },
  en: {
    channelName: 'bofrost* delivery reminders',
    title: 'bofrost* delivery tomorrow ❄️',
    body: (listName) =>
      `Your delivery for "${listName}" is scheduled for tomorrow. Don't forget to review your list!`,
  },
};

function computeBofrostEveReminderDate(isoDateStr) {
  if (!isoDateStr || typeof isoDateStr !== 'string') return null;
  const parts = isoDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

  const eveReminder = new Date(
    parts[0],
    parts[1] - 1,
    parts[2] - 1,
    BOFROST_REMINDER_HOUR,
    BOFROST_REMINDER_MINUTE,
    0,
    0
  );
  if (Number.isNaN(eveReminder.getTime())) return null;
  if (eveReminder.getTime() > Date.now()) return eveReminder;

  // Si la veille à 18h00 est déjà passée mais que la livraison est encore future,
  // programme le rappel le matin même de la livraison à 08h00.
  const sameDayMorning = new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    8,
    0,
    0,
    0
  );
  return sameDayMorning.getTime() > Date.now() ? sameDayMorning : null;
}

/**
 * Programme en debug la vraie notification de livraison (`bofrost-delivery-<listId>`)
 * à une heure précise (`HH:MM`) pour tester l'horloge système et la navigation au tap.
 */
export async function scheduleBofrostTestAtTime(
  list,
  language = 'fr',
  timeStr = '18:00',
  targetDateIso = null
) {
  if (!list?.id) return false;

  const normalized = (timeStr || '').trim().replace(/[hH]/g, ':');
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(normalized);
  if (!match) return false;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  let triggerDate = new Date();
  if (targetDateIso && /^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)) {
    const [y, m, d] = targetDateIso.split('-').map(Number);
    triggerDate = new Date(y, m - 1, d, hours, minutes, 0, 0);
  } else {
    triggerDate.setHours(hours, minutes, 0, 0);
  }

  if (triggerDate.getTime() <= Date.now()) return false;

  const copy = BOFROST_REMINDER_COPY[language] || BOFROST_REMINDER_COPY.fr;
  const formattedTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

  return scheduleLocalNotification({
    id: `${BOFROST_REMINDER_PREFIX}${list.id}`,
    title: copy.title,
    body: `[Test ${formattedTime}] ${copy.body(list.name || 'bofrost*')}`,
    triggerDate,
    channelId: BOFROST_CHANNEL_ID,
    channelName: copy.channelName,
    data: {
      feature: 'bofrost',
      listId: list.id,
    },
  });
}

/**
 * Consomme le service global `notificationService` pour programmer un rappel
 * la veille à 18h00 pour chaque liste bofrost* ayant une date de livraison future.
 */
export async function syncBofrostDeliveryReminders(
  lists = [],
  language = 'fr'
) {
  const copy = BOFROST_REMINDER_COPY[language] || BOFROST_REMINDER_COPY.fr;

  const notifications = (lists || [])
    .filter(
      (list) =>
        list &&
        (list.storeId === 'bofrost' || list.type === 'bofrost') &&
        Boolean(list.nextDeliveryDate)
    )
    .map((list) => {
      const triggerDate = computeBofrostEveReminderDate(list.nextDeliveryDate);
      if (!triggerDate) return null;

      return {
        id: `${BOFROST_REMINDER_PREFIX}${list.id}`,
        title: copy.title,
        body: copy.body(list.name || 'bofrost*'),
        triggerDate,
        data: {
          feature: 'bofrost',
          listId: list.id,
        },
      };
    })
    .filter(Boolean);

  await syncScopedNotifications({
    prefix: BOFROST_REMINDER_PREFIX,
    notifications,
    channelId: BOFROST_CHANNEL_ID,
    channelName: copy.channelName,
  });
}

/**
 * Déclenche sous `delaySeconds` secondes la notification de rappel bofrost*
 * (avec `data.listId`) pour tester l'affichage système et la navigation au tap.
 */
export async function triggerBofrostTestReminder(
  list,
  language = 'fr',
  delaySeconds = 5
) {
  const copy = BOFROST_REMINDER_COPY[language] || BOFROST_REMINDER_COPY.fr;
  return scheduleTestNotification({
    title: copy.title,
    body: copy.body(list?.name || 'bofrost*'),
    delaySeconds,
    channelId: BOFROST_CHANNEL_ID,
    channelName: copy.channelName,
    data: {
      feature: 'bofrost',
      listId: list?.id || null,
    },
  });
}