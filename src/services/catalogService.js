import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import {
  getStoreDomainType,
  isIsolatedDomainType,
  isStoreDomainLocked,
  normalizeStoreId,
} from '../constants/stores';
import {
  DIY_CATEGORY_IDS,
  TECH_CATEGORY_IDS,
  normalizeCategoryId,
} from '../constants/categories';

export const CATALOG_MIN_SEARCH_LENGTH = 3;
export const DEFAULT_CATALOG_DATASET_ID = 'default_test_set';

const STOP_EQUIVALENTS = {
  aux: 'au',
  des: 'de',
  du: 'de',
  les: 'le',
  la: 'le',
  une: 'un',
};

// Préserve strictement les conditionnements et formats (ex: x12, 50cl, 500g, 1l, 6p, 2m, 50cm)
const PACKAGING_TOKEN_RE = /^(?:x\d+|\d+(?:[.,]\d+)?(?:g|gr|kg|ml|cl|dl|l|cm|m|p|pc|pcs|x\d+)?)$/i;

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

export function stemCatalogToken(token = '') {
  const clean = String(token || '').trim();
  if (!clean) return '';

  if (PACKAGING_TOKEN_RE.test(clean) || /\d/.test(clean)) {
    return clean;
  }

  if (STOP_EQUIVALENTS[clean]) return STOP_EQUIVALENTS[clean];
  if (clean.length <= 3) return clean;

  if (clean.endsWith('eaux') && clean.length >= 5) {
    return clean.slice(0, -1);
  }
  if (clean.endsWith('oux') && clean.length >= 5) {
    return clean.slice(0, -1);
  }
  if (clean.endsWith('ies') && clean.length >= 5) {
    return `${clean.slice(0, -3)}y`;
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

export function isSuspectCatalogBarcode(barcode = '') {
  const clean = sanitizeBarcode(barcode);
  if (!clean) return false;
  if (clean.length > 14) return true;
  if (!/^\d+$/.test(clean) && clean.length > 10) return true;
  return false;
}

// Stratégie d'IDs Firestore conservée (identifiants générés par l'application)
export function buildBarcodeCatalogId(barcode) {
  const clean = sanitizeBarcode(barcode);
  return clean ? `barcode_${clean}` : null;
}

export function buildManualCatalogId(name) {
  const slug = canonicalCatalogKey(name)
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 80);
  return slug ? `manual_${slug}` : null;
}

export function mergeAliases(existingAliases = [], incomingAliases = [], primaryName = '') {
  const primaryKey = canonicalCatalogKey(primaryName);
  const seen = new Map();

  [
    ...(Array.isArray(existingAliases) ? existingAliases : []),
    ...(Array.isArray(incomingAliases) ? incomingAliases : []),
  ].forEach((raw) => {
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

  let allStartMatch = true;
  let allContainMatch = true;

  for (const qTok of queryTokens) {
    const startsHit = candTokens.some((cTok) => cTok.startsWith(qTok));
    if (!startsHit) {
      allStartMatch = false;
      const containsHit =
        qTok.length >= CATALOG_MIN_SEARCH_LENGTH &&
        candTokens.some((cTok) => cTok.includes(qTok));
      if (!containsHit) {
        allContainMatch = false;
        break;
      }
    }
  }

  if (allStartMatch) return 65;
  if (allContainMatch) return 40;

  if (queryNorm.length >= CATALOG_MIN_SEARCH_LENGTH && candNorm.includes(queryNorm)) {
    return 30;
  }

  return 0;
}

export function mergeOriginStoreIds(existingIds = [], incomingIds = []) {
  const seen = new Set();
  const merged = [];
  const all = [
    ...(Array.isArray(existingIds) ? existingIds : []),
    ...(Array.isArray(incomingIds) ? incomingIds : [incomingIds]),
  ];
  all.forEach((raw) => {
    const clean = normalizeStoreId(raw);
    if (!clean || clean === 'xtra' || seen.has(clean)) return;
    seen.add(clean);
    merged.push(clean);
  });
  return merged;
}

export function resolveCatalogEntryPrimaryType({
  explicitType = null,
  source = null,
  storeId = null,
  fallbackType = null,
} = {}) {
  const cleanSource = String(source || '').trim().toLowerCase();
  if (cleanSource === 'club' || cleanSource === 'ol' || cleanSource === 'bnf') {
    return 'library';
  }
  if (cleanSource === 'bofrost') {
    return 'bofrost';
  }
  if (cleanSource === 'act' || cleanSource === 'action') {
    return 'action';
  }
  if (cleanSource === 'vdb' || cleanSource === 'cbl') {
    return 'tech';
  }
  if (cleanSource === 'hub' || cleanSource === 'geo' || cleanSource === 'mrb') {
    return 'diy';
  }
  if (explicitType && String(explicitType).trim()) {
    return String(explicitType).trim().toLowerCase();
  }
  const storeType = getStoreDomainType(storeId);
  if (storeType) return storeType;
  if (fallbackType && String(fallbackType).trim()) {
    return String(fallbackType).trim().toLowerCase();
  }
  return null;
}

const GROCERY_CATEGORY_IDS = new Set([
  'catFruitsVeg',
  'catDairyEggs',
  'catMeat',
  'catFish',
  'catDeli',
  'catBakery',
  'catPantry',
  'catBeverages',
  'catHousehold',
]);

export function getEffectiveEntryDomain(entry) {
  if (!entry) return null;
  if (entry.primaryType && String(entry.primaryType).trim()) {
    return String(entry.primaryType).trim().toLowerCase();
  }
  const sourceType = resolveCatalogEntryPrimaryType({ source: entry.source });
  if (sourceType) return sourceType;

  // Rétrocompatibilité des anciennes fiches mémorisées sans primaryType :
  // inférence depuis les sources supermarché ou rayons alimentaires/livres
  const cleanSource = String(entry.source || '').trim().toLowerCase();
  if (
    cleanSource === 'cag' ||
    cleanSource === 'cbe' ||
    cleanSource === 'cfr' ||
    cleanSource === 'del' ||
    cleanSource === 'off'
  ) {
    return 'grocery';
  }

  const origins = Array.isArray(entry.originStoreIds) ? entry.originStoreIds : [];
  if (origins.length > 0) {
    const types = Array.from(
      new Set(origins.map((id) => getStoreDomainType(id)).filter(Boolean))
    );
    if (types.length === 1) return types[0];
  }

  if (entry.category) {
    const normCat = normalizeCategoryId(entry.category);
    if (normCat === 'catBook') return 'library';
    if (TECH_CATEGORY_IDS.has(normCat)) return 'tech';
    if (DIY_CATEGORY_IDS.has(normCat)) return 'diy';
    if (GROCERY_CATEGORY_IDS.has(normCat)) return 'grocery';
  }

  return null;
}

export function searchCatalogEntries(
  entries = [],
  rawQuery = '',
  {
    limit = 12,
    activePrimaryType = null,
    activeSecondaryTypes = [],
    activeStoreId = null,
  } = {}
) {
  const queryNorm = normalizeCatalogText(rawQuery);
  if (
    queryNorm.length < CATALOG_MIN_SEARCH_LENGTH ||
    !Array.isArray(entries) ||
    entries.length === 0
  ) {
    return [];
  }

  const queryTokens = tokenizeCatalogText(rawQuery);
  if (queryTokens.length === 0) return [];
  const queryCanonical = queryTokens.join(' ');

  const cleanActivePrimary = activePrimaryType
    ? String(activePrimaryType).trim().toLowerCase()
    : null;
  const cleanActiveSecondaries = (
    Array.isArray(activeSecondaryTypes) ? activeSecondaryTypes : []
  )
    .map((t) => String(t || '').trim().toLowerCase())
    .filter((t) => t && t !== cleanActivePrimary);
  const allowedDomains = new Set([
    ...(cleanActivePrimary ? [cleanActivePrimary] : []),
    ...cleanActiveSecondaries,
  ]);
  const cleanActiveStore = normalizeStoreId(activeStoreId);
  const activeIsIsolated =
    isIsolatedDomainType(cleanActivePrimary) ||
    isStoreDomainLocked(cleanActiveStore) ||
    (Boolean(cleanActivePrimary) && cleanActivePrimary !== 'grocery');

  const scored = [];

  for (const entry of entries) {
    if (!entry || !entry.name) continue;

    const entryDomain = getEffectiveEntryDomain(entry);
    const entryOrigins = Array.isArray(entry.originStoreIds)
      ? entry.originStoreIds.map((id) => normalizeStoreId(id)).filter(Boolean)
      : [];
    const entryIsIsolated = isIsolatedDomainType(entryDomain);
    const matchesOriginStore = Boolean(
      cleanActiveStore && entryOrigins.includes(cleanActiveStore)
    );

    // Filtrage par domaine (isolation mutuelle des domaines, dont action dans les deux sens)
    if (allowedDomains.size > 0) {
      if (entryDomain) {
        if (!allowedDomains.has(entryDomain)) continue;
      } else if (activeIsIsolated && !matchesOriginStore) {
        // Sur une liste isolée (action, ikea, picard, bofrost, library), masquer les anciennes fiches non typées d'autres origines
        continue;
      }
    } else {
      // Liste libre sans domaine défini : masquer malgré tout les domaines strictement isolés
      if (entryIsIsolated) continue;
    }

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

    const domainBonus =
      cleanActivePrimary && entryDomain === cleanActivePrimary
        ? 25
        : entryDomain && cleanActiveSecondaries.includes(entryDomain)
        ? 10
        : 0;
    const originStoreBonus = matchesOriginStore ? 15 : 0;
    const barcodeBonus = entry.barcode ? 5 : 0;
    const imageBonus = entry.image ? 3 : 0;
    const usageBonus = Math.min(Number(entry.useCount) || 0, 20) * 0.4;

    scored.push({
      entry,
      matchedAlias,
      score:
        bestTextScore +
        domainBonus +
        originStoreBonus +
        barcodeBonus +
        imageBonus +
        usageBonus,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.entry.updatedAtMs || 0) - (a.entry.updatedAtMs || 0);
  });

  // Dédoublonnage canonique à l'affichage (ex: "oeuf" / "œuf" -> 1 seule entrée, "oeuf x12" reste distinct)
  const deduped = [];
  const seenCanonicalKeys = new Set();

  for (const row of scored) {
    const key = canonicalCatalogKey(row.entry.name);
    if (key && seenCanonicalKeys.has(key)) continue;
    if (key) seenCanonicalKeys.add(key);
    deduped.push({
      ...row.entry,
      _matchedAlias: row.matchedAlias,
    });
    if (deduped.length >= limit) break;
  }

  return deduped;
}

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

function getCatalogDatasetDocRef(uid, datasetId = DEFAULT_CATALOG_DATASET_ID) {
  return doc(db, 'users', uid, 'catalogDatasets', datasetId);
}

export async function getCatalogEntryByBarcodeDoc(uid, barcode) {
  if (!uid) return null;
  const entryId = buildBarcodeCatalogId(barcode);
  if (!entryId) return null;
  const snap = await getDoc(getCatalogDocRef(uid, entryId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function getCatalogCustomizationState(entry) {
  if (!entry) {
    return {
      isManual: false,
      hasSuspectBarcode: false,
      hasModifiedFields: false,
      hasExtraAliases: false,
      hasCustomUnit: false,
      isCustomized: false,
      canResetToSource: false,
    };
  }

  const source = String(entry.source || '').toLowerCase();
  const hasBarcode = Boolean(sanitizeBarcode(entry.barcode || ''));
  const hasSuspectBarcode = isSuspectCatalogBarcode(entry.barcode || '');
  const isManual = !hasBarcode || source === 'manual' || source === 'manual_linked';

  const defaults = entry.sourceDefaults || null;
  let hasModifiedFields = false;

  if (hasBarcode) {
    if (!defaults) {
      hasModifiedFields = true;
    } else {
      const nameChanged =
        canonicalCatalogKey(entry.name || '') !==
        canonicalCatalogKey(defaults.name || '');
      const imageChanged = (entry.image || null) !== (defaults.image || null);
      const categoryChanged =
        defaults.category && entry.category
          ? String(entry.category) !== String(defaults.category)
          : false;
      const brandChanged =
        defaults.brand !== undefined && defaults.brand !== null
          ? String(entry.brand || '') !== String(defaults.brand || '')
          : false;

      hasModifiedFields = Boolean(
        nameChanged || imageChanged || categoryChanged || brandChanged
      );
    }
  }

  const defaultKey = defaults ? canonicalCatalogKey(defaults.name || '') : '';
  const hasExtraAliases = (entry.aliases || []).some((alias) => {
    const key = canonicalCatalogKey(alias);
    return key && key !== defaultKey;
  });

  const hasCustomUnit = Boolean(entry.unit && entry.unit !== 'p');

  const isCustomized = Boolean(
    isManual ||
      hasSuspectBarcode ||
      hasModifiedFields ||
      hasExtraAliases ||
      hasCustomUnit
  );

  const canResetToSource = Boolean(
    hasBarcode && (hasModifiedFields || (defaults && defaults.name))
  );

  return {
    isManual,
    hasSuspectBarcode,
    hasModifiedFields,
    hasExtraAliases,
    hasCustomUnit,
    isCustomized,
    canResetToSource,
  };
}

export function isCustomizedCatalogEntry(entry) {
  return getCatalogCustomizationState(entry).isCustomized;
}

export function hasCatalogDeviatedFromSourceDefaults(itemOrEntry) {
  if (!itemOrEntry?.barcode) return false;
  const defaults = itemOrEntry.sourceDefaults;
  if (!defaults) return true;

  const nameChanged =
    canonicalCatalogKey(itemOrEntry.name || '') !==
    canonicalCatalogKey(defaults.name || '');
  const imageChanged = (itemOrEntry.image || null) !== (defaults.image || null);
  const catChanged =
    defaults.category && itemOrEntry.category
      ? String(itemOrEntry.category) !== String(defaults.category)
      : false;
  const brandChanged =
    defaults.brand !== undefined && defaults.brand !== null
      ? String(itemOrEntry.brand || '') !== String(defaults.brand || '')
      : false;

  return Boolean(nameChanged || imageChanged || catChanged || brandChanged);
}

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

  // Conserve sourceDefaults intact s'il n'est pas explicitement fourni
  const resolvedSourceDefaults =
    payload.sourceDefaults !== undefined
      ? payload.sourceDefaults
      : existing?.sourceDefaults || null;

  const hasImageProp = Object.prototype.hasOwnProperty.call(payload, 'image');
  const incomingOriginIds = [
    ...(Array.isArray(payload.originStoreIds) ? payload.originStoreIds : []),
    ...(payload.originStoreId ? [payload.originStoreId] : []),
  ];
  const mergedOriginStoreIds = mergeOriginStoreIds(
    existing?.originStoreIds || [],
    incomingOriginIds
  );

  const resolvedSource =
    payload.source || existing?.source || (cleanBarcode ? 'scan' : 'manual');
  const resolvedPrimaryType = resolveCatalogEntryPrimaryType({
    explicitType:
      payload.primaryType !== undefined
        ? payload.primaryType
        : existing?.primaryType || null,
    source: resolvedSource,
    storeId: payload.originStoreId || mergedOriginStoreIds[0] || null,
    fallbackType: existing?.primaryType || null,
  });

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
    primaryType: resolvedPrimaryType || null,
    originStoreIds: mergedOriginStoreIds,
    source: resolvedSource,
    sourceDefaults: resolvedSourceDefaults,
    useCount: (existing?.useCount || 0) + (payload.incrementUse ? 1 : 0),
    createdAtMs: existing?.createdAtMs || now,
    updatedAtMs: now,
  };

  await setDoc(ref, docData, { merge: true });
  return { id: entryId, ...docData };
}

export async function updateCatalogEntryDoc(uid, entryId, updates = {}) {
  if (!uid || !entryId) return null;

  const ref = getCatalogDocRef(uid, entryId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  const existing = snap.data();
  const nextName =
    typeof updates.name === 'string' && updates.name.trim()
      ? updates.name.trim()
      : existing.name;

  const previousBarcode = sanitizeBarcode(existing.barcode || '') || null;
  const nextBarcode =
    'barcode' in updates
      ? sanitizeBarcode(updates.barcode || '') || null
      : previousBarcode;

  const nextAliases = Array.isArray(updates.aliases)
    ? mergeAliases([], updates.aliases, nextName)
    : mergeAliases(existing.aliases || [], [], nextName);

  const now = Date.now();
  const payload = {
    name: nextName,
    barcode: nextBarcode,
    aliases: nextAliases,
    updatedAtMs: now,
  };

  if ('unit' in updates) {
    payload.unit = updates.unit || 'p';
  }
  if ('category' in updates && updates.category) {
    payload.category = updates.category;
  }
  if ('image' in updates) {
    payload.image = updates.image || null;
  }
  if ('primaryType' in updates) {
    payload.primaryType = updates.primaryType || null;
  }
  if ('originStoreIds' in updates && Array.isArray(updates.originStoreIds)) {
    payload.originStoreIds = mergeOriginStoreIds([], updates.originStoreIds);
  }

  // Migration vers une fiche barcode_* : fusionne et supprime l'ancienne fiche orpheline (manual_* ou barcode_*)
  if (nextBarcode && nextBarcode !== previousBarcode) {
    const newDocId = buildBarcodeCatalogId(nextBarcode);
    if (newDocId && newDocId !== entryId) {
      const targetRef = getCatalogDocRef(uid, newDocId);
      const targetSnap = await getDoc(targetRef);
      const targetData = targetSnap.exists() ? targetSnap.data() : {};

      const migratedData = {
        ...existing,
        ...targetData,
        ...payload,
        barcode: nextBarcode,
        sourceDefaults: targetData.sourceDefaults || existing.sourceDefaults || null,
        aliases: mergeAliases(
          [targetData.name, ...(targetData.aliases || [])],
          [existing.name, ...nextAliases],
          nextName
        ),
        useCount: (targetData.useCount || 0) + (existing.useCount || 0),
        createdAtMs: targetData.createdAtMs || existing.createdAtMs || now,
        updatedAtMs: now,
      };

      await setDoc(targetRef, migratedData, { merge: true });
      await deleteDoc(ref);

      return { id: newDocId, ...migratedData };
    }
  }

  await updateDoc(ref, payload);
  return { id: entryId, ...existing, ...payload };
}

export async function mergeCatalogEntriesDoc(
  uid,
  targetEntry,
  sourceEntry,
  overrides = {}
) {
  if (
    !uid ||
    !targetEntry?.id ||
    !sourceEntry?.id ||
    targetEntry.id === sourceEntry.id
  ) {
    return null;
  }

  const targetName = String(
    overrides.name || targetEntry.name || sourceEntry.name || ''
  ).trim();

  const mergedAliases = mergeAliases(
    [targetEntry.name, ...(targetEntry.aliases || [])],
    [sourceEntry.name, ...(sourceEntry.aliases || [])],
    targetName
  );

  const chosenImage =
    'image' in overrides
      ? overrides.image
      : targetEntry.image || sourceEntry.image || null;

  const chosenBarcode =
    'barcode' in overrides
      ? overrides.barcode
      : targetEntry.barcode || sourceEntry.barcode || null;

  const mergedOriginStoreIds = mergeOriginStoreIds(
    targetEntry.originStoreIds || [],
    sourceEntry.originStoreIds || []
  );
  const mergedPrimaryType =
    overrides.primaryType ||
    targetEntry.primaryType ||
    sourceEntry.primaryType ||
    null;

  const updatedTarget = await updateCatalogEntryDoc(uid, targetEntry.id, {
    name: targetName,
    barcode: chosenBarcode,
    image: chosenImage,
    unit: overrides.unit || targetEntry.unit || sourceEntry.unit || 'p',
    category:
      overrides.category ||
      targetEntry.category ||
      sourceEntry.category ||
      'Autres',
    aliases: mergedAliases,
    primaryType: mergedPrimaryType,
    originStoreIds: mergedOriginStoreIds,
  });

  if (sourceEntry.id !== updatedTarget?.id) {
    await deleteCatalogEntryDoc(uid, sourceEntry.id);
  }
  return updatedTarget;
}

/**
 * Associe un code-barres à un article manuel :
 * transfère les alias/préférences d'une éventuelle fiche `manual_*` orpheline vers `barcode_*`
 * puis supprime l'orpheline afin de ne conserver qu'une seule fiche propre.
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
    primaryType = null,
    originStoreId = null,
  }
) {
  if (!uid) return null;
  const cleanBarcode = sanitizeBarcode(barcode);
  if (!cleanBarcode) return null;

  const entryId = buildBarcodeCatalogId(cleanBarcode);
  const ref = getCatalogDocRef(uid, entryId);
  const existingSnap = await getDoc(ref);
  const now = Date.now();

  // Détection d'une éventuelle fiche manuelle orpheline à fusionner/supprimer
  const orphanCandidateIds = Array.from(
    new Set([buildManualCatalogId(typedAlias), buildManualCatalogId(chosenName)].filter(Boolean))
  );
  const orphanDocs = [];
  for (const orphanId of orphanCandidateIds) {
    if (orphanId === entryId) continue;
    const orphanRef = getCatalogDocRef(uid, orphanId);
    const orphanSnap = await getDoc(orphanRef);
    if (orphanSnap.exists()) {
      orphanDocs.push({ id: orphanId, ref: orphanRef, data: orphanSnap.data() });
    }
  }

  const orphanAliases = orphanDocs.flatMap((o) => [o.data.name, ...(o.data.aliases || [])]);
  const orphanOrigins = orphanDocs.flatMap((o) =>
    Array.isArray(o.data.originStoreIds) ? o.data.originStoreIds : []
  );
  const orphanPrimary = orphanDocs[0]?.data || null;

  if (existingSnap.exists()) {
    const existing = existingSnap.data();
    const nextAliases = mergeAliases(
      existing.aliases || [],
      [typedAlias, officialData?.name, ...orphanAliases],
      existing.name
    );
    const nextOrigins = mergeOriginStoreIds(
      existing.originStoreIds || [],
      [...(originStoreId ? [originStoreId] : []), ...orphanOrigins]
    );
    const nextUseCount =
      (existing.useCount || 0) +
      1 +
      orphanDocs.reduce((sum, o) => sum + (Number(o.data.useCount) || 0), 0);

    const updates = {
      aliases: nextAliases,
      originStoreIds: nextOrigins,
      useCount: nextUseCount,
      updatedAtMs: now,
    };
    if (!existing.primaryType) {
      const inferredType = resolveCatalogEntryPrimaryType({
        explicitType: primaryType || orphanPrimary?.primaryType || null,
        source: officialData?.source || existing.source,
        storeId: originStoreId,
      });
      if (inferredType) updates.primaryType = inferredType;
    }
    if (!existing.image && orphanPrimary?.image) {
      updates.image = orphanPrimary.image;
    }

    await updateDoc(ref, updates);
    for (const orphan of orphanDocs) {
      await deleteDoc(orphan.ref);
    }

    return {
      status: 'alias_added_to_existing',
      entry: {
        id: entryId,
        ...existing,
        ...updates,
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
    orphanAliases,
    [typedAlias, officialData?.name],
    finalName
  );

  const resolvedImage =
    image !== undefined && image !== null
      ? image
      : officialData?.image || orphanPrimary?.image || null;

  const created = await upsertCatalogEntryDoc(uid, {
    id: entryId,
    name: finalName,
    aliases,
    barcode: cleanBarcode,
    brand: officialData?.brand || orphanPrimary?.brand || null,
    image: resolvedImage,
    unit: unit || orphanPrimary?.unit || 'p',
    unitWeight: officialData?.unitWeight ?? orphanPrimary?.unitWeight ?? null,
    unitWeightType: officialData?.unitWeightType || orphanPrimary?.unitWeightType || null,
    category: category || officialData?.category || orphanPrimary?.category || 'Autres',
    primaryType: resolveCatalogEntryPrimaryType({
      explicitType: primaryType || orphanPrimary?.primaryType || null,
      source: officialData?.source || 'scan',
      storeId: originStoreId,
    }),
    originStoreIds: mergeOriginStoreIds(
      orphanOrigins,
      originStoreId ? [originStoreId] : []
    ),
    source: officialData?.source || 'scan',
    sourceDefaults,
    incrementUse: true,
  });

  for (const orphan of orphanDocs) {
    await deleteDoc(orphan.ref);
  }

  return {
    status: 'created',
    entry: created,
  };
}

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

export async function deleteCatalogEntryDoc(uid, entryId) {
  if (!uid || !entryId) return;
  await deleteDoc(getCatalogDocRef(uid, entryId));
}

export function serializeCatalogEntriesForDataset(entries = []) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((item) => item && (item.name || item.barcode))
    .map((item) => {
      const cleanBarcode = sanitizeBarcode(item.barcode || '') || null;
      const cleanName = String(item.name || '').trim();
      const docId =
        item.id ||
        (cleanBarcode
          ? buildBarcodeCatalogId(cleanBarcode)
          : buildManualCatalogId(cleanName));

      return {
        id: docId,
        name: cleanName,
        aliases: mergeAliases([], item.aliases || [], cleanName),
        barcode: cleanBarcode,
        brand: item.brand || null,
        image: item.image || null,
        unit: item.unit || 'p',
        unitWeight: item.unitWeight ?? null,
        unitWeightType: item.unitWeightType || null,
        category: item.category || 'Autres',
        source: item.source || (cleanBarcode ? 'scan' : 'manual'),
        sourceDefaults: item.sourceDefaults || null,
        useCount: Number(item.useCount) || 1,
      };
    });
}

export async function saveCatalogDatasetDoc(
  uid,
  entries = [],
  datasetId = DEFAULT_CATALOG_DATASET_ID
) {
  if (!uid || !datasetId) return 0;
  const serialized = serializeCatalogEntriesForDataset(entries);
  const datasetRef = getCatalogDatasetDocRef(uid, datasetId);
  await setDoc(datasetRef, {
    name: datasetId,
    entries: serialized,
    count: serialized.length,
    updatedAtMs: Date.now(),
  });
  return serialized.length;
}

export async function getCatalogDatasetDoc(
  uid,
  datasetId = DEFAULT_CATALOG_DATASET_ID
) {
  if (!uid || !datasetId) return null;
  const datasetRef = getCatalogDatasetDocRef(uid, datasetId);
  const snap = await getDoc(datasetRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function injectCatalogDatasetEntriesDoc(
  uid,
  fixtureEntries = []
) {
  if (!uid || !Array.isArray(fixtureEntries) || fixtureEntries.length === 0) {
    return 0;
  }

  const batch = writeBatch(db);
  const now = Date.now();
  let count = 0;

  for (const raw of fixtureEntries) {
    const cleanBarcode = sanitizeBarcode(raw.barcode || '') || null;
    const cleanName = String(raw.name || '').trim();
    const docId =
      raw.id ||
      (cleanBarcode
        ? buildBarcodeCatalogId(cleanBarcode)
        : buildManualCatalogId(cleanName));

    if (!docId || (!cleanName && !cleanBarcode)) continue;

    const ref = getCatalogDocRef(uid, docId);
    const payload = {
      name: cleanName,
      aliases: mergeAliases([], raw.aliases || [], cleanName),
      barcode: cleanBarcode,
      brand: raw.brand || null,
      image: raw.image || null,
      unit: raw.unit || 'p',
      unitWeight: raw.unitWeight ?? null,
      unitWeightType: raw.unitWeightType || null,
      category: raw.category || 'Autres',
      source: raw.source || (cleanBarcode ? 'scan' : 'manual'),
      sourceDefaults: raw.sourceDefaults || null,
      useCount: Number(raw.useCount) || 1,
      createdAtMs: now,
      updatedAtMs: now,
    };

    batch.set(ref, payload);
    count += 1;
  }

  if (count > 0) {
    await batch.commit();
  }
  return count;
}

export async function restoreCatalogDatasetDoc(
  uid,
  datasetId = DEFAULT_CATALOG_DATASET_ID
) {
  if (!uid || !datasetId) return 0;
  const dataset = await getCatalogDatasetDoc(uid, datasetId);
  const entries = Array.isArray(dataset?.entries) ? dataset.entries : [];
  if (entries.length === 0) return 0;
  return injectCatalogDatasetEntriesDoc(uid, entries);
}

export async function importSharedItemsToCatalogDoc(
  uid,
  listItems = [],
  existingCatalogEntries = [],
  context = {}
) {
  if (!uid || !Array.isArray(listItems) || listItems.length === 0) return 0;

  const contextStoreId = normalizeStoreId(context?.storeId) || null;
  const contextPrimaryType = context?.primaryType || getStoreDomainType(contextStoreId) || null;
  const byId = new Map(existingCatalogEntries.map((e) => [e.id, e]));
  const batch = writeBatch(db);
  let writeCount = 0;
  const now = Date.now();

  for (const item of listItems) {
    if (!item?.name) continue;
    if (String(item.source || '').toLowerCase() === 'bofrost' || item.bofrostCode) {
      continue;
    }
    const cleanBarcode = sanitizeBarcode(item.barcode || '');
    const hasRichManualData = Boolean(
      !cleanBarcode &&
        (item.image ||
          (item.unit && item.unit !== 'p') ||
          (Array.isArray(item.aliases) && item.aliases.length > 0))
    );

    if (!cleanBarcode && !hasRichManualData) continue;

    const entryId = cleanBarcode
      ? buildBarcodeCatalogId(cleanBarcode)
      : buildManualCatalogId(item.name);
    if (!entryId) continue;

    const existing = byId.get(entryId);
    const ref = getCatalogDocRef(uid, entryId);
    const itemOrigins = mergeOriginStoreIds(
      item.originStoreIds || [],
      contextStoreId ? [contextStoreId] : []
    );

    if (!existing) {
      const entryPrimaryType = resolveCatalogEntryPrimaryType({
        explicitType: item.primaryType || contextPrimaryType,
        source: item.source,
        storeId: contextStoreId,
      });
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
        primaryType: entryPrimaryType,
        originStoreIds: itemOrigins,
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
      const mergedOrigins = mergeOriginStoreIds(
        existing.originStoreIds || [],
        itemOrigins
      );
      const updates = {};
      if (mergedAliases.length > (existing.aliases?.length || 0)) {
        updates.aliases = mergedAliases;
        existing.aliases = mergedAliases;
      }
      if (mergedOrigins.length > (existing.originStoreIds?.length || 0)) {
        updates.originStoreIds = mergedOrigins;
        existing.originStoreIds = mergedOrigins;
      }
      if (!existing.primaryType && (item.primaryType || contextPrimaryType)) {
        const inferred = resolveCatalogEntryPrimaryType({
          explicitType: item.primaryType || contextPrimaryType,
          source: item.source || existing.source,
          storeId: contextStoreId,
        });
        if (inferred) {
          updates.primaryType = inferred;
          existing.primaryType = inferred;
        }
      }
      if (Object.keys(updates).length > 0) {
        updates.updatedAtMs = now;
        batch.update(ref, updates);
        writeCount += 1;
      }
    }
  }

  if (writeCount > 0) {
    await batch.commit();
  }
  return writeCount;
}