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
import {
  CATEGORIES_SCHEMA_VERSION,
  DEFAULT_CATEGORIES,
} from '../constants/categories';
import { getUnitConfig, roundQuantity } from '../constants/units';
import { detectDeviceLanguage } from '../i18n/translations';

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
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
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
  const [items, setItems] = useState([]);

  const [tagsScope, setTagsScope] = useState('global');
  const [tagColors, setTagColors] = useState({});
  const [personalLoyaltyCards, setPersonalLoyaltyCards] = useState({});
  const [listColors, setListColors] = useState({});
  const [listOrder, setListOrder] = useState([]);

  const userPickedListRef = useRef(false);

  const orderedLists = useMemo(
    () => sortListsByOrder(lists, listOrder),
    [lists, listOrder]
  );

  // 1. Auth + migration legacy members -> memberUids
  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      userPickedListRef.current = false;
      setListsLoaded(false);
      setUserDocLoaded(false);
      setActiveListReady(false);
      setLastActiveListId(null);
      setActiveListIdState(null);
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
  }, []);

  // 2. Categories config
  useEffect(() => {
    if (!user) return;
    const configRef = doc(db, 'config', 'categories');
    return onSnapshot(
      configRef,
      async (docSnap) => {
        const data = docSnap.data();
        if (
          docSnap.exists() &&
          Array.isArray(data?.list) &&
          (data?.version || 1) >= CATEGORIES_SCHEMA_VERSION
        ) {
          setCategories(data.list);
        } else {
          try {
            await setDoc(configRef, {
              version: CATEGORIES_SCHEMA_VERSION,
              list: DEFAULT_CATEGORIES,
              updatedAt: serverTimestamp(),
            });
            setCategories(DEFAULT_CATEGORIES);
          } catch (err) {}
        }
      },
      () => {}
    );
  }, [user]);

  // 3. User profile & preferences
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

  // 4. User lists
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
              ownerUid: user.uid,
              adminUids: [],
              memberUids: [user.uid],
              createdAt: serverTimestamp(),
            });
          } catch (err) {}
          return;
        }

        setLists(userLists);
        setListsLoaded(true);
      },
      () => {
        setListsLoaded(true);
      }
    );
  }, [user]);

  // 5. Résolution silencieuse de la liste active avant affichage/chargement des items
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

  // 6. Active list items (uniquement une fois activeListReady et activeListId prêts)
  useEffect(() => {
    if (!activeListReady || !activeListId) {
      setItems([]);
      return;
    }

    return onSnapshot(
      collection(db, 'lists', activeListId, 'items'),
      (snapshot) => {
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
              category: 'Autres',
              tag: '',
              note: '',
              ...data,
            };
          })
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setItems(loadedItems);
      },
      () => {}
    );
  }, [activeListReady, activeListId]);

  return {
    user,
    authLoading,
    categories,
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
    tagsScope,
    setTagsScope,
    tagColors,
    personalLoyaltyCards,
    listColors,
    listOrder,
    setListOrder,
  };
}