import {
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
  deleteField,
  serverTimestamp,
  writeBatch,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import {
  DEFAULT_CATEGORIES,
  getCategoryLabel,
  normalizeCategoryId,
} from '../constants/categories';
import { getUnitConfig, roundQuantity } from '../constants/units';
import {
  resolveLoyaltyCardKey,
  getLoyaltyNetworkForStore,
  getLoyaltyNetworkMemberIds,
  getStoreDomainType,
  getStoreDefaultSecondaryTypes,
  isStoreDomainLocked,
  normalizeStoreId,
  isCarrefourStoreId,
  getCarrefourCountry,
} from '../constants/stores';
import { t } from '../i18n/translations';
import {
  detectCategory,
  fetchGenericProductImage,
  getGenericImageUrl,
} from './productService';
import { getBookGenreConfig, getBookGenreLabel } from './bookService';

export const DEFAULT_BOFROST_PRESET = 'be-fr';

export const isBofrostStoreId = (storeId) =>
  String(storeId || '').trim().toLowerCase() === 'bofrost';

export const isBofrostList = (listData) =>
  listData?.listType === 'bofrost' || isBofrostStoreId(listData?.storeId);

export const isClassicList = (listData) =>
  Boolean(listData) && !isBofrostList(listData);

export const normalizeSecondaryTypes = (
  rawSecondaryTypes,
  rawLegacySecondaryType = null,
  excludePrimaryType = null
) => {
  const excluded = excludePrimaryType
    ? String(excludePrimaryType).trim().toLowerCase()
    : null;
  const list = [];
  if (Array.isArray(rawSecondaryTypes)) {
    list.push(...rawSecondaryTypes);
  }
  if (typeof rawLegacySecondaryType === 'string' && rawLegacySecondaryType.trim()) {
    list.push(rawLegacySecondaryType);
  }
  const seen = new Set();
  const result = [];
  list.forEach((raw) => {
    const clean = String(raw || '').trim().toLowerCase();
    if (!clean || clean === excluded || seen.has(clean)) return;
    seen.add(clean);
    result.push(clean);
  });
  return result;
};

export const resolveListDomains = (listData) => {
  if (!listData) {
    return { primaryType: null, secondaryTypes: [], allowedTypes: [] };
  }
  if (isBofrostList(listData)) {
    return { primaryType: 'bofrost', secondaryTypes: [], allowedTypes: ['bofrost'] };
  }
  const storeType = getStoreDomainType(listData.storeId);
  const storeLocked = isStoreDomainLocked(listData.storeId);
  const storeDefaultSecondaries = getStoreDefaultSecondaryTypes(listData.storeId);
  const explicitPrimary =
    typeof listData.primaryType === 'string' && listData.primaryType.trim()
      ? listData.primaryType.trim().toLowerCase()
      : null;
  const primaryType =
    storeType ||
    explicitPrimary ||
    (listData.listType === 'book' ? 'library' : null);

  const secondaryTypes = storeLocked
    ? normalizeSecondaryTypes(storeDefaultSecondaries, null, primaryType)
    : normalizeSecondaryTypes(
        listData.secondaryTypes,
        listData.secondaryType,
        primaryType
      );

  const allowedTypes = [
    ...(primaryType ? [primaryType] : []),
    ...secondaryTypes,
  ];
  return { primaryType, secondaryTypes, allowedTypes };
};

export const normalizeTagKey = (name) =>
  String(name || '').trim().toLowerCase();

export const dedupeTags = (namesList = []) => {
  const seen = new Map();
  namesList.forEach((raw) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = normalizeTagKey(clean);
    if (!seen.has(key)) {
      seen.set(key, clean);
    }
  });
  return Array.from(seen.values());
};

export const getListItemCountDoc = async (listId) => {
  if (!listId) return 0;
  const snap = await getDocs(collection(db, 'lists', listId, 'items'));
  return snap.size;
};

export const isBofrostListLockedDoc = async (listId, listData = null) => {
  if (!listId) return false;

  let current = listData;
  if (!current) {
    const snap = await getDoc(doc(db, 'lists', listId));
    if (!snap.exists()) return false;
    current = snap.data();
  }

  if (!isBofrostList(current)) {
    return false;
  }

  const count = await getListItemCountDoc(listId);
  return count > 0;
};

