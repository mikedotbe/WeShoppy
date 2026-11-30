export const UNIT_OPTIONS = [
  { id: 'p', label: 'Pièce (p)', step: 1, min: 1 },
  { id: 'pk', label: 'Pack (pk)', step: 1, min: 1 },
  { id: 'bte', label: 'Boîte (bte)', step: 1, min: 1 },
  { id: 'kg', label: 'Kilogramme (kg)', step: 0.5, min: 0.5 },
  { id: 'g', label: 'Gramme (g)', step: 50, min: 50 },
  { id: 'L', label: 'Litre (L)', step: 0.5, min: 0.5 },
  { id: 'cl', label: 'Centilitre (cl)', step: 1, min: 1 },
  { id: 'ml', label: 'Millilitre (ml)', step: 50, min: 50 },
];

export function getUnitConfig(unitId = 'p') {
  return UNIT_OPTIONS.find((u) => u.id === unitId) || UNIT_OPTIONS[0];
}

// Évite les erreurs de flottants JavaScript (ex: 0.5 + 0.5 + 0.5)
export function roundQuantity(val) {
  return Math.round(val * 100) / 100;
}

export function formatQuantityWithUnit(qty = 1, unit = 'p') {
  const cleanQty = roundQuantity(qty);
  if (unit === 'p' && cleanQty === 1) return '1';
  return `${cleanQty} ${unit}`;
}

// Extrait automatiquement quantité + unité si tapé au début (ex: "2 kg pommes", "500 g beurre", "3 pk lait")
export function parseQuickQuantityAndUnit(rawText = '', fallbackUnit = 'p') {
  const trimmed = rawText.trim();
  const regex = /^(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml|pk|packs?|bte|bo[iî]tes?|p|pi[eè]ces?)\b\s*(.+)$/i;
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