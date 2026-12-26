import {
  t,
  getAllCategoryWords,
  getAllIngredientWords,
} from '../i18n/translations';
import { getStoreDomainType } from '../constants/stores';
import {
  lookupCollectAndGoBarcodeWithDebug,
  searchCollectAndGo,
} from './collectAndGoService';
import {
  lookupCarrefourBeByBarcode,
  searchCarrefourBe,
} from './carrefourBeService';
import {
  lookupCarrefourFrByBarcode,
  searchCarrefourFr,
} from './carrefourFrService';
import {
  lookupDelhaizeByBarcode,
  searchDelhaize,
} from './delhaizeService';
import {
  isActionBeStoreId,
  lookupActionBeByBarcode,
  searchActionBe,
} from './actionBeService';
import {
  isHuboStoreId,
  lookupHuboByBarcode,
  searchHubo,
} from './huboService';
import {
  isMrBricolageStoreId,
  lookupMrBricolageByBarcode,
  searchMrBricolage,
} from './mrBricolageService';
import {
  isVandenBorreStoreId,
  lookupVandenBorreByBarcode,
  searchVandenBorre,
} from './vandenBorreService';
import {
  isCoolblueStoreId,
  lookupCoolblueByBarcode,
  searchCoolblue,
} from './coolblueService';
import { searchGeorges } from './georgesService';
import {
  isIsbnBarcode,
  lookupBookByIsbn,
} from './bookService';

const MEALDB_BASE = 'https://www.themealdb.com/images/ingredients';

const OFF_ENDPOINTS = [
  'https://world.openfoodfacts.org',
  'https://world.openbeautyfacts.org',
  'https://world.openproductsfacts.org',
  'https://world.openpetfoodfacts.org',
];

const GENERIC_OFF_TAGS = new Set([
  'en:plant-based-foods-and-beverages',
  'en:plant-based-foods',
  'en:foods',
  'en:groceries',
]);

const GROCERY_ONLINE_DOMAINS = new Set([
  'grocery',
  'butcher',
  'picard',
  'restaurant',
]);

function resolveEffectiveOnlineDomain(storeId = null, primaryType = null) {
  const fromPrimary = String(primaryType || '').trim().toLowerCase();
  if (fromPrimary) return fromPrimary;
  const fromStore = String(getStoreDomainType(storeId) || '').trim().toLowerCase();
  return fromStore || null;
}

/**
 * Indique si la liste active relève du périmètre supermarché/alimentaire (cag + cbe + del).
 * Une liste sans enseigne ni type (ou un appel debug sans contexte) reste alimentaire par défaut.
 * Toute liste explicitement non alimentaire (brico, tech, jouets, animaux, pharmacie, etc.) retourne false.
 */
export function isGroceryOnlineContext(storeId = null, primaryType = null) {
  const domain = resolveEffectiveOnlineDomain(storeId, primaryType);
  if (!domain) return true;
  return GROCERY_ONLINE_DOMAINS.has(domain);
}

/**
 * Indique si la liste active est une liste DIY générique (Brico, Gamma, Leroy Merlin, libre `diy`)
 * hors Hubo (`hub`) et Mr.Bricolage (`mrb`) qui utilisent exclusivement leur propre catalogue.
 */
export function isGeorgesDiyFallbackContext(storeId = null, primaryType = null) {
  if (isHuboStoreId(storeId) || isMrBricolageStoreId(storeId)) return false;
  return resolveEffectiveOnlineDomain(storeId, primaryType) === 'diy';
}

/**
 * Indique si la liste active dispose d'une recherche texte en ligne pertinente
 * (API dédiée à l'enseigne, fallback DIY Georges ou cascade supermarchés pour les listes alimentaires).
 */
export function hasOnlineTextSearchForList(
  storeId = null,
  primaryType = null,
  country = null
) {
  const preferredSource = resolvePreferredSourceForStore(storeId, primaryType);
  if (preferredSource) return true;
  if (isGeorgesDiyFallbackContext(storeId, primaryType)) return true;
  if (String(country || '').toUpperCase() === 'FR') return true;
  return isGroceryOnlineContext(storeId, primaryType);
}

function getPrioritizedOffEndpoints(storeId = null, primaryType = null) {
  const domain = resolveEffectiveOnlineDomain(storeId, primaryType);
  if (domain === 'pets') {
    return [
      'https://world.openpetfoodfacts.org',
      'https://world.openproductsfacts.org',
      'https://world.openfoodfacts.org',
    ];
  }
  if (domain === 'beauty' || domain === 'drugstore' || domain === 'pharmacy') {
    return [
      'https://world.openbeautyfacts.org',
      'https://world.openproductsfacts.org',
      'https://world.openfoodfacts.org',
    ];
  }
  if (domain && !GROCERY_ONLINE_DOMAINS.has(domain)) {
    return [
      'https://world.openproductsfacts.org',
      'https://world.openbeautyfacts.org',
      'https://world.openfoodfacts.org',
    ];
  }
  return OFF_ENDPOINTS;
}

