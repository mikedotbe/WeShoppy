import { roundQuantity } from '../constants/units';

const GEMINI_API_KEY = ''; // Optionnel : colle ta clé Google AI Studio ici pour le secours IA

// Cache mémoire pour que les conversions répétées soient instantanées (0 ms)
const estimationCache = new Map();

const WEIGHT_TO_G = { kg: 1000, g: 1 };
const VOLUME_TO_ML = { L: 1000, cl: 10, ml: 1 };

export function isWeightUnit(u) {
  return u === 'kg' || u === 'g';
}

export function isVolumeUnit(u) {
  return u === 'L' || u === 'cl' || u === 'ml';
}

// 1. Conversion mathématique exacte (0 ms) entre unités compatibles
export function convertCompatibleUnits(qty, fromUnit, toUnit) {
  if (fromUnit === toUnit) return roundQuantity(qty);

  // Conversion 1 pour 1 entre pièce (p) et boîte (bte)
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

  return null;
}

// Extrait le poids/volume unitaire d'un objet produit OpenFoodFacts (ex: 250 g, 1.5 L, 6 x 33 cl)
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

  // Fallback sur la chaîne texte "quantity" (ex: "250 g", "6 x 1,5 L")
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

// Fetch avec timeout court pour ne jamais ralentir l'utilisateur en rayon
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

// 2. Recherche rapide sur OpenFoodFacts Belgique pour déduire le conditionnement standard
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

    // On retient le conditionnement le plus fréquent parmi les 6 premiers résultats belges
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

// 3. Secours IA Gemini Flash (ultra-rapide, uniquement si OpenFoodFacts n'a rien trouvé)
async function queryGeminiStandardSize(productName, targetUnit) {
  if (!GEMINI_API_KEY) return null;

  try {
    const prompt =
      `Produit alimentaire en Belgique : "${productName}". ` +
      `Quel est le poids ou volume net standard d'une seule unité commerciale (1 pièce/pack) en "${targetUnit}" ? ` +
      `Réponds UNIQUEMENT en JSON strict sous la forme {"amount": nombre, "unit": "${targetUnit}"} sans texte autour.`;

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
    const jsonMatch = rawStrMatch(rawText);
    if (!jsonMatch || !(jsonMatch.amount > 0)) return null;

    return {
      amount: roundQuantity(jsonMatch.amount),
      unit: jsonMatch.unit || targetUnit,
      source: 'IA',
    };
  } catch (err) {
    return null;
  }
}

function rawStrMatch(text) {
  try {
    const clean = text.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch {
    return null;
  }
}

// Fonction principale appelée par PickQuantityModal
export async function estimateUnitConversion({
  productName,
  currentQty,
  fromUnit,
  toUnit,
  knownUnitWeight = null, // { amount, unit } enregistré lors d'un scan code-barres
}) {
  // Cas A : Unités compatibles (kg <-> g, L <-> cl <-> ml) => calcul exact instantané
  const direct = convertCompatibleUnits(currentQty, fromUnit, toUnit);
  if (direct !== null) {
    return {
      convertedQty: direct,
      unitBaseAmount: null,
      source: 'exact',
    };
  }

  // Cas B : On convertit depuis p/pk/bte vers g/kg/ml/cl/L (ou l'inverse)
  const targetIsMeasure = isWeightUnit(toUnit) || isVolumeUnit(toUnit);
  const fromIsMeasure = isWeightUnit(fromUnit) || isVolumeUnit(fromUnit);
  if (!targetIsMeasure && !fromIsMeasure) return null;

  // 1) Si le produit a été scanné, on a déjà son poids/volume net exact en base !
  let baseUnitInfo = knownUnitWeight;

  // 2) Sinon, on cherche dans le cache mémoire, puis OpenFoodFacts BE, puis IA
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

  // Conversion du poids unitaire connu vers l'unité demandée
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

  // Conversion inverse (ex: 500 g de beurre -> 2 p)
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