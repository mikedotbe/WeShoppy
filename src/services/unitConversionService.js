import { roundQuantity } from '../constants/units';

const GEMINI_API_KEY = ''; // Optional: paste your Google AI Studio API key here for AI fallback

// In-memory cache so repeated conversions resolve instantly (0 ms)
const estimationCache = new Map();

const WEIGHT_TO_G = { kg: 1000, g: 1 };
const VOLUME_TO_ML = { L: 1000, cl: 10, ml: 1 };
const LENGTH_TO_CM = { m: 100, cm: 1 };

export function isWeightUnit(u) {
  return u === 'kg' || u === 'g';
}

export function isVolumeUnit(u) {
  return u === 'L' || u === 'cl' || u === 'ml';
}

export function isLengthUnit(u) {
  return u === 'm' || u === 'cm';
}

// 1. Exact mathematical conversion (0 ms) between compatible units
export function convertCompatibleUnits(qty, fromUnit, toUnit) {
  if (fromUnit === toUnit) return roundQuantity(qty);

  // 1-to-1 conversion between piece (p) and box (bte)
  if (
    (fromUnit === 'p' && toUnit === 'bte') ||
    (fromUnit === 'bte' && toUnit === 'p')
  ) {
    return roundQuantity(qty);
  }

  if (isWeightUnit(fromUnit) && isWeightUnit(toUnit)) {
    const inGrams = qty * WEIGHT_TO_G[fromUnit];
    return roundQuantity(inGrams / WEIGHT_TO_G[toUnit]);
  }

  if (isVolumeUnit(fromUnit) && isVolumeUnit(toUnit)) {
    const inMl = qty * VOLUME_TO_ML[fromUnit];
    return roundQuantity(inMl / VOLUME_TO_ML[toUnit]);
  }

  if (isLengthUnit(fromUnit) && isLengthUnit(toUnit)) {
    const inCm = qty * LENGTH_TO_CM[fromUnit];
    return roundQuantity(inCm / LENGTH_TO_CM[toUnit]);
  }

  return null;
}

// Extract unit net weight/volume from an OpenFoodFacts product object (e.g., 250 g, 1.5 L, 6 x 33 cl)
export function extractOpenFoodFactsNetWeight(product) {
  if (!product) return null;

  const qVal = parseFloat(product.product_quantity);
  const qUnitRaw = (product.product_quantity_unit || '').toLowerCase().trim();

  if (!isNaN(qVal) && qVal > 0 && qUnitRaw) {
    if (qUnitRaw === 'g' || qUnitRaw === 'gr') return { amount: qVal, unit: 'g' };
    if (qUnitRaw === 'kg') return { amount: qVal, unit: 'kg' };
    if (qUnitRaw === 'ml') return { amount: qVal, unit: 'ml' };
    if (qUnitRaw === 'cl') return { amount: qVal, unit: 'cl' };
    if (qUnitRaw === 'l') return { amount: qVal, unit: 'L' };
  }

  // Fallback on the raw "quantity" string (e.g., "250 g", "6 x 1.5 L")
  const rawStr = (product.quantity || '').trim();
  const multiMatch = rawStr.match(/(\d+)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|l|cl|ml)\b/i);
  if (multiMatch) {
    const count = parseInt(multiMatch[1], 10);
    const single = parseFloat(multiMatch[2].replace(',', '.'));
    const u = normalizeUnitToken(multiMatch[3]);
    if (u && count > 0 && single > 0) {
      return { amount: roundQuantity(count * single), unit: u };
    }
  }

  const singleMatch = rawStr.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|l|cl|ml)\b/i);
  if (singleMatch) {
    const val = parseFloat(singleMatch[1].replace(',', '.'));
    const u = normalizeUnitToken(singleMatch[2]);
    if (u && val > 0) {
      return { amount: roundQuantity(val), unit: u };
    }
  }

  return null;
}

function normalizeUnitToken(raw) {
  const lower = raw.toLowerCase();
  if (lower === 'kg') return 'kg';
  if (lower === 'g' || lower === 'gr') return 'g';
  if (lower === 'l') return 'L';
  if (lower === 'cl') return 'cl';
  if (lower === 'ml') return 'ml';
  return null;
}

