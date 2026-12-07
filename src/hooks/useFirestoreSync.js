import { useState, useEffect } from 'react';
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
import { dedupeRecipients } from '../services/listService';

export default function useFirestoreSync() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [language, setLanguage] = useState(() => detectDeviceLanguage());
  const [canDebug, setCanDebug] = useState(false);
  const [debugMode, setDebugMode] = useState(false);

  const [lists, setLists] = useState([]);
  const [activeListId, setActiveListId] = useState(null);
  const [items, setItems] = useState([]);

  const [legacyUserRecipients, setLegacyUserRecipients] = useState([]);
  const [recipientsScope, setRecipientsScope] = useState('global');
  const [recipientColors, setRecipientColors] = useState({});
  const [personalLoyaltyCards, setPersonalLoyaltyCards] = useState({});
  const [listColors, setListColors] = useState({});
  const [listOrder, setListOrder] = useState([]);

  // 1. Auth + migration legacy members -> memberUids
  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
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
          setLegacyUserRecipients(Array.isArray(data.recipients) ? data.recipients : []);
          setRecipientsScope(data.recipientsScope === 'list' ? 'list' : 'global');
          setRecipientColors(data.recipientColors || {});
          setListColors(data.listColors || {});
          setPersonalLoyaltyCards(data.loyaltyCards || {});
          setCanDebug(allowedDebug);
          setDebugMode(allowedDebug ? Boolean(data.debugMode) : false);
          if (data.language && ['fr', 'nl', 'en'].includes(data.language)) {
            setLanguage(data.language);
          }
          setListOrder(Array.isArray(data.listOrder) ? data.listOrder : []);
        } else {
          setLegacyUserRecipients([]);
          setRecipientsScope('global');
          setRecipientColors({});
          setListColors({});
          setPersonalLoyaltyCards({});
          setCanDebug(false);
          setDebugMode(false);
          setListOrder([]);
        }
      },
      () => {}
    );
  }, [user]);

  // 4. User lists
  useEffect(() => {
    if (!user?.uid) {
      setLists([]);
      setActiveListId(null);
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
              recipients: [],
              ownerUid: user.uid,
              adminUids: [],
              memberUids: [user.uid],
              createdAt: serverTimestamp(),
            });
          } catch (err) {}
        } else {
          setLists(userLists);
          setActiveListId((prev) =>
            prev && userLists.some((l) => l.id === prev) ? prev : userLists[0].id
          );
        }
      },
      () => {}
    );
  }, [user]);

  // 5. One-time migration of legacy user recipients -> active list
  useEffect(() => {
    if (!user?.uid || !activeListId || legacyUserRecipients.length === 0) return;
    const targetList = lists.find((l) => l.id === activeListId);
    if (!targetList) return;

    const migrate = async () => {
      try {
        const merged = dedupeRecipients([
          ...(targetList.recipients || []),
          ...legacyUserRecipients,
        ]);
        await updateDoc(doc(db, 'lists', activeListId), {
          recipients: merged,
        });
        await updateDoc(doc(db, 'users', user.uid), {
          recipients: deleteField(),
        });
      } catch (err) {}
    };
    migrate();
  }, [user?.uid, activeListId, legacyUserRecipients, lists]);

  // 6. Active list items
  useEffect(() => {
    if (!activeListId) {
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
              recipient: '',
              note: '',
              ...data,
            };
          })
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setItems(loadedItems);
      },
      () => {}
    );
  }, [activeListId]);

  return {
    user,
    authLoading,
    categories,
    language,
    setLanguage,
    canDebug,
    debugMode,
    setDebugMode,
    lists,
    activeListId,
    setActiveListId,
    items,
    recipientsScope,
    setRecipientsScope,
    recipientColors,
    personalLoyaltyCards,
    listColors,
    listOrder,
    setListOrder,
  };
}