// Codes courts des sources produit
export const SOURCE_CODES = {
  COLLECT_AND_GO: 'cag',
  CARREFOUR_BE: 'cbe',
  CARREFOUR_FR: 'cfr',
  DELHAIZE: 'del',
  ACTION_BE: 'act',
  HUBO: 'hub',
  MR_BRICOLAGE: 'mrb',
  GEORGES: 'geo',
  VANDEN_BORRE: 'vdb',
  COOLBLUE: 'cbl',
  OPEN_FACTS: 'off',
};

const PRICE_HISTORY_MAX_ENTRIES = 12;

// Correspondance technique entre les rayons Collect & Go (parentCatgroup_id_search)
// et les IDs canoniques de catégories + tags OpenFoodFacts
const COLLECT_AND_GO_DEPT_RULES = {
  '72024': {
    offTags: ['en:beverages', 'en:juices-and-nectars', 'en:waters', 'en:sodas'],
    catIds: ['catBeverages'],
  },
  '72025': {
    offTags: ['en:beverages', 'en:alcoholic-beverages', 'en:beers', 'en:wines'],
    catIds: ['catBeverages'],
  },
  '20001': {
    offTags: ['en:fruits-and-vegetables', 'en:fruits', 'en:vegetables'],
    catIds: ['catFruitsVeg'],
  },
  '20002': {
    offTags: ['en:meats', 'en:fishes', 'en:seafood', 'en:prepared-meats'],
    catIds: ['catMeat', 'catFish', 'catDeli'],
  },
  '20007': {
    offTags: ['en:breads', 'en:cereals-and-potatoes', 'en:breakfast-cereals', 'en:pastries'],
    catIds: ['catBakery'],
  },
  '20008': {
    offTags: ['en:spreads', 'en:sweet-spreads', 'en:jams'],
    catIds: ['catPantry'],
  },
  '20010': {
    offTags: ['en:snacks', 'en:sweet-snacks', 'en:biscuits-and-cakes', 'en:chocolates'],
    catIds: ['catPantry'],
  },
  '20011': {
    offTags: ['en:condiments', 'en:sauces', 'en:spices', 'en:fats'],
    catIds: ['catPantry'],
  },
  '20013': {
    offTags: ['en:canned-foods'],
    catIds: ['catPantry'],
  },
  '20014': {
    offTags: ['en:frozen-foods'],
    catIds: [],
  },
  '20015': {
    offTags: ['en:baby-foods'],
    catIds: [],
  },
  '20016': {
    offTags: ['en:hygiene', 'en:cosmetics', 'en:personal-care'],
    catIds: ['catHousehold'],
  },
  '20017': {
    offTags: ['en:cleaning-products', 'en:household'],
    catIds: ['catHousehold'],
  },
  '20019': {
    offTags: ['en:household'],
    catIds: ['catHousehold'],
  },
};

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemSimplePlural(word) {
  if (!word || word.length <= 3) return word;
  if (word.endsWith('s') || word.endsWith('x')) {
    return word.slice(0, -1);
  }
  return word;
}

function stemPhrase(normStr) {
  return normStr
    .split(' ')
    .map(stemSimplePlural)
    .filter(Boolean)
    .join(' ');
}

const SORTED_KEYWORD_INDEX = getAllIngredientWords()
  .map(({ ingredient, kw }) => {
    const normKw = normalizeText(kw);
    return {
      normKw,
      stemKw: stemPhrase(normKw),
      ingredient,
    };
  })
  .filter((item) => item.normKw.length > 0)
  .sort((a, b) => b.normKw.length - a.normKw.length);

export function getGenericImageUrl(productName) {
  const clean = normalizeText(productName);
  if (!clean) return null;

  const exact = SORTED_KEYWORD_INDEX.find((item) => item.normKw === clean);
  if (exact) {
    return `${MEALDB_BASE}/${encodeURIComponent(exact.ingredient)}-Small.png`;
  }

  const stemmedClean = stemPhrase(clean);
  const stemmedExact = SORTED_KEYWORD_INDEX.find(
    (item) => item.stemKw === stemmedClean
  );
  if (stemmedExact) {
    return `${MEALDB_BASE}/${encodeURIComponent(stemmedExact.ingredient)}-Small.png`;
  }

  const words = clean.split(' ');
  const partial = SORTED_KEYWORD_INDEX.find((item) => {
    if (item.normKw.includes(' ')) {
      return ` ${clean} `.includes(` ${item.normKw} `);
    }
    return words.includes(item.normKw);
  });

  if (partial) {
    return `${MEALDB_BASE}/${encodeURIComponent(partial.ingredient)}-Small.png`;
  }

  const stemmedWords = stemmedClean.split(' ');
  const stemmedPartial = SORTED_KEYWORD_INDEX.find((item) => {
    if (item.stemKw.includes(' ')) {
      return ` ${stemmedClean} `.includes(` ${item.stemKw} `);
    }
    return stemmedWords.includes(item.stemKw);
  });

  if (stemmedPartial) {
    return `${MEALDB_BASE}/${encodeURIComponent(stemmedPartial.ingredient)}-Small.png`;
  }

  return null;
}

