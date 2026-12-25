import { t } from '../i18n/translations';

export const UNIT_OPTIONS = [
  { id: 'p', shortLabelKey: 'unitPieceShort', labelKey: 'unitPiece', fullLabelKey: 'unitPieceFull', step: 1, min: 1 },
  { id: 't', shortLabelKey: 'unitSliceShort', labelKey: 'unitSlice', fullLabelKey: 'unitSliceFull', step: 1, min: 1 },
  { id: 'pk', shortLabelKey: 'unitPackShort', labelKey: 'unitPack', fullLabelKey: 'unitPackFull', step: 1, min: 1 },
  { id: 'bte', shortLabelKey: 'unitBoxShort', labelKey: 'unitBox', fullLabelKey: 'unitBoxFull', step: 1, min: 1 },
  { id: 'kg', shortLabelKey: 'unitKilogramShort', labelKey: 'unitKilogram', fullLabelKey: 'unitKilogramFull', step: 0.5, min: 0.5 },
  { id: 'g', shortLabelKey: 'unitGramShort', labelKey: 'unitGram', fullLabelKey: 'unitGramFull', step: 50, min: 50 },
  { id: 'L', shortLabelKey: 'unitLiterShort', labelKey: 'unitLiter', fullLabelKey: 'unitLiterFull', step: 0.5, min: 0.5 },
  { id: 'cl', shortLabelKey: 'unitCentiliterShort', labelKey: 'unitCentiliter', fullLabelKey: 'unitCentiliterFull', step: 5, min: 5 },
  { id: 'ml', shortLabelKey: 'unitMilliliterShort', labelKey: 'unitMilliliter', fullLabelKey: 'unitMilliliterFull', step: 50, min: 50 },
  { id: 'm', shortLabelKey: 'unitMeterShort', labelKey: 'unitMeter', fullLabelKey: 'unitMeterFull', step: 0.5, min: 0.5 },
  { id: 'cm', shortLabelKey: 'unitCentimeterShort', labelKey: 'unitCentimeter', fullLabelKey: 'unitCentimeterFull', step: 10, min: 10 },
];

const UNIT_TOKEN_PATTERN =
  '(kg|kilos?|gr|grammes?|grams?|g|litres?|liters?|l|cl|ml|centim[eè]tres?|centimeters?|cm|m[eè]tres?|meters?|m|packs?|pakken|pak|pk|bo[iî]tes?|doos|dozen|box(?:es)?|bte|tranches?|sneetjes?|slices?|sl|t|s|stuks?|st|pi[eè]ces?|pcs?|p)';

function normalizeUnitToken(rawUnit = '', fallbackUnit = 'p') {
  const token = String(rawUnit || '').toLowerCase();
  if (token === 'kg' || token.startsWith('kilo')) return 'kg';
  if (token === 'g' || token === 'gr' || token.startsWith('gram')) return 'g';
  if (token === 'l' || token.startsWith('lit')) return 'L';
  if (token === 'cl') return 'cl';
  if (token === 'ml') return 'ml';
  if (token === 'cm' || token.startsWith('centim')) return 'cm';
  if (token === 'm' || token.startsWith('met') || token.startsWith('mèt')) return 'm';
  if (token === 'pk' || token.startsWith('pack') || token.startsWith('pak')) return 'pk';
  if (
    token === 'bte' ||
    token.startsWith('bo') ||
    token === 'doos' ||
    token === 'dozen'
  ) {
    return 'bte';
  }
  if (
    token === 't' ||
    token.startsWith('tranche') ||
    token === 's' ||
    token.startsWith('sneetje') ||
    token === 'sl' ||
    token.startsWith('slice')
  ) {
    return 't';
  }
  if (token === 'st' || token.startsWith('stuk') || token.startsWith('p')) {
    return 'p';
  }
  return fallbackUnit;
}