export const updateUserDoc = async (uid, data) => {
  if (!uid) return;
  await setDoc(doc(db, 'users', uid), data, { merge: true });
};

export const savePersonalListColorDoc = async (uid, listId, color) => {
  if (!uid || !listId) return;
  if (color) {
    await setDoc(
      doc(db, 'users', uid),
      { listColors: { [listId]: color } },
      { merge: true }
    );
  } else {
    await updateDoc(doc(db, 'users', uid), {
      [`listColors.${listId}`]: deleteField(),
    });
  }
};

export const loadSharedMembersDocs = async (memberUids = [], currentUser = null) => {
  return Promise.all(
    memberUids.map(async (uid) => {
      if (uid === currentUser?.uid && currentUser?.email) {
        return { uid, email: currentUser.email };
      }
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        return {
          uid,
          email: snap.exists() ? snap.data().email || uid : uid,
        };
      } catch {
        return { uid, email: uid };
      }
    })
  );
};

export const saveLoyaltyCardDoc = async ({
  uid,
  storeId,
  isShared,
  listId,
  cardData,
}) => {
  const storageKey = resolveLoyaltyCardKey(storeId) || storeId;
  const network = getLoyaltyNetworkForStore(storeId);
  const resolvedCustomName = String(
    cardData.customName || cardData.customStoreName || ''
  ).trim();

  const personalPayload = {
    number: String(cardData.number),
    format: cardData.format,
    updatedAt: Date.now(),
  };
  if (resolvedCustomName) {
    personalPayload.customName = resolvedCustomName;
    personalPayload.customStoreName = resolvedCustomName;
  }
  if (cardData.customColor && String(cardData.customColor).trim()) {
    personalPayload.customColor = String(cardData.customColor).trim();
  }

  await setDoc(
    doc(db, 'users', uid),
    {
      loyaltyCards: {
        [storageKey]: personalPayload,
      },
    },
    { merge: true }
  );

  // Conversion bidirectionnelle : supprime les éventuelles anciennes clés partenaires redondantes
  if (network) {
    const legacyCleanup = {};
    getLoyaltyNetworkMemberIds(network.id).forEach((memberId) => {
      if (memberId !== storageKey) {
        legacyCleanup[`loyaltyCards.${memberId}`] = deleteField();
      }
    });
    if (Object.keys(legacyCleanup).length > 0) {
      await updateDoc(doc(db, 'users', uid), legacyCleanup).catch(() => {});
    }
  }

  if (isShared && listId) {
    const sharedPayload = {
      number: String(cardData.number),
      format: cardData.format,
      ...(network ? { networkId: network.id } : {}),
    };
    await updateDoc(doc(db, 'lists', listId), {
      loyaltyCard: sharedPayload,
    });
  }
};

export const deleteLoyaltyCardDoc = async ({
  uid,
  storeId,
  isShared,
  listId,
}) => {
  if (isShared && listId) {
    await updateDoc(doc(db, 'lists', listId), {
      loyaltyCard: deleteField(),
    });
  } else {
    const network = getLoyaltyNetworkForStore(storeId);
    if (network) {
      const removals = {};
      getLoyaltyNetworkMemberIds(network.id).forEach((memberId) => {
        removals[`loyaltyCards.${memberId}`] = deleteField();
      });
      await updateDoc(doc(db, 'users', uid), removals);
    } else {
      await updateDoc(doc(db, 'users', uid), {
        [`loyaltyCards.${storeId}`]: deleteField(),
      });
    }
  }
};

export const isItemCompleted = (item) => {
  const qty = item?.quantity || 1;
  const picked = item?.pickedQuantity ?? (item?.checked ? qty : 0);
  return Boolean(item?.checked || picked >= qty);
};