export async function fetchGenericProductImage(queryText) {
  return getGenericImageUrl(queryText) || null;
}

function scoreTextAgainstKeywords(cleanText, textWords, keywords, multiplier = 1) {
  if (!cleanText) return 0;
  let score = 0;

  for (const kw of keywords) {
    const normKw = normalizeText(kw);
    if (!normKw) continue;

    if (cleanText === normKw) {
      score += 20 * multiplier;
    } else if (normKw.includes(' ') && ` ${cleanText} `.includes(` ${normKw} `)) {
      score += (14 + Math.min(normKw.length, 12)) * multiplier;
    } else if (textWords.includes(normKw)) {
      score += (6 + Math.min(normKw.length, 8)) * multiplier;
    } else if (normKw.length >= 5 && cleanText.includes(normKw)) {
      score += 4 * multiplier;
    }
  }

  return score;
}

export function detectCategory(productName, categories = [], apiTags = []) {
  if (!Array.isArray(categories) || categories.length === 0) {
    return 'catOther';
  }

  const cleanName = normalizeText(productName);
  const nameWords = cleanName ? cleanName.split(' ') : [];

  const normalizedApiTags = [];
  const cgDeptIds = [];
  const extraHintTexts = [];

  if (Array.isArray(apiTags)) {
    for (const raw of apiTags) {
      const str = String(raw || '').trim();
      if (!str) continue;

      if (str.startsWith('cg-dept:')) {
        const deptId = str.slice('cg-dept:'.length).trim();
        if (deptId) cgDeptIds.push(deptId);
      } else if (str.startsWith('cg-func:')) {
        const norm = normalizeText(str.slice('cg-func:'.length));
        if (norm) extraHintTexts.push({ text: norm, words: norm.split(' '), weight: 1.3 });
      } else if (str.startsWith('store-cat:')) {
        const norm = normalizeText(str.slice('store-cat:'.length));
        if (norm) extraHintTexts.push({ text: norm, words: norm.split(' '), weight: 1.25 });
      } else if (!str.startsWith('cg-facet:')) {
        const lower = str.toLowerCase();
        if (/^[a-z]{2}:/.test(lower)) {
          if (!GENERIC_OFF_TAGS.has(lower)) {
            normalizedApiTags.push(lower);
          }
        } else {
          const norm = normalizeText(str);
          if (norm) extraHintTexts.push({ text: norm, words: norm.split(' '), weight: 1.2 });
        }
      }
    }
  }

  let bestCatId = 'catOther';
  let bestScore = 0;

  for (const cat of categories) {
    let score = 0;

    const i18nWords = getAllCategoryWords(cat.id);
    const legacyWords = cat.words
      ? Object.values(cat.words).flat().filter(Boolean)
      : [];
    const legacyKeywords = Array.isArray(cat.keywords) ? cat.keywords : [];
    const offTags = Array.isArray(cat.offTags) ? cat.offTags : [];
    const keywords = [...i18nWords, ...legacyWords, ...legacyKeywords];

    // 1. Priorité forte au rayon Collect & Go s'il est identifié
    for (const deptId of cgDeptIds) {
      const rule = COLLECT_AND_GO_DEPT_RULES[deptId];
      if (!rule) continue;

      const matchesOff = offTags.some((rawTag) => {
        const cleanTag = String(rawTag || '').toLowerCase().trim();
        return rule.offTags.some(
          (rTag) =>
            rTag === cleanTag ||
            cleanTag.endsWith(`:${rTag.replace(/^[a-z]{2}:/, '')}`)
        );
      });

      const matchesCatId =
        Array.isArray(rule.catIds) && rule.catIds.includes(cat.id);

      if (matchesOff || matchesCatId) {
        score += 80;
      }
    }

    // 2. Score sur les tags OFF
    for (const rawTag of offTags) {
      const cleanTag = String(rawTag || '').toLowerCase().trim();
      if (!cleanTag) continue;

      const tagIdx = normalizedApiTags.findIndex(
        (apiTag) =>
          apiTag === cleanTag ||
          apiTag.endsWith(`:${cleanTag.replace(/^[a-z]{2}:/, '')}`)
      );

      if (tagIdx !== -1) {
        score += 15 + tagIdx * 2;
      }
    }

    // 3. Score sur les mots-clés (nom du produit + rayons Carrefour/Delhaize/C&G)
    score += scoreTextAgainstKeywords(cleanName, nameWords, keywords, 1);

    for (const hint of extraHintTexts) {
      score += scoreTextAgainstKeywords(hint.text, hint.words, keywords, hint.weight);
    }

    if (score > bestScore) {
      bestScore = score;
      bestCatId = cat.id;
    }
  }

  return bestCatId;
}

