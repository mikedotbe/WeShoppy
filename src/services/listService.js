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
import { getUnitConfig, roundQuantity } from '../constants/units';
import {
  detectCategory,
  fetchGenericProductImage,
  getGenericImageUrl,
} from './productService';

export const DEFAULT_BOFROST_PRESET = 'be-fr';

export const isBofrostStoreId = (storeId) =>
  String(storeId || '').trim().toLowerCase() === 'bofrost';

export const isBofrostList = (listData) =>
  listData?.listType === 'bofrost' || isBofrostStoreId(listData?.storeId);

export const isClassicList = (listData) =>
  Boolean(listData) && !isBofrostList(listData);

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
  await setDoc(
    doc(db, 'users', uid),
    {
      loyaltyCards: {
        [storeId]: {
          number: String(cardData.number),
          format: cardData.format,
          updatedAt: Date.now(),
        },
      },
    },
    { merge: true }
  );

  if (isShared && listId) {
    await updateDoc(doc(db, 'lists', listId), {
      loyaltyCard: {
        number: String(cardData.number),
        format: cardData.format,
      },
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
    await updateDoc(doc(db, 'users', uid), {
      [`loyaltyCards.${storeId}`]: deleteField(),
    });
  }
};

export const createListDoc = async ({
  uid,
  name,
  storeId,
  tags = [],
  sitePresetId = DEFAULT_BOFROST_PRESET,
}) => {
  const bofrostSelected = isBofrostStoreId(storeId);

  const docRef = await addDoc(collection(db, 'lists'), {
    name,
    storeId: storeId || null,
    tags: dedupeTags(tags),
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
}) => {
  const listRef = doc(db, 'lists', listId);
  const currentSnap = await getDoc(listRef);
  const currentData = currentSnap.exists() ? currentSnap.data() : {};

  const prevStoreId = currentData?.storeId || null;
  const nextStoreId = storeId || null;
  const wasBofrost = isBofrostList(currentData);
  const willBeBofrost = isBofrostStoreId(nextStoreId);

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

  if (isStoreChanging || isBofrostPresetChanging) {
    const itemCount = await getListItemCountDoc(listId);
    if (itemCount > 0) {
      const err = new Error(
        'L’enseigne et le site bofrost sont verrouillés tant que la liste contient des articles. Videz entièrement la liste pour les modifier.'
      );
      err.code = 'LIST_TYPE_LOCKED';
      throw err;
    }
  }

  const payload = {
    name,
    storeId: nextStoreId,
  };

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
        return prefSnap.data().category;
      }
    } catch (err) {}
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
    // Photo non éditable et commentaires désactivés sur une liste bofrost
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
  } catch (err) {}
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

  // Mise à jour non bloquante : un simple membre n'a pas le droit d'écrire sur /lists/{id}
  if (cleanTag) {
    const currentTargetTags = Array.isArray(targetListData.tags)
      ? targetListData.tags
      : [];
    const alreadyInTarget = currentTargetTags.some(
      (tName) => normalizeTagKey(tName) === normalizeTagKey(cleanTag)
    );
    if (!alreadyInTarget) {
      await updateDoc(targetListRef, {
        tags: arrayUnion(cleanTag),
      }).catch(() => {});
    }
  }
};