// Fetch with short timeout so the user is never slowed down in the store aisle
async function fetchWithTimeout(url, options = {}, timeoutMs = 1800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// 2. Fast lookup on OpenFoodFacts Belgium to infer standard retail packaging size
async function queryOpenFoodFactsStandardSize(productName) {
  try {
    const url =
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(productName)}` +
      `&countries_tags_en=belgium&search_simple=1&action=process&json=1&page_size=6` +
      `&fields=product_quantity,product_quantity_unit,quantity`;

    const res = await fetchWithTimeout(url, {}, 1600);
    if (!res.ok) return null;
    const json = await res.json();
    const products = Array.isArray(json.products) ? json.products : [];

    const extracted = products
      .map(extractOpenFoodFactsNetWeight)
      .filter(Boolean);

    if (extracted.length === 0) return null;

    // Keep the most frequent packaging size among the top 6 Belgian results
    const freqMap = new Map();
    extracted.forEach((entry) => {
      const key = `${entry.amount}_${entry.unit}`;
      freqMap.set(key, { entry, count: (freqMap.get(key)?.count || 0) + 1 });
    });

    let best = null;
    freqMap.forEach((val) => {
      if (!best || val.count > best.count) best = val;
    });

    return best ? { ...best.entry, source: 'OpenFoodFacts' } : null;
  } catch (err) {
    return null;
  }
}

// 3. Gemini Flash AI fallback (ultra-fast, triggered only if OpenFoodFacts returns nothing)
async function queryGeminiStandardSize(productName, targetUnit) {
  if (!GEMINI_API_KEY) return null;

  try {
    const prompt =
      `Grocery product sold in Belgium: "${productName}". ` +
      `What is the standard net weight or volume of a single retail unit (1 piece/pack) in "${targetUnit}"? ` +
      `Reply ONLY with strict JSON in the format {"amount": number, "unit": "${targetUnit}"} and no surrounding text.`;

    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 60,
          },
        }),
      },
      1800
    );

    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = parseJsonResponse(rawText);
    if (!jsonMatch || !(jsonMatch.amount > 0)) return null;

    return {
      amount: roundQuantity(jsonMatch.amount),
      unit: jsonMatch.unit || targetUnit,
      source: 'AI',
    };
  } catch (err) {
    return null;
  }
}

function parseJsonResponse(text) {
  try {
    const clean = text.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch {
    return null;
  }
}

// Main entry point called by PickQuantityModal
export async function estimateUnitConversion({
  productName,
  currentQty,
  fromUnit,
  toUnit,
  knownUnitWeight = null, // { amount, unit } saved from a barcode scan
}) {
  // Case A: Compatible units (kg <-> g, L <-> cl <-> ml) => instant exact calculation
  const direct = convertCompatibleUnits(currentQty, fromUnit, toUnit);
  if (direct !== null) {
    return {
      convertedQty: direct,
      unitBaseAmount: null,
      source: 'exact',
    };
  }

  // Case B: Converting between p/pk/bte and g/kg/ml/cl/L (or vice versa)
  const targetIsMeasure = isWeightUnit(toUnit) || isVolumeUnit(toUnit);
  const fromIsMeasure = isWeightUnit(fromUnit) || isVolumeUnit(fromUnit);
  if (!targetIsMeasure && !fromIsMeasure) return null;

  // 1) If the item was scanned, we already have its exact net weight/volume stored
  let baseUnitInfo = knownUnitWeight;

  // 2) Otherwise check in-memory cache, then OpenFoodFacts BE, then AI
  if (!baseUnitInfo && productName) {
    const cacheKey = productName.trim().toLowerCase();
    if (estimationCache.has(cacheKey)) {
      baseUnitInfo = estimationCache.get(cacheKey);
    } else {
      baseUnitInfo = await queryOpenFoodFactsStandardSize(productName);
      if (!baseUnitInfo && targetIsMeasure) {
        baseUnitInfo = await queryGeminiStandardSize(productName, toUnit);
      }
      if (baseUnitInfo) {
        estimationCache.set(cacheKey, baseUnitInfo);
      }
    }
  }

  if (!baseUnitInfo) return null;

  // Convert known unit weight/volume to target unit
  if (targetIsMeasure) {
    const singleInTarget = convertCompatibleUnits(
      baseUnitInfo.amount,
      baseUnitInfo.unit,
      toUnit
    );
    if (singleInTarget === null) return null;

    return {
      convertedQty: roundQuantity(currentQty * singleInTarget),
      unitBaseAmount: singleInTarget,
      source: baseUnitInfo.source || 'OpenFoodFacts',
    };
  }

  // Reverse conversion (e.g., 500 g butter -> 2 p)
  if (fromIsMeasure) {
    const singleInFrom = convertCompatibleUnits(
      baseUnitInfo.amount,
      baseUnitInfo.unit,
      fromUnit
    );
    if (!singleInFrom || singleInFrom <= 0) return null;

    const pieces = Math.max(1, Math.round(currentQty / singleInFrom));
    return {
      convertedQty: pieces,
      unitBaseAmount: singleInFrom,
      source: baseUnitInfo.source || 'OpenFoodFacts',
    };
  }

  return null;
}