export const createListDoc = async ({
  uid,
  name,
  storeId,
  tags = [],
  sitePresetId = DEFAULT_BOFROST_PRESET,
  primaryType = null,
  secondaryTypes = [],
}) => {
  const canonicalStoreId = normalizeStoreId(storeId) || null;
  const bofrostSelected = isBofrostStoreId(canonicalStoreId);
  const carrefourCountry = getCarrefourCountry(canonicalStoreId);
  const storeLocked = isStoreDomainLocked(canonicalStoreId);
  const resolvedPrimaryType = bofrostSelected
    ? 'bofrost'
    : getStoreDomainType(canonicalStoreId) ||
      (primaryType ? String(primaryType).trim().toLowerCase() : null);
  const resolvedSecondaryTypes = bofrostSelected
    ? []
    : storeLocked
    ? normalizeSecondaryTypes(
        getStoreDefaultSecondaryTypes(canonicalStoreId),
        null,
        resolvedPrimaryType
      )
    : normalizeSecondaryTypes(secondaryTypes, null, resolvedPrimaryType);

  const docRef = await addDoc(collection(db, 'lists'), {
    name,
    storeId: canonicalStoreId,
    primaryType: resolvedPrimaryType,
    secondaryTypes: resolvedSecondaryTypes,
    tags: dedupeTags(tags),
    remainingCount: 0,
    ...(carrefourCountry ? { country: carrefourCountry } : {}),
    ...(bofrostSelected
      ? {
          listType: 'bofrost',
          sitePresetId: String(sitePresetId || DEFAULT_BOFROST_PRESET).trim(),
        }
      : {}),
    ownerUid: uid,
    adminUids: [],
    memberUids: [uid],
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const updateListDoc = async ({
  listId,
  name,
  storeId,
  tags,
  sitePresetId,
  primaryType,
  secondaryTypes,
}) => {
  const listRef = doc(db, 'lists', listId);
  const currentSnap = await getDoc(listRef);
  const currentData = currentSnap.exists() ? currentSnap.data() : {};

  const prevStoreId = normalizeStoreId(currentData?.storeId) || null;
  const nextStoreId = normalizeStoreId(storeId) || null;
  const wasBofrost = isBofrostList(currentData);
  const willBeBofrost = isBofrostStoreId(nextStoreId);
  const wasCarrefour = isCarrefourStoreId(prevStoreId);
  const willBeCarrefour = isCarrefourStoreId(nextStoreId);
  const prevCarrefourCountry = wasCarrefour ? getCarrefourCountry(prevStoreId) : null;
  const nextCarrefourCountry = willBeCarrefour ? getCarrefourCountry(nextStoreId) : null;

  const nextPreset = willBeBofrost
    ? String(
        sitePresetId || currentData?.sitePresetId || DEFAULT_BOFROST_PRESET
      ).trim()
    : null;

  const isStoreChanging = prevStoreId !== nextStoreId;
  const isBofrostPresetChanging =
    wasBofrost &&
    willBeBofrost &&
    sitePresetId !== undefined &&
    nextPreset !== (currentData?.sitePresetId || null);
  const isCarrefourCountryChanging =
    wasCarrefour &&
    willBeCarrefour &&
    prevCarrefourCountry !== nextCarrefourCountry;

  // Verrouillage type bofrost* (entrée, sortie ou changement de site) et changement de pays Carrefour (BE <-> FR)
  if (
    ((wasBofrost || willBeBofrost) && (isStoreChanging || isBofrostPresetChanging)) ||
    isCarrefourCountryChanging
  ) {
    const itemCount = await getListItemCountDoc(listId);
    if (itemCount > 0) {
      const err = new Error('LIST_TYPE_LOCKED');
      err.code = 'LIST_TYPE_LOCKED';
      err.lockReason = isCarrefourCountryChanging ? 'carrefour_country' : 'bofrost';
      throw err;
    }
  }

  const storeLocked = isStoreDomainLocked(nextStoreId);
  const resolvedPrimaryType = willBeBofrost
    ? 'bofrost'
    : getStoreDomainType(nextStoreId) ||
      (primaryType !== undefined
        ? primaryType
          ? String(primaryType).trim().toLowerCase()
          : null
        : currentData?.primaryType || null);

  const payload = {
    name,
    storeId: nextStoreId,
    primaryType: resolvedPrimaryType,
  };

  if (willBeBofrost) {
    payload.secondaryTypes = [];
  } else if (storeLocked) {
    payload.secondaryTypes = normalizeSecondaryTypes(
      getStoreDefaultSecondaryTypes(nextStoreId),
      null,
      resolvedPrimaryType
    );
    if (currentData?.secondaryType !== undefined) {
      payload.secondaryType = deleteField();
    }
  } else if (secondaryTypes !== undefined) {
    payload.secondaryTypes = normalizeSecondaryTypes(
      secondaryTypes,
      null,
      resolvedPrimaryType
    );
    if (currentData?.secondaryType !== undefined) {
      payload.secondaryType = deleteField();
    }
  } else if (currentData?.secondaryType !== undefined) {
    payload.secondaryTypes = normalizeSecondaryTypes(
      currentData?.secondaryTypes,
      currentData?.secondaryType,
      resolvedPrimaryType
    );
    payload.secondaryType = deleteField();
  }

  if (Array.isArray(tags)) {
    payload.tags = dedupeTags(tags);
  }

  if (willBeBofrost) {
    payload.listType = 'bofrost';
    payload.sitePresetId = nextPreset;
  } else if (wasBofrost) {
    payload.listType = deleteField();
    payload.sitePresetId = deleteField();
  }

  if (willBeCarrefour) {
    payload.country = nextCarrefourCountry;
  } else if (currentData?.country !== undefined) {
    payload.country = deleteField();
  }

  await updateDoc(listRef, payload);
};

export const deleteListWithItemsDoc = async ({ uid, listId, clearPersonalColor }) => {
  const itemsSnap = await getDocs(collection(db, 'lists', listId, 'items'));
  const batch = writeBatch(db);
  itemsSnap.forEach((itemDoc) => batch.delete(itemDoc.ref));
  batch.delete(doc(db, 'lists', listId));
  await batch.commit();
  if (uid && clearPersonalColor) {
    await savePersonalListColorDoc(uid, listId, null).catch(() => {});
  }
};

export const removeMemberDoc = async ({ listId, memberUid, isSelf, clearPersonalColor }) => {
  await updateDoc(doc(db, 'lists', listId), {
    memberUids: arrayRemove(memberUid),
    adminUids: arrayRemove(memberUid),
  });
  if (isSelf && clearPersonalColor) {
    await savePersonalListColorDoc(memberUid, listId, null).catch(() => {});
  }
};

export const shareListByEmailDoc = async (listId, targetEmail, grantAdmin = false) => {
  const userSnap = await getDocs(
    query(collection(db, 'users'), where('email', '==', targetEmail))
  );
  if (userSnap.empty) {
    return { ok: false, reason: 'not_found' };
  }
  const targetUid = userSnap.docs[0].id;
  const updates = {
    memberUids: arrayUnion(targetUid),
  };
  if (grantAdmin) {
    updates.adminUids = arrayUnion(targetUid);
  }
  await updateDoc(doc(db, 'lists', listId), updates);
  return { ok: true };
};

export const toggleListAdminDoc = async (listId, memberUid, isCurrentlyAdmin) => {
  await updateDoc(doc(db, 'lists', listId), {
    adminUids: isCurrentlyAdmin
      ? arrayRemove(memberUid)
      : arrayUnion(memberUid),
  });
};

export const clearCheckedItemsDoc = async (listId, checkedItems) => {
  const batch = writeBatch(db);
  checkedItems.forEach((i) =>
    batch.delete(doc(db, 'lists', listId, 'items', i.id))
  );
  await batch.commit();
};

export const clearAllItemsDoc = async (listId) => {
  const itemsSnap = await getDocs(collection(db, 'lists', listId, 'items'));
  const batch = writeBatch(db);
  itemsSnap.forEach((itemDoc) => batch.delete(itemDoc.ref));
  await batch.commit();
  return {
    deletedCount: itemsSnap.size,
    unlockedListType: true,
  };
};

export const resolveCategoryWithMemoryDoc = async (
  activeListId,
  productName,
  categories,
  apiTags = []
) => {
  const cleanKey = productName.toLowerCase().trim().replace(/\//g, '-');
  if (activeListId && cleanKey) {
    try {
      const prefSnap = await getDoc(
        doc(db, 'lists', activeListId, 'preferences', cleanKey)
      );
      if (prefSnap.exists()) {
        const memorizedCat = normalizeCategoryId(prefSnap.data().category);
        if (
          !Array.isArray(categories) ||
          categories.length === 0 ||
          categories.some((c) => c.id === memorizedCat)
        ) {
          return memorizedCat;
        }
      }
    } catch {}
  }
  return detectCategory(productName, categories, apiTags);
};

export const saveEditedItemDoc = async ({
  activeListId,
  targetId,
  targetItem,
  updates,
  language,
  resetBarcodePref,
  hasImageProp,
  isBofrost = false,
}) => {
  const finalUpdates = { ...updates };

  if (isBofrost) {
    delete finalUpdates.image;
    delete finalUpdates.detailImage;
    finalUpdates.comment = null;
    finalUpdates.unit = 'p';
  } else if (
    !hasImageProp &&
    targetItem &&
    !targetItem.barcode &&
    finalUpdates.name &&
    finalUpdates.name.toLowerCase() !== targetItem.name.toLowerCase()
  ) {
    const localGeneric = getGenericImageUrl(finalUpdates.name);
    if (localGeneric) {
      finalUpdates.image = localGeneric;
    } else {
      const fetchedImg = await fetchGenericProductImage(finalUpdates.name, language);
      finalUpdates.image = fetchedImg || null;
    }
  }

  await updateDoc(doc(db, 'lists', activeListId, 'items', targetId), finalUpdates);

  try {
    const cleanKey = String(finalUpdates.name || '')
      .toLowerCase()
      .trim()
      .replace(/\//g, '-');
    if (cleanKey) {
      await setDoc(doc(db, 'lists', activeListId, 'preferences', cleanKey), {
        category: finalUpdates.category,
        updatedAt: serverTimestamp(),
      });
    }
    if (targetItem?.barcode) {
      const barcodePrefRef = doc(
        db,
        'lists',
        activeListId,
        'preferences',
        `barcode_${targetItem.barcode}`
      );
      if (resetBarcodePref) {
        await deleteDoc(barcodePrefRef);
      } else {
        await setDoc(barcodePrefRef, {
          name: finalUpdates.name,
          category: finalUpdates.category,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {}
};

export const changeItemQuantityDoc = async (activeListId, item, direction) => {
  const unitCfg = getUnitConfig(item.unit || 'p');
  const currentQty = roundQuantity(item.quantity || unitCfg.min);
  const nextQty = roundQuantity(currentQty + direction * unitCfg.step);
  if (nextQty < unitCfg.min) return;

  const currentPicked = roundQuantity(
    item.pickedQuantity ?? (item.checked ? currentQty : 0)
  );
  const nextPicked = roundQuantity(Math.min(currentPicked, nextQty));
  await updateDoc(doc(db, 'lists', activeListId, 'items', item.id), {
    quantity: nextQty,
    pickedQuantity: nextPicked,
    checked: nextPicked >= nextQty,
  });
};

export const toggleItemCheckedDoc = async (activeListId, item) => {
  const qty = roundQuantity(item.quantity || 1);
  const nextChecked = !item.checked;
  await updateDoc(doc(db, 'lists', activeListId, 'items', item.id), {
    checked: nextChecked,
    pickedQuantity: nextChecked ? qty : 0,
  });
};

export const updateItemPickedProgressDoc = async (
  activeListId,
  item,
  newPicked,
  newTotalQty = null,
  newUnit = null
) => {
  const finalUnit = newUnit || item.unit || 'p';
  const finalQty = roundQuantity(newTotalQty ?? item.quantity ?? 1);
  const clampedPicked = roundQuantity(
    Math.max(0, Math.min(finalQty, newPicked))
  );

  await updateDoc(doc(db, 'lists', activeListId, 'items', item.id), {
    unit: finalUnit,
    quantity: finalQty,
    pickedQuantity: clampedPicked,
    checked: clampedPicked >= finalQty,
  });
};

export const deleteItemDoc = async (activeListId, itemId) => {
  await deleteDoc(doc(db, 'lists', activeListId, 'items', itemId));
};

export const moveItemToListDoc = async ({
  sourceListId,
  targetListId,
  item,
}) => {
  if (!sourceListId || !targetListId || sourceListId === targetListId || !item?.id) {
    throw new Error('Paramètres de déplacement invalides.');
  }

  const sourceListRef = doc(db, 'lists', sourceListId);
  const targetListRef = doc(db, 'lists', targetListId);

  const [sourceListSnap, targetListSnap] = await Promise.all([
    getDoc(sourceListRef),
    getDoc(targetListRef),
  ]);

  if (!sourceListSnap.exists() || !targetListSnap.exists()) {
    throw new Error('Liste source ou destination introuvable.');
  }

  const sourceListData = sourceListSnap.data();
  const targetListData = targetListSnap.data();

  if (isBofrostList(sourceListData) || isBofrostList(targetListData)) {
    const err = new Error(
      'Le déplacement d’articles n’est autorisé qu’entre listes classiques.'
    );
    err.code = 'BOFROST_MOVE_FORBIDDEN';
    throw err;
  }

  const cleanTag = String(item.tag || '').trim();
  const cleanNote = String(item.note || '').trim();
  const itemUnit = item.unit || 'p';
  const unitCfg = getUnitConfig(itemUnit);
  const itemQty = roundQuantity(item.quantity || unitCfg.min);
  const itemPicked = roundQuantity(
    item.pickedQuantity ?? (item.checked ? itemQty : 0)
  );

  const targetItemsSnap = await getDocs(
    collection(db, 'lists', targetListId, 'items')
  );

  const existingDoc = targetItemsSnap.docs.find((d) => {
    const data = d.data();
    if (data.checked) return false;
    if ((data.unit || 'p') !== itemUnit) return false;
    if (normalizeTagKey(data.tag) !== normalizeTagKey(cleanTag)) return false;
    if (String(data.note || '').trim() !== cleanNote) return false;

    if (item.barcode && data.barcode) {
      return String(data.barcode) === String(item.barcode);
    }
    return (
      String(data.name || '').trim().toLowerCase() ===
      String(item.name || '').trim().toLowerCase()
    );
  });

  const batch = writeBatch(db);
  const sourceItemRef = doc(db, 'lists', sourceListId, 'items', item.id);

  if (existingDoc) {
    const existingData = existingDoc.data();
    const existingQty = roundQuantity(existingData.quantity || unitCfg.min);
    const existingPicked = roundQuantity(existingData.pickedQuantity || 0);
    const mergedQty = roundQuantity(existingQty + itemQty);
    const mergedPicked = roundQuantity(
      Math.min(mergedQty, existingPicked + itemPicked)
    );

    batch.update(existingDoc.ref, {
      quantity: mergedQty,
      pickedQuantity: mergedPicked,
      checked: mergedPicked >= mergedQty,
    });
  } else {
    const { id: _ignoredId, ...itemFields } = item;
    const newTargetItemRef = doc(collection(db, 'lists', targetListId, 'items'));
    batch.set(newTargetItemRef, {
      ...itemFields,
      tag: cleanTag,
      note: cleanNote,
      unit: itemUnit,
      quantity: itemQty,
      pickedQuantity: itemPicked,
      checked: Boolean(item.checked) || itemPicked >= itemQty,
      createdAtMs: Date.now(),
    });
  }

  batch.delete(sourceItemRef);
  await batch.commit();

  const targetListUpdates = {};
  if (cleanTag) {
    const currentTargetTags = Array.isArray(targetListData.tags)
      ? targetListData.tags
      : [];
    const alreadyInTarget = currentTargetTags.some(
      (tName) => normalizeTagKey(tName) === normalizeTagKey(cleanTag)
    );
    if (!alreadyInTarget) {
      targetListUpdates.tags = arrayUnion(cleanTag);
    }
  }

  const movedIsCompleted = Boolean(item.checked) || itemPicked >= itemQty;
  if (
    !existingDoc &&
    !movedIsCompleted &&
    typeof targetListData.remainingCount === 'number'
  ) {
    targetListUpdates.remainingCount = targetListData.remainingCount + 1;
  }

  if (Object.keys(targetListUpdates).length > 0) {
    await updateDoc(targetListRef, targetListUpdates).catch(() => {});
  }
};

export function buildListSections({
  filteredItems = [],
  categories = [],
  groupMode = 'category',
  showSortToggleBar = true,
  activeIsBofrost = false,
  activeIsBookList = false,
  selfColor = '#0F172A',
  language = 'fr',
  resolveCanonicalTag,
  getColorForTag,
}) {
  const pendingItems = filteredItems.filter((i) => !isItemCompleted(i));
  const completedItems = filteredItems.filter((i) => isItemCompleted(i));
  const safeCategories = Array.isArray(categories)
    ? categories
    : DEFAULT_CATEGORIES || [];

  const effectiveGroupMode = showSortToggleBar ? groupMode : 'category';
  let resultSections = [];

  if (effectiveGroupMode === 'tag') {
    const groupsMap = new Map();
    const selfItems = pendingItems.filter((i) => !i.tag || !i.tag.trim());
    if (selfItems.length > 0) {
      groupsMap.set('__SELF_GROUP__', {
        id: '__SELF_GROUP__',
        displayTitle: t(language, 'myPersonalShopping'),
        icon: 'home-outline',
        color: selfColor,
        data: selfItems,
      });
    }

    pendingItems.forEach((item) => {
      const canonicalTag = resolveCanonicalTag
        ? resolveCanonicalTag(item.tag)
        : String(item.tag || '').trim();
      if (!canonicalTag) return;
      const tKey = normalizeTagKey(canonicalTag);
      if (!groupsMap.has(tKey)) {
        groupsMap.set(tKey, {
          id: `tag_${tKey}`,
          displayTitle: canonicalTag,
          icon: 'pricetag-outline',
          color: getColorForTag ? getColorForTag(canonicalTag) : selfColor,
          data: [],
        });
      }
      groupsMap.get(tKey).data.push(item);
    });

    resultSections = Array.from(groupsMap.values());
  } else if (activeIsBofrost) {
    const bofrostGroupsMap = new Map();
    const fallbackLabel = getCategoryLabel('catOther', language);

    pendingItems.forEach((item) => {
      const rawCat = String(item.category || '').trim();
      const lower = rawCat.toLowerCase();
      const isFallback = !rawCat || lower === 'autres' || lower === 'catother';
      const groupKey = isFallback ? '__BOFROST_OTHER__' : rawCat;

      if (!bofrostGroupsMap.has(groupKey)) {
        bofrostGroupsMap.set(groupKey, {
          id: isFallback ? 'catOther' : `bofrost_cat_${rawCat}`,
          displayTitle: isFallback ? fallbackLabel : rawCat,
          icon: isFallback ? 'pricetag-outline' : 'snow-outline',
          color: isFallback ? '#64748B' : '#00417A',
          isFallback,
          data: [],
        });
      }
      bofrostGroupsMap.get(groupKey).data.push(item);
    });

    resultSections = Array.from(bofrostGroupsMap.values()).sort((a, b) => {
      if (a.isFallback && !b.isFallback) return 1;
      if (!a.isFallback && b.isFallback) return -1;
      return a.displayTitle.localeCompare(b.displayTitle);
    });
  } else if (activeIsBookList) {
    const bookGroupsMap = new Map();

    pendingItems.forEach((item) => {
      const cfg = getBookGenreConfig(item.genre || item.category);
      const isFallback = cfg.id === 'livre';
      const groupKey = cfg.id;

      if (!bookGroupsMap.has(groupKey)) {
        bookGroupsMap.set(groupKey, {
          id: `book_genre_${cfg.id}`,
          displayTitle: getBookGenreLabel(cfg.id, language),
          icon: cfg.icon,
          color: cfg.color,
          isFallback,
          data: [],
        });
      }
      bookGroupsMap.get(groupKey).data.push(item);
    });

    resultSections = Array.from(bookGroupsMap.values()).sort((a, b) => {
      if (a.isFallback && !b.isFallback) return 1;
      if (!a.isFallback && b.isFallback) return -1;
      return a.displayTitle.localeCompare(b.displayTitle);
    });
  } else {
    const knownIds = safeCategories.map((c) => c.id);
    const grouped = safeCategories
      .map((cat) => ({
        ...cat,
        displayTitle: getCategoryLabel(cat, language),
        data: pendingItems.filter(
          (item) => normalizeCategoryId(item.category) === cat.id
        ),
      }))
      .filter((sec) => sec.data.length > 0);

    const orphanItems = pendingItems.filter(
      (item) => !knownIds.includes(normalizeCategoryId(item.category))
    );
    if (orphanItems.length > 0) {
      grouped.push({
        id: 'catOther',
        displayTitle: getCategoryLabel('catOther', language),
        icon: 'pricetag-outline',
        color: '#64748B',
        data: orphanItems,
      });
    }

    resultSections = grouped;
  }

  if (completedItems.length > 0) {
    resultSections.push({
      id: '__PICKED__',
      displayTitle: t(language, 'pickedSection'),
      icon: 'checkmark-circle',
      color: '#059669',
      data: completedItems,
    });
  }

  return resultSections;
}