function capitalizeName(raw = '') {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function isPluralQuantity(qty = 1, lang = 'en') {
  const numeric = Math.abs(Number(qty));
  if (Number.isNaN(numeric)) return false;
  if (String(lang || '').toLowerCase().startsWith('fr')) {
    return numeric >= 2;
  }
  return numeric !== 1;
}

export function getUnitConfig(unitId = 'p') {
  return UNIT_OPTIONS.find((u) => u.id === unitId) || UNIT_OPTIONS[0];
}

export function getUnitShortLabel(unitId = 'p', lang = 'en') {
  const unitCfg = getUnitConfig(unitId);
  const translated = t(lang, unitCfg.shortLabelKey);
  if (translated && translated !== unitCfg.shortLabelKey) {
    return translated;
  }
  return unitCfg.id;
}

export function getUnitFullLabel(unitId = 'p', qty = 1, lang = 'en') {
  const unitCfg = getUnitConfig(unitId);
  const plural = isPluralQuantity(qty, lang);
  const key = plural ? `${unitCfg.fullLabelKey}Plural` : unitCfg.fullLabelKey;
  const translated = t(lang, key);

  if (translated && translated !== key) {
    return translated;
  }

  return t(lang, unitCfg.labelKey)
    .replace(/\s*\([^)]*\)$/, '')
    .trim()
    .toLowerCase();
}

export function getUnitLabel(unitId = 'p', lang = 'en', qty = 1) {
  const unitCfg = getUnitConfig(unitId);
  const shortLabel = getUnitShortLabel(unitId, lang);
  if (!isPluralQuantity(qty, lang)) {
    return t(lang, unitCfg.labelKey);
  }
  const fullPlural = getUnitFullLabel(unitId, qty, lang);
  const capitalized = fullPlural.charAt(0).toUpperCase() + fullPlural.slice(1);
  return `${capitalized} (${shortLabel})`;
}

// Avoid JavaScript floating-point precision artifacts (e.g., 0.5 + 0.5 + 0.5)
export function roundQuantity(val) {
  return Math.round(val * 100) / 100;
}

export function formatQuantityWithUnit(qty = 1, unit = 'p', lang = 'en') {
  const cleanQty = roundQuantity(qty);
  if (unit === 'p' && cleanQty === 1) return '1';
  return `${cleanQty} ${getUnitShortLabel(unit, lang)}`;
}

/**
 * Décode quantité et unité en début ou fin de saisie :
 * - "2 kg pommes", "500g beurre", "1,5 L lait"
 * - "pommes 500g", "lait 1,5L", "jambon 4 tranches"
 * - "baguette x2", "baguette *2", "baguette 2x", "2x baguettes"
 * - "2 baguettes" (nombre seul en tête <= 99 pour éviter les marques type "365 lait")
 */
