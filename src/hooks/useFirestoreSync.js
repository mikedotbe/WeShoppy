import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  doc,
  setDoc,
  updateDoc,
  deleteField,
  serverTimestamp,
  getDocs,
} from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { getUnitConfig, roundQuantity } from '../constants/units';
import { detectDeviceLanguage } from '../i18n/translations';
import { isItemCompleted } from '../services/listService';

const MAX_PERSISTENT_LISTENERS = 6;
const ITEMS_LOAD_FALLBACK_MS = 5000;

const sortListsByOrder = (rawLists, orderIds) => {
  if (!Array.isArray(rawLists)) return [];
  if (!Array.isArray(orderIds) || orderIds.length === 0) return [...rawLists];
  const orderMap = new Map(orderIds.map((id, idx) => [id, idx]));
  return [...rawLists].sort((a, b) => {
    const idxA = orderMap.has(a.id) ? orderMap.get(a.id) : Number.MAX_SAFE_INTEGER;
    const idxB = orderMap.has(b.id) ? orderMap.get(b.id) : Number.MAX_SAFE_INTEGER;
    return idxA - idxB;
  });
};

export default function useFirestoreSync() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [language, setLanguage] = useState(() => detectDeviceLanguage());
  const [canDebug, setCanDebug] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [rememberLastList, setRememberLastList] = useState(true);

  const [lists, setLists] = useState([]);
  const [listsLoaded, setListsLoaded] = useState(false);
  const [userDocLoaded, setUserDocLoaded] = useState(false);
  const [activeListId, setActiveListIdState] = useState(null);
  const [activeListReady, setActiveListReady] = useState(false);
  const [lastActiveListId, setLastActiveListId] = useState(null);
  const [itemsByList, setItemsByList] = useState({});

  const [tagsScope, setTagsScope] = useState('global');
  const [tagColors, setTagColors] = useState({});
  const [personalLoyaltyCards, setPersonalLoyaltyCards] = useState({});
  const [listColors, setListColors] = useState({});
  const [listOrder, setListOrder] = useState([]);

  const userPickedListRef = useRef(false);
  const itemsCacheRef = useRef({});
  const itemListenersRef = useRef(new Map());
  const listsByIdRef = useRef({});
  const backfilledListIdsRef = useRef(new Set());

  useEffect(() => {
    const map = {};
    lists.forEach((l) => {
      map[l.id] = l;
    });
    listsByIdRef.current = map;
  }, [lists]);

  const clearAllItemListeners = useCallback((clearCache = false) => {
    itemListenersRef.current.forEach((unsub) => {
      try {
        unsub();
      } catch {}
    });
    itemListenersRef.current.clear();
    if (clearCache) {
      itemsCacheRef.current = {};
    }
  }, []);

  const orderedLists = useMemo(
    () => sortListsByOrder(lists, listOrder),
    [lists, listOrder]
  );

  // Dérivés en synchrone : activeListId, items et itemsLoading changent dans la même frame
  const hasItemsForActiveList = Boolean(
    activeListId &&
      Object.prototype.hasOwnProperty.call(itemsByList, activeListId)
  );

  const items = useMemo(
    () => (activeListId ? itemsByList[activeListId] || [] : []),
    [itemsByList, activeListId]
  );

  const itemsLoading = Boolean(
    activeListReady && activeListId && !hasItemsForActiveList
  );

  // Nettoyage global au démontage
  useEffect(() => {
    return () => {
      clearAllItemListeners(true);
    };
  }, [clearAllItemListeners]);

  // 1. Auth + migration legacy members -> memberUids
  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      clearAllItemListeners(true);
      userPickedListRef.current = false;
      backfilledListIdsRef.current.clear();
      listsByIdRef.current = {};
      setListsLoaded(false);
      setUserDocLoaded(false);
      setActiveListReady(false);
      setLastActiveListId(null);
      setActiveListIdState(null);
      setItemsByList({});
      setRememberLastList(true);
      setUser(currentUser);
      setAuthLoading(false);

      if (currentUser?.uid && currentUser?.email) {
        const cleanEmail = currentUser.email.toLowerCase().trim();
        try {
          await setDoc(
            doc(db, 'users', currentUser.uid),
            { email: cleanEmail, updatedAt: serverTimestamp() },
            { merge: true }
          );

          const legacySnap = await getDocs(
            query(collection(db, 'lists'), where('members', 'array-contains', cleanEmail))
          );
          for (const listDoc of legacySnap.docs) {
            const data = listDoc.data();
            const nextMemberUids = Array.from(
              new Set([...(data.memberUids || []), currentUser.uid])
            );
            const updates = {
              memberUids: nextMemberUids,
              members: deleteField(),
            };
            if (data.owner === cleanEmail) {
              updates.ownerUid = currentUser.uid;
              updates.owner = deleteField();
            }
            await updateDoc(doc(db, 'lists', listDoc.id), updates);
          }
        } catch (err) {}
      }
    });
  }, [clearAllItemListeners]);

  // 2. User profile & preferences
  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const allowedDebug = Boolean(data.canDebug);
          setTagsScope(data.tagsScope === 'list' ? 'list' : 'global');
          setTagColors(data.tagColors || {});
          setListColors(data.listColors || {});
          setPersonalLoyaltyCards(data.loyaltyCards || {});
          setCanDebug(allowedDebug);
          setDebugMode(allowedDebug ? Boolean(data.debugMode) : false);
          if (data.language && ['fr', 'nl', 'en'].includes(data.language)) {
            setLanguage(data.language);
          }
          setListOrder(Array.isArray(data.listOrder) ? data.listOrder : []);
          setRememberLastList(
            typeof data.rememberLastList === 'boolean' ? data.rememberLastList : true
          );
          setLastActiveListId(
            typeof data.lastActiveListId === 'string' && data.lastActiveListId.trim()
              ? data.lastActiveListId.trim()
              : null
          );
        } else {
          setTagsScope('global');
          setTagColors({});
          setListColors({});
          setPersonalLoyaltyCards({});
          setCanDebug(false);
          setDebugMode(false);
          setListOrder([]);
          setRememberLastList(true);
          setLastActiveListId(null);
        }
        setUserDocLoaded(true);
      },
      () => {
        setUserDocLoaded(true);
      }
    );
  }, [user]);

  // 3. User lists
  useEffect(() => {
    if (!user?.uid) {
      setLists([]);
      setListsLoaded(false);
      setActiveListReady(false);
      setActiveListIdState(null);
      return;
    }

    const q = query(
      collection(db, 'lists'),
      where('memberUids', 'array-contains', user.uid)
    );

    return onSnapshot(
      q,
      async (snapshot) => {
        const userLists = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (userLists.length === 0) {
          try {
            await addDoc(collection(db, 'lists'), {
              name: 'Home groceries',
              storeId: null,
              tags: [],
              remainingCount: 0,
              ownerUid: user.uid,
              adminUids: [],
              memberUids: [user.uid],
              createdAt: serverTimestamp(),
            });
          } catch (err) {}
          return;
        }

        // Purge les listeners et le cache des listes supprimées ou quittées
        const validIds = new Set(userLists.map((l) => l.id));
        const removedIds = [];

        itemListenersRef.current.forEach((unsub, listId) => {
          if (!validIds.has(listId)) {
            try {
              unsub();
            } catch {}
            itemListenersRef.current.delete(listId);
            delete itemsCacheRef.current[listId];
            removedIds.push(listId);
          }
        });

        if (removedIds.length > 0) {
          setItemsByList((prev) => {
            let changed = false;
            const next = { ...prev };
            removedIds.forEach((id) => {
              if (Object.prototype.hasOwnProperty.call(next, id)) {
                delete next[id];
                changed = true;
              }
            });
            return changed ? next : prev;
          });
        }

        setLists(userLists);
        setListsLoaded(true);
      },
      () => {
        setListsLoaded(true);
      }
    );
  }, [user]);

  // 4. Résolution silencieuse de la liste active avant affichage/chargement des items
  useEffect(() => {
    if (!user?.uid || !userDocLoaded || !listsLoaded) return;

    if (orderedLists.length === 0) {
      setActiveListIdState(null);
      setActiveListReady(true);
      return;
    }

    const matchingSaved =
      rememberLastList && lastActiveListId
        ? orderedLists.find((l) => l.id === lastActiveListId)?.id || null
        : null;

    const targetId = matchingSaved || orderedLists[0].id;

    if (!userPickedListRef.current) {
      if (activeListId !== targetId) {
        setActiveListIdState(targetId);
      }
      setActiveListReady(true);
      return;
    }

    if (activeListId && !orderedLists.some((l) => l.id === activeListId)) {
      setActiveListIdState(targetId);
    }
    setActiveListReady(true);
  }, [
    user?.uid,
    userDocLoaded,
    listsLoaded,
    orderedLists,
    rememberLastList,
    lastActiveListId,
    activeListId,
  ]);

  const selectActiveList = useCallback(
    async (listId) => {
      if (!listId) return;
      userPickedListRef.current = true;
      setActiveListIdState(listId);
      setActiveListReady(true);

      if (rememberLastList) {
        setLastActiveListId(listId);
        if (user?.uid) {
          await setDoc(
            doc(db, 'users', user.uid),
            { lastActiveListId: listId },
            { merge: true }
          ).catch(() => {});
        }
      }
    },
    [user?.uid, rememberLastList]
  );

  const updateRememberLastList = useCallback(
    async (nextValue) => {
      const boolVal = Boolean(nextValue);
      setRememberLastList(boolVal);

      if (boolVal && activeListId) {
        setLastActiveListId(activeListId);
      }

      if (user?.uid) {
        const payload = { rememberLastList: boolVal };
        if (boolVal && activeListId) {
          payload.lastActiveListId = activeListId;
        }
        await setDoc(doc(db, 'users', user.uid), payload, { merge: true }).catch(() => {});
      }
    },
    [user?.uid, activeListId]
  );

  // 4b. Amorçage unique de `remainingCount` pour les listes existantes qui n'ont pas encore ce champ
  useEffect(() => {
    if (!user?.uid || !listsLoaded || lists.length === 0) return;

    lists.forEach((listObj) => {
      if (typeof listObj.remainingCount === 'number') return;
      if (backfilledListIdsRef.current.has(listObj.id)) return;
      if (Object.prototype.hasOwnProperty.call(itemsCacheRef.current, listObj.id)) {
        return;
      }

      backfilledListIdsRef.current.add(listObj.id);

      getDocs(collection(db, 'lists', listObj.id, 'items'))
        .then((snap) => {
          const remaining = snap.docs.filter(
            (d) => !isItemCompleted(d.data())
          ).length;
          return updateDoc(doc(db, 'lists', listObj.id), {
            remainingCount: remaining,
          });
        })
        .catch(() => {});
    });
  }, [user?.uid, listsLoaded, lists]);

  const remainingCountByList = useMemo(() => {
    const map = {};
    lists.forEach((l) => {
      if (Object.prototype.hasOwnProperty.call(itemsByList, l.id)) {
        map[l.id] = (itemsByList[l.id] || []).filter(
          (item) => !isItemCompleted(item)
        ).length;
      } else if (typeof l.remainingCount === 'number') {
        map[l.id] = Math.max(0, l.remainingCount);
      } else {
        map[l.id] = 0;
      }
    });
    return map;
  }, [lists, itemsByList]);

  // 5. Listeners persistants (plafond LRU) + fallback automatique sur le cache en cas de blocage
  useEffect(() => {
    if (!activeListReady || !activeListId) return;

    const listId = activeListId;
    const hasCached = Object.prototype.hasOwnProperty.call(
      itemsCacheRef.current,
      listId
    );

    // Si le listener persistant existe déjà, on le passe en "plus récent" (LRU)
    if (itemListenersRef.current.has(listId)) {
      const existingUnsub = itemListenersRef.current.get(listId);
      itemListenersRef.current.delete(listId);
      itemListenersRef.current.set(listId, existingUnsub);
      return;
    }

    // Plafond LRU : ferme le listener le plus ancien (en gardant son cache mémoire)
    if (itemListenersRef.current.size >= MAX_PERSISTENT_LISTENERS) {
      for (const [oldestId, oldestUnsub] of itemListenersRef.current.entries()) {
        if (oldestId !== listId) {
          try {
            oldestUnsub();
          } catch {}
          itemListenersRef.current.delete(oldestId);
          break;
        }
      }
    }

    // Timeout de sécurité si Firestore met trop longtemps à répondre sur une 1re ouverture
    let fallbackTimer = null;
    if (!hasCached) {
      fallbackTimer = setTimeout(() => {
        setItemsByList((prev) =>
          Object.prototype.hasOwnProperty.call(prev, listId)
            ? prev
            : { ...prev, [listId]: itemsCacheRef.current[listId] || [] }
        );
      }, ITEMS_LOAD_FALLBACK_MS);
    }

    const unsub = onSnapshot(
      collection(db, 'lists', listId, 'items'),
      (snapshot) => {
        console.log(`[Firestore] snapshot ${listId} (${snapshot.size} items)`);
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }

        const loadedItems = snapshot.docs
          .map((d) => {
            const data = d.data();
            const unit = data.unit || 'p';
            const qty = roundQuantity(data.quantity || getUnitConfig(unit).min);
            return {
              id: d.id,
              unit,
              quantity: qty,
              pickedQuantity: roundQuantity(
                data.pickedQuantity ?? (data.checked ? qty : 0)
              ),
              category: 'catOther',
              tag: '',
              note: '',
              ...data,
            };
          })
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

        itemsCacheRef.current[listId] = loadedItems;
        setItemsByList((prev) => ({ ...prev, [listId]: loadedItems }));

        const computedRemaining = loadedItems.filter(
          (item) => !isItemCompleted(item)
        ).length;
        const storedRemaining = listsByIdRef.current[listId]?.remainingCount;
        if (storedRemaining !== computedRemaining) {
          if (listsByIdRef.current[listId]) {
            listsByIdRef.current[listId] = {
              ...listsByIdRef.current[listId],
              remainingCount: computedRemaining,
            };
          }
          updateDoc(doc(db, 'lists', listId), {
            remainingCount: computedRemaining,
          }).catch(() => {});
        }
      },
      () => {
        // Fallback sur le cache simple si le listener bloque (quota, réseau, permission)
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }

        const currentUnsub = itemListenersRef.current.get(listId);
        if (currentUnsub) {
          try {
            currentUnsub();
          } catch {}
          itemListenersRef.current.delete(listId);
        }

        setItemsByList((prev) => ({
          ...prev,
          [listId]: itemsCacheRef.current[listId] || prev[listId] || [],
        }));
      }
    );

    itemListenersRef.current.set(listId, unsub);

    return () => {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
      }
    };
  }, [activeListReady, activeListId]);

  return {
    user,
    authLoading,
    categories: DEFAULT_CATEGORIES,
    language,
    setLanguage,
    canDebug,
    debugMode,
    setDebugMode,
    rememberLastList,
    setRememberLastList: updateRememberLastList,
    lists,
    orderedLists,
    activeListId,
    activeListReady,
    setActiveListId: selectActiveList,
    items,
    itemsLoading,
    remainingCountByList,
    tagsScope,
    setTagsScope,
    tagColors,
    personalLoyaltyCards,
    listColors,
    listOrder,
    setListOrder,
  };
}