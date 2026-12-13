export function roundCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function formatEuroPrice(amount, locale = 'fr-BE') {
  const safeAmount = roundCurrency(amount);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function getBofrostItemUnitPrice(item = {}) {
  const candidate = item.unitPrice ?? item.price ?? null;
  if (candidate === null || candidate === undefined || candidate === '') {
    return null;
  }
  const num = typeof candidate === 'string'
    ? Number.parseFloat(candidate.replace(',', '.').replace(/[^\d.-]/g, ''))
    : Number(candidate);

  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return roundCurrency(num);
}

export function getBofrostItemQuantity(item = {}) {
  const rawQty = Number(item.quantity);
  if (!Number.isFinite(rawQty) || rawQty < 0) {
    return 0;
  }
  return Math.floor(rawQty);
}

export function getBofrostLineTotal(item = {}) {
  const unitPrice = getBofrostItemUnitPrice(item);
  if (unitPrice === null) return null;
  const qty = getBofrostItemQuantity(item);
  return roundCurrency(unitPrice * qty);
}

/**
 * Calcule les totaux d'une liste bofrost* (conditionnement en pièces: unit === 'p').
 * @param {Array<Object>} items
 */
export function computeBofrostTotals(items = []) {
  const list = Array.isArray(items) ? items : [];

  let totalAmount = 0;
  let remainingAmount = 0;
  let checkedAmount = 0;
  let totalPieces = 0;
  let remainingPieces = 0;
  let checkedPieces = 0;
  let missingPriceCount = 0;
  const missingPriceItems = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;

    // Tous les articles bofrost sont comptabilisés en pièces ('p')
    const qty = getBofrostItemQuantity(item);
    const unitPrice = getBofrostItemUnitPrice(item);
    const isChecked = Boolean(item.checked);

    totalPieces += qty;
    if (isChecked) {
      checkedPieces += qty;
    } else {
      remainingPieces += qty;
    }

    if (unitPrice === null) {
      missingPriceCount += 1;
      missingPriceItems.push(item);
      continue;
    }

    const lineTotal = roundCurrency(unitPrice * qty);
    totalAmount = roundCurrency(totalAmount + lineTotal);

    if (isChecked) {
      checkedAmount = roundCurrency(checkedAmount + lineTotal);
    } else {
      remainingAmount = roundCurrency(remainingAmount + lineTotal);
    }
  }

  return {
    totalAmount,
    remainingAmount,
    checkedAmount,
    totalPieces,
    remainingPieces,
    checkedPieces,
    missingPriceCount,
    missingPriceItems,
    itemCount: list.length,
  };
}