function buildCollectAndGoTags(cgProduct) {
  const tags = [];

  if (Array.isArray(cgProduct?.categoryFacets)) {
    for (const facet of cgProduct.categoryFacets) {
      if (facet.id) {
        tags.push(`cg-dept:${facet.id}`);
        const rule = COLLECT_AND_GO_DEPT_RULES[facet.id];
        if (Array.isArray(rule?.offTags)) {
          rule.offTags.forEach((tag) => {
            if (!tags.includes(tag)) tags.push(tag);
          });
        }
      }
    }
  }

  if (cgProduct?.functionalName) {
    tags.push(`cg-func:${cgProduct.functionalName}`);
  }

  return tags;
}

/**
 * Associe le storeId (ou le domaine primaryType) d'une liste WeShoppy au code court de source API correspondant.
 */
export function resolvePreferredSourceForStore(storeId, primaryType = null) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();

  if (clean) {
    if (
      clean.includes('colruyt') ||
      clean.includes('collect') ||
      clean === 'okay' ||
      clean === 'bioplanet' ||
      clean === 'bio-planet' ||
      clean === 'cag'
    ) {
      return SOURCE_CODES.COLLECT_AND_GO;
    }
    if (clean === 'carrefour_fr' || clean === 'carrefour-fr' || clean === 'cfr') {
      return SOURCE_CODES.CARREFOUR_FR;
    }
    if (
      clean === 'carrefour_be' ||
      clean === 'carrefour-be' ||
      clean.includes('carrefour') ||
      clean === 'cbe'
    ) {
      return SOURCE_CODES.CARREFOUR_BE;
    }
    if (clean.includes('delhaize') || clean === 'del') {
      return SOURCE_CODES.DELHAIZE;
    }
    if (isActionBeStoreId(clean)) {
      return SOURCE_CODES.ACTION_BE;
    }
    if (isHuboStoreId(clean)) {
      return SOURCE_CODES.HUBO;
    }
    if (isMrBricolageStoreId(clean)) {
      return SOURCE_CODES.MR_BRICOLAGE;
    }
    if (isVandenBorreStoreId(clean)) {
      return SOURCE_CODES.VANDEN_BORRE;
    }
    if (isCoolblueStoreId(clean)) {
      return SOURCE_CODES.COOLBLUE;
    }
  }

  return null;
}

function scoreCandidateCompleteness(candidate) {
  if (!candidate || !candidate.name) return -1;
  let score = 0;
  if (candidate.image) score += 3;
  if (typeof candidate.price === 'number' && Number.isFinite(candidate.price)) score += 2;
  if (candidate.brand) score += 2;
  if (Array.isArray(candidate.categoriesTags) && candidate.categoriesTags.length > 0) {
    score += 1;
  }
  if (candidate.unitPrice || candidate.packaging) score += 1;
  return score;
}

/**
 * Fusionne les prix relevés dans un historique glissant (max 12 entrées).
 * N'ajoute une entrée que si le prix a réellement changé pour cette enseigne.
 */
export function mergePriceHistory(existingHistory = [], pricesByStore = {}) {
  const history = Array.isArray(existingHistory) ? [...existingHistory] : [];
  const todayIso = new Date().toISOString().slice(0, 10);

  Object.entries(pricesByStore || {}).forEach(([storeCode, info]) => {
    if (!info || typeof info.price !== 'number' || !Number.isFinite(info.price)) {
      return;
    }

    const roundedPrice = Math.round(info.price * 100) / 100;
    const lastForStore = [...history]
      .reverse()
      .find((entry) => entry?.store === storeCode);

    if (lastForStore && Number(lastForStore.price) === roundedPrice) {
      return;
    }

    history.push({
      store: storeCode,
      price: roundedPrice,
      date: todayIso,
    });
  });

  if (history.length > PRICE_HISTORY_MAX_ENTRIES) {
    return history.slice(history.length - PRICE_HISTORY_MAX_ENTRIES);
  }
  return history;
}

