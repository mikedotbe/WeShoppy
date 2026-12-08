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

export const createListDoc = async ({ uid, name, storeId, tags = [] }) => {
  const docRef = await addDoc(collection(db, 'lists'), {
    name,
    storeId: storeId || null,
    tags: dedupeTags(tags),
    ownerUid: uid,
    adminUids: [],
    memberUids: [uid],
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const updateListDoc = async ({ listId, name, storeId, tags }) => {
  const payload = {
    name,
    storeId: storeId || null,
  };
  if (Array.isArray(tags)) {
    payload.tags = dedupeTags(tags);
  }
  await updateDoc(doc(db, 'lists', listId), payload);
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
}) => {
  const finalUpdates = { ...updates };

  if (
    !hasImageProp &&
    targetItem &&
    !targetItem.barcode &&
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
    const cleanKey = finalUpdates.name.toLowerCase().trim().replace(/\//g, '-');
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