export function parseQuickQuantityAndUnit(rawText = '', fallbackUnit = 'p') {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return {
      name: '',
      quantity: null,
      unit: fallbackUnit,
      hasExplicitQuantity: false,
      hasExplicitUnit: false,
    };
  }

  // 1. Préfixe quantité + unité : "2 kg pommes", "500g beurre"
  const prefixUnitRegex = new RegExp(
    `^(\\d+(?:[.,]\\d+)?)\\s*${UNIT_TOKEN_PATTERN}\\b\\s+(.+)$`,
    'i'
  );
  const prefixUnitMatch = trimmed.match(prefixUnitRegex);
  if (prefixUnitMatch) {
    const parsedNum = roundQuantity(parseFloat(prefixUnitMatch[1].replace(',', '.')));
    const normalizedUnit = normalizeUnitToken(prefixUnitMatch[2], fallbackUnit);
    const cleanName = capitalizeName(prefixUnitMatch[3]);
    if (cleanName) {
      return {
        name: cleanName,
        quantity: parsedNum > 0 ? parsedNum : getUnitConfig(normalizedUnit).min,
        unit: normalizedUnit,
        hasExplicitQuantity: true,
        hasExplicitUnit: true,
      };
    }
  }

  // 2. Suffixe quantité + unité : "pommes 500g", "lait 1,5 L"
  const suffixUnitRegex = new RegExp(
    `^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*${UNIT_TOKEN_PATTERN}$`,
    'i'
  );
  const suffixUnitMatch = trimmed.match(suffixUnitRegex);
  if (suffixUnitMatch) {
    const cleanName = capitalizeName(suffixUnitMatch[1]);
    const parsedNum = roundQuantity(parseFloat(suffixUnitMatch[2].replace(',', '.')));
    const normalizedUnit = normalizeUnitToken(suffixUnitMatch[3], fallbackUnit);
    if (cleanName) {
      return {
        name: cleanName,
        quantity: parsedNum > 0 ? parsedNum : getUnitConfig(normalizedUnit).min,
        unit: normalizedUnit,
        hasExplicitQuantity: true,
        hasExplicitUnit: true,
      };
    }
  }

  // 3. Suffixe multiplicateur : "baguette x2", "baguette *2", "baguette 2x"
  const suffixMultMatch = trimmed.match(
    /^(.+?)\s+(?:[x×*]\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*[x×*])$/i
  );
  if (suffixMultMatch) {
    const cleanName = capitalizeName(suffixMultMatch[1]);
    const rawNum = suffixMultMatch[2] || suffixMultMatch[3];
    const parsedNum = roundQuantity(parseFloat(rawNum.replace(',', '.')));
    if (cleanName && parsedNum > 0) {
      return {
        name: cleanName,
        quantity: parsedNum,
        unit: fallbackUnit,
        hasExplicitQuantity: true,
        hasExplicitUnit: false,
      };
    }
  }

  // 4. Préfixe multiplicateur : "x2 baguettes", "2x baguettes", "2* baguettes"
  const prefixMultMatch = trimmed.match(
    /^(?:[x×*]\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*[x×*])\s+(.+)$/i
  );
  if (prefixMultMatch) {
    const rawNum = prefixMultMatch[1] || prefixMultMatch[2];
    const parsedNum = roundQuantity(parseFloat(rawNum.replace(',', '.')));
    const cleanName = capitalizeName(prefixMultMatch[3]);
    if (cleanName && parsedNum > 0) {
      return {
        name: cleanName,
        quantity: parsedNum,
        unit: fallbackUnit,
        hasExplicitQuantity: true,
        hasExplicitUnit: false,
      };
    }
  }

  // 5. Préfixe nombre simple : "2 baguettes", "6 yaourts" (plafonné à 99 pour préserver "365 lait")
  const prefixBareNumMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
  if (prefixBareNumMatch) {
    const parsedNum = roundQuantity(parseFloat(prefixBareNumMatch[1].replace(',', '.')));
    const rest = prefixBareNumMatch[2].trim();
    if (parsedNum > 0 && parsedNum <= 99 && /[a-zA-ZÀ-ÿ]/.test(rest)) {
      return {
        name: capitalizeName(rest),
        quantity: parsedNum,
        unit: fallbackUnit,
        hasExplicitQuantity: true,
        hasExplicitUnit: false,
      };
    }
  }

  return {
    name: trimmed,
    quantity: null,
    unit: fallbackUnit,
    hasExplicitQuantity: false,
    hasExplicitUnit: false,
  };
}

/**
 * Détecte un collage multi-articles (retours à la ligne, points-virgules ou virgules)
 * sans découper les virgules décimales ("1,5 L lait").
 */
export function parseMultiItemPaste(rawText = '') {
  const source = String(rawText || '');
  if (!source.trim()) return [];

  const protectedDecimals = source.replace(/(\d),(\d)/g, '$1__DEC__$2');
  if (!/[\r\n;,]/.test(protectedDecimals)) return [];

  const parts = protectedDecimals
    .split(/[\r\n;,]+/)
    .map((part) =>
      part
        .replace(/__DEC__/g, ',')
        .replace(/^\s*(?:[-•–—*+]|\d+[.)])\s+/, '')
        .trim()
    )
    .filter(Boolean);

  return parts.length >= 2 ? parts : [];
}