function normalizeCollectAndGoItem(cgProduct, fallbackBarcode = null) {
  if (!cgProduct?.name) return null;

  const cleanName = cgProduct.name.trim();
  const rawProduct = cgProduct.netWeight
    ? {
        product_quantity: cgProduct.netWeight.amount,
        product_quantity_unit: cgProduct.netWeight.unit,
        quantity: cgProduct.content || '',
      }
    : cgProduct.content
    ? { quantity: cgProduct.content }
    : null;

  const priceNum =
    typeof cgProduct.price === 'number' && Number.isFinite(cgProduct.price)
      ? cgProduct.price
      : null;

  const normalizedBarcode = cgProduct.barcode
    ? String(cgProduct.barcode).replace(/^0+(?=\d{13}$)/, '')
    : fallbackBarcode;

  return {
    source: SOURCE_CODES.COLLECT_AND_GO,
    externalId: String(cgProduct.uniqueId || cgProduct.partNumber || ''),
    barcode: normalizedBarcode || null,
    name: cleanName,
    brand: (cgProduct.brand || '').trim() || null,
    image: cgProduct.image || cgProduct.thumbnailUrl || null,
    price: priceNum,
    priceFormatted:
      priceNum !== null ? `${priceNum.toFixed(2).replace('.', ',')} €` : null,
    unitPrice: cgProduct.pricePerVolRaw ? `${cgProduct.pricePerVolRaw} €` : null,
    packaging: cgProduct.content || null,
    nutriscore: cgProduct.nutriscore || null,
    categoriesTags: buildCollectAndGoTags(cgProduct),
    rawProduct,
    fetchedAt: Date.now(),
  };
}

function pickAndMergeCandidates(candidates, preferredSource, lang, debugLines) {
  if (!candidates.length) return null;

  let primary =
    (preferredSource && candidates.find((c) => c.source === preferredSource)) ||
    null;

  if (!primary) {
    primary = [...candidates].sort(
      (a, b) => scoreCandidateCompleteness(b) - scoreCandidateCompleteness(a)
    )[0];
  }

  const pricesByStore = {};
  candidates.forEach((c) => {
    if (typeof c.price === 'number' && Number.isFinite(c.price)) {
      pricesByStore[c.source] = {
        price: Math.round(c.price * 100) / 100,
        priceFormatted:
          c.priceFormatted || `${c.price.toFixed(2).replace('.', ',')} €`,
        unitPrice: c.unitPrice || null,
        updatedAt: c.fetchedAt || Date.now(),
      };
    }
  });

  const fallbackImage =
    primary.image ||
    candidates.find((c) => c.image)?.image ||
    getGenericImageUrl(primary.name) ||
    null;

  const fallbackBrand =
    primary.brand ||
    candidates.find((c) => c.brand)?.brand ||
    t(lang, 'unknownBrand');

  const fallbackRawProduct =
    primary.rawProduct || candidates.find((c) => c.rawProduct)?.rawProduct || null;

  const mergedCategoriesTags = Array.from(
    new Set([
      ...(Array.isArray(primary.categoriesTags) ? primary.categoriesTags : []),
      ...candidates.flatMap((c) =>
        Array.isArray(c.categoriesTags) ? c.categoriesTags : []
      ),
    ])
  );

  const primaryPrice =
    typeof primary.price === 'number' && Number.isFinite(primary.price)
      ? primary.price
      : null;

  return {
    name: primary.name,
    brand: fallbackBrand,
    image: fallbackImage,
    barcode: primary.barcode || candidates.find((c) => c.barcode)?.barcode || null,
    categoriesTags: mergedCategoriesTags,
    source: primary.source,
    sourcesFound: candidates.map((c) => c.source),
    price: primaryPrice,
    priceFormatted: primary.priceFormatted || null,
    unitPrice: primary.unitPrice || null,
    packaging: primary.packaging || null,
    nutriscore: primary.nutriscore || null,
    pricesByStore,
    collectAndGoDebug: debugLines.join('\n'),
    rawProduct: fallbackRawProduct,
  };
}

/**
 * Recherche un produit par code-barres EAN.
 * - Par défaut (Belgique) : interroge cag + cbe + del EN PARALLÈLE.
 * - Si storeId === 'carrefour_fr' (ou country === 'FR') : interroge cfr seul (hors groupe BE).
 * - Si storeId === 'action' : interroge act (Action.be) seul (hors supermarchés).
 * - Si storeId === 'hubo' : interroge hub (Hubo.be) seul (hors supermarchés et autres enseignes brico).
 * - Si storeId === 'mrbricolage' : interroge mrb (Mr.Bricolage BE, FR) seul (hors supermarchés et autres enseignes brico).
 * - Si storeId === 'vandenborre' : interroge vdb (Vanden Borre) seul (hors supermarchés et autres enseignes tech).
 * - Si storeId === 'coolblue' : interroge cbl (Coolblue.be) seul (hors supermarchés et autres enseignes tech).
 * - Si aucune enseigne ne répond : fallback sur Open Food / Beauty / Products Facts (off).
 */
