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
];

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

// Automatically extract quantity and unit when typed at the start (e.g., "2 kg apples", "500 g butter")
export function parseQuickQuantityAndUnit(rawText = '', fallbackUnit = 'p') {
  const trimmed = rawText.trim();
  const regex =
    /^(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml|pk|packs?|pakken|bte|bo[iî]tes?|doos|dozen|box(?:es)?|t|tranches?|s|sneetjes?|sl|slices?|st|stuks?|p|pi[eè]ces?|pcs?)\b\s*(.+)$/i;
  const match = trimmed.match(regex);

  if (!match) {
    return {
      name: trimmed,
      quantity: null,
      unit: fallbackUnit,
    };
  }

  const parsedNum = roundQuantity(parseFloat(match[1].replace(',', '.')));
  const rawUnit = match[2].toLowerCase();
  const restName = match[3].trim();

  let normalizedUnit = fallbackUnit;
  if (rawUnit === 'kg') normalizedUnit = 'kg';
  else if (rawUnit === 'g') normalizedUnit = 'g';
  else if (rawUnit === 'l') normalizedUnit = 'L';
  else if (rawUnit === 'cl') normalizedUnit = 'cl';
  else if (rawUnit === 'ml') normalizedUnit = 'ml';
  else if (rawUnit.startsWith('pk') || rawUnit.startsWith('pack') || rawUnit === 'pakken') {
    normalizedUnit = 'pk';
  } else if (
    rawUnit.startsWith('bte') ||
    rawUnit.startsWith('bo') ||
    rawUnit === 'doos' ||
    rawUnit === 'dozen'
  ) {
    normalizedUnit = 'bte';
  } else if (
    rawUnit === 't' ||
    rawUnit.startsWith('tranche') ||
    rawUnit === 's' ||
    rawUnit.startsWith('sneetje') ||
    rawUnit === 'sl' ||
    rawUnit.startsWith('slice')
  ) {
    normalizedUnit = 't';
  } else if (
    rawUnit === 'st' ||
    rawUnit.startsWith('stuk') ||
    rawUnit.startsWith('p')
  ) {
    normalizedUnit = 'p';
  }

  const capitalizedName = restName.charAt(0).toUpperCase() + restName.slice(1);

  return {
    name: capitalizedName,
    quantity: parsedNum > 0 ? parsedNum : getUnitConfig(normalizedUnit).min,
    unit: normalizedUnit,
  };
}