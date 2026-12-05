import { t } from '../i18n/translations';

export const UNIT_OPTIONS = [
  { id: 'p', labelKey: 'unitPiece', step: 1, min: 1 },
  { id: 'pk', labelKey: 'unitPack', step: 1, min: 1 },
  { id: 'bte', labelKey: 'unitBox', step: 1, min: 1 },
  { id: 'kg', labelKey: 'unitKilogram', step: 0.5, min: 0.5 },
  { id: 'g', labelKey: 'unitGram', step: 50, min: 50 },
  { id: 'L', labelKey: 'unitLiter', step: 0.5, min: 0.5 },
  { id: 'cl', labelKey: 'unitCentiliter', step: 1, min: 1 },
  { id: 'ml', labelKey: 'unitMilliliter', step: 50, min: 50 },
];

export function getUnitConfig(unitId = 'p') {
  return UNIT_OPTIONS.find((u) => u.id === unitId) || UNIT_OPTIONS[0];
}

export function getUnitLabel(unitId = 'p', lang = 'en') {
  const unitCfg = getUnitConfig(unitId);
  return t(lang, unitCfg.labelKey);
}

// Avoid JavaScript floating-point precision artifacts (e.g., 0.5 + 0.5 + 0.5)
export function roundQuantity(val) {
  return Math.round(val * 100) / 100;
}

export function formatQuantityWithUnit(qty = 1, unit = 'p') {
  const cleanQty = roundQuantity(qty);
  if (unit === 'p' && cleanQty === 1) return '1';
  return `${cleanQty} ${unit}`;
}

// Automatically extract quantity and unit when typed at the start (e.g., "2 kg apples", "500 g butter")
export function parseQuickQuantityAndUnit(rawText = '', fallbackUnit = 'p') {
  const trimmed = rawText.trim();
  const regex =
    /^(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml|pk|packs?|bte|bo[iî]tes?|box(?:es)?|p|pi[eè]ces?|pcs?)\b\s*(.+)$/i;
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
  else if (rawUnit.startsWith('pk') || rawUnit.startsWith('pack')) normalizedUnit = 'pk';
  else if (rawUnit.startsWith('bte') || rawUnit.startsWith('bo')) normalizedUnit = 'bte';
  else if (rawUnit.startsWith('p')) normalizedUnit = 'p';

  const capitalizedName = restName.charAt(0).toUpperCase() + restName.slice(1);

  return {
    name: capitalizedName,
    quantity: parsedNum > 0 ? parsedNum : getUnitConfig(normalizedUnit).min,
    unit: normalizedUnit,
  };
}