export async function lookupBarcode(barcode, lang = 'en', options = {}) {
  const cleanCode = String(barcode || '').trim();
  if (!cleanCode) return null;

  const preferredSource = resolvePreferredSourceForStore(
    options?.storeId,
    options?.primaryType
  );
  const useActionOnly = preferredSource === SOURCE_CODES.ACTION_BE;
  const useHuboOnly = !useActionOnly && preferredSource === SOURCE_CODES.HUBO;
  const useMrBricolageOnly =
    !useActionOnly &&
    !useHuboOnly &&
    preferredSource === SOURCE_CODES.MR_BRICOLAGE;
  const useVandenBorreOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    preferredSource === SOURCE_CODES.VANDEN_BORRE;
  const useCoolblueOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    preferredSource === SOURCE_CODES.COOLBLUE;
  const useFranceOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    !useCoolblueOnly &&
    (preferredSource === SOURCE_CODES.CARREFOUR_FR ||
      String(options?.country || '').toUpperCase() === 'FR');
  const useGroceryCascade =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    !useCoolblueOnly &&
    !useFranceOnly &&
    isGroceryOnlineContext(options?.storeId, options?.primaryType);

  const debugLines = [];
  const candidates = [];

  if (useActionOnly) {
    try {
      const actProduct = await lookupActionBeByBarcode(cleanCode, lang);
      if (actProduct?.name) {
        candidates.push(actProduct);
        debugLines.push(actProduct.debug || 'act: OK');
      } else {
        debugLines.push('act: introuvable');
      }
    } catch (err) {
      debugLines.push(`act: erreur (${err?.message || String(err)})`);
    }
  } else if (useHuboOnly) {
    try {
      const hubProduct = await lookupHuboByBarcode(cleanCode, lang);
      if (hubProduct?.name) {
        candidates.push(hubProduct);
        debugLines.push(hubProduct.debug || 'hub: OK');
      } else {
        debugLines.push('hub: introuvable');
      }
    } catch (err) {
      debugLines.push(`hub: erreur (${err?.message || String(err)})`);
    }
  } else if (useMrBricolageOnly) {
    try {
      const mrbProduct = await lookupMrBricolageByBarcode(cleanCode, 'fr');
      if (mrbProduct?.name) {
        candidates.push(mrbProduct);
        debugLines.push(mrbProduct.debug || 'mrb: OK');
      } else {
        debugLines.push('mrb: introuvable');
      }
    } catch (err) {
      debugLines.push(`mrb: erreur (${err?.message || String(err)})`);
    }
  } else if (useVandenBorreOnly) {
    try {
      const vdbProduct = await lookupVandenBorreByBarcode(cleanCode, lang);
      if (vdbProduct?.name) {
        candidates.push(vdbProduct);
        debugLines.push(vdbProduct.debug || 'vdb: OK');
      } else {
        debugLines.push('vdb: introuvable');
      }
    } catch (err) {
      debugLines.push(`vdb: erreur (${err?.message || String(err)})`);
    }
  } else if (useCoolblueOnly) {
    try {
      const cblProduct = await lookupCoolblueByBarcode(cleanCode, lang);
      if (cblProduct?.name) {
        candidates.push(cblProduct);
        debugLines.push(cblProduct.debug || 'cbl: OK');
      } else {
        debugLines.push('cbl: introuvable');
      }
    } catch (err) {
      debugLines.push(`cbl: erreur (${err?.message || String(err)})`);
    }
  } else if (useFranceOnly) {
    try {
      const cfrProduct = await lookupCarrefourFrByBarcode(cleanCode);
      if (cfrProduct?.name) {
        candidates.push(cfrProduct);
        debugLines.push(cfrProduct.debug || 'cfr: OK');
      } else {
        debugLines.push('cfr: introuvable');
      }
    } catch (err) {
      debugLines.push(`cfr: erreur (${err?.message || String(err)})`);
    }
  } else if (useGroceryCascade) {
    const [cgSettled, cbeSettled, delSettled] = await Promise.allSettled([
      lookupCollectAndGoBarcodeWithDebug(cleanCode, lang),
      lookupCarrefourBeByBarcode(cleanCode, lang),
      lookupDelhaizeByBarcode(cleanCode, lang),
    ]);

    if (cgSettled.status === 'fulfilled') {
      const cgRes = cgSettled.value;
      const cgCandidate = normalizeCollectAndGoItem(cgRes?.product, cleanCode);
      if (cgCandidate) {
        candidates.push(cgCandidate);
        debugLines.push(
          `cag: OK (${cgCandidate.priceFormatted || 'sans prix'})`
        );
      } else {
        debugLines.push(`cag: ${cgRes?.debugReason || 'introuvable'}`);
      }
    } else {
      debugLines.push(
        `cag: erreur (${cgSettled.reason?.message || String(cgSettled.reason)})`
      );
    }

    if (cbeSettled.status === 'fulfilled' && cbeSettled.value?.name) {
      candidates.push(cbeSettled.value);
      debugLines.push(cbeSettled.value.debug || 'cbe: OK');
    } else if (cbeSettled.status === 'rejected') {
      debugLines.push(
        `cbe: erreur (${cbeSettled.reason?.message || String(cbeSettled.reason)})`
      );
    } else {
      debugLines.push('cbe: introuvable');
    }

    if (delSettled.status === 'fulfilled' && delSettled.value?.name) {
      candidates.push(delSettled.value);
      debugLines.push(delSettled.value.debug || 'del: OK');
    } else if (delSettled.status === 'rejected') {
      debugLines.push(
        `del: erreur (${delSettled.reason?.message || String(delSettled.reason)})`
      );
    } else {
      debugLines.push('del: introuvable');
    }
  } else {
    debugLines.push('grocery: ignoré (domaine non alimentaire sans API dédiée)');
  }

  if (candidates.length > 0) {
    return pickAndMergeCandidates(candidates, preferredSource, lang, debugLines);
  }

  // Fallback sur les bases Open Food / Beauty / Products / PetFood Facts (off)
  const offEndpoints = getPrioritizedOffEndpoints(
    options?.storeId,
    options?.primaryType
  );
  for (const baseUrl of offEndpoints) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const url = `${baseUrl}/api/v2/product/${encodeURIComponent(
        cleanCode
      )}.json?fields=product_name,product_name_en,product_name_fr,product_name_nl,brands,image_front_small_url,image_small_url,image_url,categories_tags,quantity,product_quantity,product_quantity_unit`;

      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'WeShoppy/1.0 (Android; contact@weshoppy.app)',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) continue;
      const json = await res.json();
      if (json.status !== 1 || !json.product) continue;

      const p = json.product;
      const name =
        p[`product_name_${lang}`] ||
        p.product_name_en ||
        p.product_name_fr ||
        p.product_name_nl ||
        p.product_name ||
        '';

      if (!name.trim()) continue;

      debugLines.push('off: OK');

      return {
        name: name.trim(),
        brand:
          (p.brands || '').split(',')[0].trim() || t(lang, 'unknownBrand'),
        image: p.image_front_small_url || p.image_small_url || p.image_url || null,
        barcode: cleanCode,
        categoriesTags: Array.isArray(p.categories_tags) ? p.categories_tags : [],
        source: SOURCE_CODES.OPEN_FACTS,
        sourcesFound: [SOURCE_CODES.OPEN_FACTS],
        price: null,
        pricesByStore: {},
        collectAndGoDebug: debugLines.join('\n'),
        rawProduct: p,
      };
    } catch {
      clearTimeout(timeoutId);
    }
  }

  // Fallback livres ISBN-13 (978 / 979) : club -> ol -> bnf (sauf si le scanner gère déjà BookDetectedModal)
  if (!options?.skipBookFallback && isIsbnBarcode(cleanCode)) {
    try {
      const book = await lookupBookByIsbn(cleanCode);
      if (book?.name) {
        debugLines.push(book.debug || `${book.source || 'book'}: OK`);
        return {
          ...book,
          sourcesFound: [book.source || 'book'],
          pricesByStore:
            typeof book.price === 'number'
              ? {
                  [book.source || 'club']: {
                    price: Math.round(book.price * 100) / 100,
                    priceFormatted: book.priceFormatted || null,
                    unitPrice: null,
                    updatedAt: book.fetchedAt || Date.now(),
                  },
                }
              : {},
          collectAndGoDebug: debugLines.join('\n'),
        };
      }
    } catch {
      // Échec silencieux
    }
  }

  return {
    notFound: true,
    collectAndGoDebug: debugLines.join('\n'),
  };
}

