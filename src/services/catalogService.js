import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';

const STOP_EQUIVALENTS = {
  aux: 'au',
  des: 'de',
  du: 'de',
  les: 'le',
  la: 'le',
  une: 'un',
};

/**
 * Normalise une chaîne pour la recherche et le dédoublonnage :
 * minuscules, sans accents, œ -> oe, ponctuation -> espace.
 */
export function normalizeCatalogText(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’\-_,.;:()[\]/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalisation symétrique des pluriels courants (FR / NL / EN) pour que
 * "pains aux laits" corresponde exactement à "pain au lait".
 */
export function stemCatalogToken(token = '') {
  const clean = String(token || '').trim();
  if (!clean) return '';
  if (STOP_EQUIVALENTS[clean]) return STOP_EQUIVALENTS[clean];
  if (clean.length <= 3) return clean;

  if (clean.endsWith('eaux') && clean.length >= 5) {
    return clean.slice(0, -1); // poireaux -> poireau
  }
  if (clean.endsWith('oux') && clean.length >= 5) {
    return clean.slice(0, -1); // choux -> chou
  }
  if (clean.endsWith('ies') && clean.length >= 5) {
    return `${clean.slice(0, -3)}y`; // berries -> berry
  }
  if (clean.endsWith('s') || clean.endsWith('x')) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function tokenizeCatalogText(str = '') {
  const norm = normalizeCatalogText(str);
  if (!norm) return [];
  return norm.split(' ').map(stemCatalogToken).filter(Boolean);
}

export function canonicalCatalogKey(str = '') {
  return tokenizeCatalogText(str).join(' ');
}

export function sanitizeBarcode(barcode = '') {
  return String(barcode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
}

export function buildBarcodeCatalogId(barcode) {
  const clean = sanitizeBarcode(barcode);
  return clean ? `barcode_${clean}` : null;
}

export function buildManualCatalogId(name) {
  const slug = normalizeCatalogText(name)
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 80);
  return slug ? `manual_${slug}` : null;
}

/**
 * Fusionne et dédoublonne une liste d'alias en ignorant ceux identiques au nom principal.
 */
export function mergeAliases(existingAliases = [], incomingAliases = [], primaryName = '') {
  const primaryKey = canonicalCatalogKey(primaryName);
  const seen = new Map();

  [...(Array.isArray(existingAliases) ? existingAliases : []), ...(Array.isArray(incomingAliases) ? incomingAliases : [])]
    .forEach((raw) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = canonicalCatalogKey(clean);
      if (!key || key === primaryKey) return;
      if (!seen.has(key)) {
        seen.set(key, clean);
      }
    });

  return Array.from(seen.values());
}

/**
 * Score une fiche catalogue vis-à-vis d'une saisie utilisateur.
 * Retourne 0 si aucune correspondance, sinon un score positif croissant.
 */
function scoreCandidateText(candidateRaw, queryNorm, queryTokens, queryCanonical) {
  const candNorm = normalizeCatalogText(candidateRaw);
  if (!candNorm) return 0;

  const candTokens = tokenizeCatalogText(candidateRaw);
  const candCanonical = candTokens.join(' ');

  if (candNorm === queryNorm || candCanonical === queryCanonical) {
    return 120;
  }
  if (candNorm.startsWith(queryNorm) || candCanonical.startsWith(queryCanonical)) {
    return 85;
  }

  // Tous les mots de la recherche doivent matcher un mot du candidat
  let allStartMatch = true;
  let allContainMatch = true;

  for (const qTok of queryTokens) {
    const startsHit = candTokens.some((cTok) => cTok.startsWith(qTok));
    if (!startsHit) {
      allStartMatch = false;
      const containsHit =
        qTok.length >= 3 && candTokens.some((cTok) => cTok.includes(qTok));
      if (!containsHit) {
        allContainMatch = false;
        break;
      }
    }
  }

  if (allStartMatch) return 65;
  if (allContainMatch) return 40;

  if (queryNorm.length >= 3 && candNorm.includes(queryNorm)) {
    return 30;
  }

  return 0;
}

/**
 * Recherche locale instantanée dans le catalogue mémoire.
 * Renvoie TOUTES les fiches correspondantes (nom ou alias), triées par pertinence.
 */
export function searchCatalogEntries(entries = [], rawQuery = '', { limit = 12 } = {}) {
  const queryNorm = normalizeCatalogText(rawQuery);
  if (queryNorm.length < 2 || !Array.isArray(entries) || entries.length === 0) {
    return [];
  }

  const queryTokens = tokenizeCatalogText(rawQuery);
  if (queryTokens.length === 0) return [];
  const queryCanonical = queryTokens.join(' ');

  const scored = [];

  for (const entry of entries) {
    if (!entry || !entry.name) continue;

    let bestTextScore = scoreCandidateText(
      entry.name,
      queryNorm,
      queryTokens,
      queryCanonical
    );
    let matchedAlias = null;

    const aliases = Array.isArray(entry.aliases) ? entry.aliases : [];
    for (const alias of aliases) {
      const aliasScore = scoreCandidateText(
        alias,
        queryNorm,
        queryTokens,
        queryCanonical
      );
      if (aliasScore > bestTextScore) {
        bestTextScore = aliasScore;
        matchedAlias = alias;
      }
    }

    if (bestTextScore <= 0) continue;

    const barcodeBonus = entry.barcode ? 5 : 0;
    const imageBonus = entry.image ? 3 : 0;
    const usageBonus = Math.min(Number(entry.useCount) || 0, 20) * 0.4;

    scored.push({
      entry,
      matchedAlias,
      score: bestTextScore + barcodeBonus + imageBonus + usageBonus,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.entry.updatedAtMs || 0) - (a.entry.updatedAtMs || 0);
  });

  return scored.slice(0, limit).map((row) => ({
    ...row.entry,
    _matchedAlias: row.matchedAlias,
  }));
}

/**
 * Trouve une correspondance exacte (après normalisation des pluriels/accents) sur le nom ou un alias.
 */
export function findExactCatalogMatches(entries = [], rawName = '') {
  const targetKey = canonicalCatalogKey(rawName);
  if (!targetKey || !Array.isArray(entries)) return [];

  return entries.filter((entry) => {
    if (!entry?.name) return false;
    if (canonicalCatalogKey(entry.name) === targetKey) return true;
    return (
      Array.isArray(entry.aliases) &&
      entry.aliases.some((alias) => canonicalCatalogKey(alias) === targetKey)
    );
  });
}

function getCatalogDocRef(uid, entryId) {
  return doc(db, 'users', uid, 'catalog', entryId);
}

export async function getCatalogEntryByBarcodeDoc(uid, barcode) {
  if (!uid) return null;
  const entryId = buildBarcodeCatalogId(barcode);
  if (!entryId) return null;
  const snap = await getDoc(getCatalogDocRef(uid, entryId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Enregistre ou met à jour une fiche catalogue (manuelle ou avec code-barres).
 * Préserve systématiquement `sourceDefaults` et enrichit `aliases[]` sans jamais en perdre.
 */
export async function upsertCatalogEntryDoc(uid, payload = {}) {
  if (!uid) return null;

  const cleanName = String(payload.name || '').trim();
  const cleanBarcode = sanitizeBarcode(payload.barcode || '');
  if (!cleanName && !cleanBarcode) return null;

  const entryId =
    payload.id ||
    (cleanBarcode
      ? buildBarcodeCatalogId(cleanBarcode)
      : buildManualCatalogId(cleanName));

  if (!entryId) return null;

  const ref = getCatalogDocRef(uid, entryId);
  const existingSnap = await getDoc(ref);
  const existing = existingSnap.exists() ? existingSnap.data() : null;
  const now = Date.now();

  const resolvedName = cleanName || existing?.name || '';
  const mergedAliases = mergeAliases(
    existing?.aliases || [],
    payload.aliases || [],
    resolvedName
  );

  // Ne remplace sourceDefaults que s'il est explicitement fourni et absent jusqu'ici
  const resolvedSourceDefaults =
    payload.sourceDefaults !== undefined
      ? payload.sourceDefaults
      : existing?.sourceDefaults || null;

  const hasImageProp = Object.prototype.hasOwnProperty.call(payload, 'image');

  const docData = {
    name: resolvedName,
    aliases: mergedAliases,
    barcode: cleanBarcode || existing?.barcode || null,
    brand:
      payload.brand !== undefined ? payload.brand || null : existing?.brand || null,
    image: hasImageProp ? payload.image || null : existing?.image || null,
    unit: payload.unit || existing?.unit || 'p',
    unitWeight:
      payload.unitWeight !== undefined
        ? payload.unitWeight ?? null
        : existing?.unitWeight ?? null,
    unitWeightType:
      payload.unitWeightType !== undefined
        ? payload.unitWeightType || null
        : existing?.unitWeightType || null,
    category: payload.category || existing?.category || 'Autres',
    source: payload.source || existing?.source || (cleanBarcode ? 'scan' : 'manual'),
    sourceDefaults: resolvedSourceDefaults,
    useCount: (existing?.useCount || 0) + (payload.incrementUse ? 1 : 0),
    createdAtMs: existing?.createdAtMs || now,
    updatedAtMs: now,
  };

  await setDoc(ref, docData, { merge: true });
  return { id: entryId, ...docData };
}

/**
 * Association intelligente d'un code-barres depuis un article manuel :
 * - Si ce code-barres existe déjà dans le catalogue, n'écrase rien et ajoute uniquement
 *   le libellé saisi (alias) aux termes de recherche de la fiche existante.
 * - Sinon, crée la nouvelle fiche code-barres avec `sourceDefaults` figé et les alias.
 */
export async function linkBarcodeInCatalogDoc(
  uid,
  {
    barcode,
    typedAlias = '',
    chosenName = '',
    officialData = null,
    category = 'Autres',
    unit = 'p',
    image = null,
  }
) {
  if (!uid) return null;
  const cleanBarcode = sanitizeBarcode(barcode);
  if (!cleanBarcode) return null;

  const entryId = buildBarcodeCatalogId(cleanBarcode);
  const ref = getCatalogDocRef(uid, entryId);
  const existingSnap = await getDoc(ref);
  const now = Date.now();

  if (existingSnap.exists()) {
    const existing = existingSnap.data();
    const nextAliases = mergeAliases(
      existing.aliases || [],
      [typedAlias, officialData?.name],
      existing.name
    );
    await updateDoc(ref, {
      aliases: nextAliases,
      useCount: (existing.useCount || 0) + 1,
      updatedAtMs: now,
    });
    return {
      status: 'alias_added_to_existing',
      entry: {
        id: entryId,
        ...existing,
        aliases: nextAliases,
        updatedAtMs: now,
      },
    };
  }

  const finalName = String(chosenName || officialData?.name || typedAlias || '').trim();
  const sourceDefaults = officialData?.name
    ? {
        name: String(officialData.name).trim(),
        brand: officialData.brand || null,
        image: officialData.image || null,
        category: officialData.category || category || 'Autres',
        source: officialData.source || 'scan',
      }
    : null;

  const aliases = mergeAliases(
    [],
    [typedAlias, officialData?.name],
    finalName
  );

  const created = await upsertCatalogEntryDoc(uid, {
    id: entryId,
    name: finalName,
    aliases,
    barcode: cleanBarcode,
    brand: officialData?.brand || null,
    image: image !== undefined ? image : officialData?.image || null,
    unit: unit || 'p',
    unitWeight: officialData?.unitWeight ?? null,
    unitWeightType: officialData?.unitWeightType || null,
    category: category || officialData?.category || 'Autres',
    source: officialData?.source || 'scan',
    sourceDefaults,
    incrementUse: true,
  });

  return {
    status: 'created',
    entry: created,
  };
}

/**
 * Réinitialise une fiche code-barres sur ses données API d'origine (`sourceDefaults`)
 * tout en conservant ses alias de recherche. Ne fait rien sur une fiche manuelle sans code-barres.
 */
export async function resetCatalogEntryToSourceDefaultsDoc(
  uid,
  barcode,
  freshDefaults = null
) {
  if (!uid) return null;
  const entryId = buildBarcodeCatalogId(barcode);
  if (!entryId) return null;

  const ref = getCatalogDocRef(uid, entryId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  const existing = snap.data();
  const baseline = freshDefaults || existing.sourceDefaults;
  if (!baseline || !baseline.name) return null;

  const preservedAliases = mergeAliases(
    existing.aliases || [],
    [existing.name],
    baseline.name
  );

  const updates = {
    name: baseline.name,
    brand: baseline.brand ?? existing.brand ?? null,
    image: baseline.image ?? null,
    category: baseline.category || existing.category || 'Autres',
    source: baseline.source || existing.source || 'scan',
    sourceDefaults: baseline,
    aliases: preservedAliases,
    updatedAtMs: Date.now(),
  };

  await updateDoc(ref, updates);
  return { id: entryId, ...existing, ...updates };
}

/**
 * Vérifie si une fiche code-barres a été modifiée par rapport à `sourceDefaults`.
 */
export function hasCatalogDeviatedFromSourceDefaults(itemOrEntry) {
  if (!itemOrEntry?.barcode) return false;
  const defaults = itemOrEntry.sourceDefaults;
  if (!defaults) return true; // Ancien article scanné avant sourceDefaults : reset reste autorisé

  const nameChanged =
    normalizeCatalogText(itemOrEntry.name) !== normalizeCatalogText(defaults.name);
  const imageChanged = (itemOrEntry.image || null) !== (defaults.image || null);
  const catChanged =
    defaults.category && itemOrEntry.category && itemOrEntry.category !== defaults.category;

  return Boolean(nameChanged || imageChanged || catChanged);
}

export async function deleteCatalogEntryDoc(uid, entryId) {
  if (!uid || !entryId) return;
  await deleteDoc(getCatalogDocRef(uid, entryId));
}

/**
 * Importe en douceur des articles enrichis d'une liste partagée dans le catalogue d'un membre Pro,
 * sans jamais écraser ses préférences déjà existantes (ajout d'alias uniquement si le code-barres existe).
 */
export async function importSharedItemsToCatalogDoc(
  uid,
  listItems = [],
  existingCatalogEntries = []
) {
  if (!uid || !Array.isArray(listItems) || listItems.length === 0) return 0;

  const byId = new Map(existingCatalogEntries.map((e) => [e.id, e]));
  const batch = writeBatch(db);
  let writeCount = 0;
  const now = Date.now();

  for (const item of listItems) {
    if (!item?.name) continue;
    const cleanBarcode = sanitizeBarcode(item.barcode || '');
    const hasRichManualData = Boolean(
      !cleanBarcode &&
        (item.image || (item.unit && item.unit !== 'p') || (Array.isArray(item.aliases) && item.aliases.length > 0))
    );

    if (!cleanBarcode && !hasRichManualData) continue;

    const entryId = cleanBarcode
      ? buildBarcodeCatalogId(cleanBarcode)
      : buildManualCatalogId(item.name);
    if (!entryId) continue;

    const existing = byId.get(entryId);
    const ref = getCatalogDocRef(uid, entryId);

    if (!existing) {
      const entryData = {
        name: String(item.name).trim(),
        aliases: mergeAliases([], item.aliases || [], item.name),
        barcode: cleanBarcode || null,
        brand: item.brand || null,
        image: item.image || null,
        unit: item.unit || 'p',
        unitWeight: item.unitWeight ?? null,
        unitWeightType: item.unitWeightType || null,
        category: item.category || 'Autres',
        source: item.source || (cleanBarcode ? 'scan' : 'manual'),
        sourceDefaults: item.sourceDefaults || null,
        useCount: 1,
        createdAtMs: now,
        updatedAtMs: now,
      };
      batch.set(ref, entryData, { merge: true });
      byId.set(entryId, { id: entryId, ...entryData });
      writeCount += 1;
    } else {
      const mergedAliases = mergeAliases(
        existing.aliases || [],
        [item.name, ...(item.aliases || [])],
        existing.name
      );
      if (mergedAliases.length > (existing.aliases?.length || 0)) {
        batch.update(ref, {
          aliases: mergedAliases,
          updatedAtMs: now,
        });
        existing.aliases = mergedAliases;
        writeCount += 1;
      }
    }
  }

  if (writeCount > 0) {
    await batch.commit();
  }
  return writeCount;
}