/**
 * Recherche en ligne déclenchée par la loupe d'AddItemPanelV2.
 * - Si la saisie est un code-barres (8 à 14 chiffres) : appelle lookupBarcode.
 * - Sinon : lance une recherche texte en parallèle (cag + cbe + del, ou cfr seul si France).
 */
export async function searchProductsOnline(query, lang = 'fr', options = {}) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  // Cas 1 : code-barres tapé à la main
  if (/^\d{8,14}$/.test(cleanQuery)) {
    const found = await lookupBarcode(cleanQuery, lang, options);
    if (!found || found.notFound || !found.name) return [];
    return [
      {
        ...found,
        id: `online_${found.source}_${cleanQuery}`,
        barcode: cleanQuery,
        unit: 'p',
        _isOnlineResult: true,
        _isExactBarcode: true,
      },
    ];
  }

  // Cas 2 : recherche par texte
  const preferredSource = resolvePreferredSourceForStore(
    options?.storeId,
    options?.primaryType
  );
  const useActionOnly = preferredSource === SOURCE_CODES.ACTION_BE;
  const useHuboOnly = !useActionOnly && preferredSource === SOURCE_CODES.HUBO;
  const useMrBricolageOnly =
    !useActionOnly &&
    !useHuboOnly &&
    preferredSource === SOURCE_CODES.MR_BRICOLAGE;
  const useVandenBorreOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    preferredSource === SOURCE_CODES.VANDEN_BORRE;
  const useCoolblueOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    preferredSource === SOURCE_CODES.COOLBLUE;
  const useGeorgesOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    !useCoolblueOnly &&
    isGeorgesDiyFallbackContext(options?.storeId, options?.primaryType);
  const useFranceOnly =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    !useCoolblueOnly &&
    !useGeorgesOnly &&
    (preferredSource === SOURCE_CODES.CARREFOUR_FR ||
      String(options?.country || '').toUpperCase() === 'FR');
  const useGroceryCascade =
    !useActionOnly &&
    !useHuboOnly &&
    !useMrBricolageOnly &&
    !useVandenBorreOnly &&
    !useCoolblueOnly &&
    !useGeorgesOnly &&
    !useFranceOnly &&
    isGroceryOnlineContext(options?.storeId, options?.primaryType);

  const perSourceLimit = options?.limitPerSource || 5;
  let buckets = [];

  if (useActionOnly) {
    const actItems = await searchActionBe(cleanQuery, lang, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.ACTION_BE, items: actItems }];
  } else if (useHuboOnly) {
    const hubItems = await searchHubo(cleanQuery, lang, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.HUBO, items: hubItems }];
  } else if (useMrBricolageOnly) {
    const mrbRes = await searchMrBricolage(cleanQuery, {
      idLang: 1,
      maxRows: perSourceLimit + 3,
    }).catch(() => ({ items: [] }));
    buckets = [
      {
        source: SOURCE_CODES.MR_BRICOLAGE,
        items: Array.isArray(mrbRes?.items) ? mrbRes.items : [],
      },
    ];
  } else if (useVandenBorreOnly) {
    const vdbItems = await searchVandenBorre(cleanQuery, lang, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.VANDEN_BORRE, items: vdbItems }];
  } else if (useCoolblueOnly) {
    const cblItems = await searchCoolblue(cleanQuery, lang, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.COOLBLUE, items: cblItems }];
  } else if (useGeorgesOnly) {
    const geoItems = await searchGeorges(cleanQuery, lang, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.GEORGES, items: geoItems }];
  } else if (useFranceOnly) {
    const cfrItems = await searchCarrefourFr(cleanQuery, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.CARREFOUR_FR, items: cfrItems }];
  } else if (useGroceryCascade) {
    const [cgSettled, cbeSettled, delSettled] = await Promise.allSettled([
      searchCollectAndGo(cleanQuery, {
        pageNumber: 1,
        pageSize: perSourceLimit,
        onlyInStock: false,
        language: lang,
      }),
      searchCarrefourBe(cleanQuery, lang, { limit: perSourceLimit }),
      searchDelhaize(cleanQuery, lang, { limit: perSourceLimit }),
    ]);

    const cagItems =
      cgSettled.status === 'fulfilled' && Array.isArray(cgSettled.value?.items)
        ? cgSettled.value.items
            .map((it) => normalizeCollectAndGoItem(it, null))
            .filter(Boolean)
        : [];
    const cbeItems =
      cbeSettled.status === 'fulfilled' && Array.isArray(cbeSettled.value)
        ? cbeSettled.value
        : [];
    const delItems =
      delSettled.status === 'fulfilled' && Array.isArray(delSettled.value)
        ? delSettled.value
        : [];

    buckets = [
      { source: SOURCE_CODES.COLLECT_AND_GO, items: cagItems },
      { source: SOURCE_CODES.CARREFOUR_BE, items: cbeItems },
      { source: SOURCE_CODES.DELHAIZE, items: delItems },
    ];

    // Met en tête les résultats de l'enseigne de la liste active
    if (preferredSource) {
      buckets.sort((a, b) => {
        if (a.source === preferredSource && b.source !== preferredSource) return -1;
        if (b.source === preferredSource && a.source !== preferredSource) return 1;
        return 0;
      });
    }
  }

  const allFormatted = [];
  const seenKeys = new Set();

  buckets.forEach((bucket) => {
    bucket.items.forEach((item, idx) => {
      if (!item?.name) return;
      const dedupeKey = `${item.source}:${item.externalId || item.barcode || item.name.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      const pricesByStore = {};
      if (typeof item.price === 'number' && Number.isFinite(item.price)) {
        pricesByStore[item.source] = {
          price: Math.round(item.price * 100) / 100,
          priceFormatted:
            item.priceFormatted || `${item.price.toFixed(2).replace('.', ',')} €`,
          unitPrice: item.unitPrice || null,
          updatedAt: item.fetchedAt || Date.now(),
        };
      }

      allFormatted.push({
        id: `online_${item.source}_${item.externalId || idx}_${Date.now()}`,
        barcode: item.barcode || null,
        name: item.name,
        brand: item.brand || null,
        image: item.image || null,
        unit: 'p',
        categoriesTags: Array.isArray(item.categoriesTags) ? item.categoriesTags : [],
        source: item.source,
        price: item.price ?? null,
        priceFormatted: item.priceFormatted || null,
        unitPrice: item.unitPrice || null,
        packaging: item.packaging || null,
        nutriscore: item.nutriscore || null,
        pricesByStore,
        priceHistory: mergePriceHistory([], pricesByStore),
        rawProduct: item.rawProduct || null,
        _isOnlineResult: true,
      });
    });
  });

  return allFormatted;
}