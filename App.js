import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  SectionList,
  Modal,
  Alert,
  ActivityIndicator,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useCameraPermissions } from 'expo-camera';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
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
} from 'firebase/firestore';
import appConfig from './app.json';
import { auth, db } from './firebaseConfig';
import {
  CATEGORIES_SCHEMA_VERSION,
  DEFAULT_CATEGORIES,
  getCategoryLabel,
} from './src/constants/categories';
import {
  PERSON_COLORS,
  LIST_COLORS,
  getContrastTextColor,
} from './src/constants/colors';
import {
  UNIT_OPTIONS,
  getUnitConfig,
  roundQuantity,
  parseQuickQuantityAndUnit,
} from './src/constants/units';
import {
  detectStoreFromListName,
  getStoreById,
} from './src/constants/stores';
import {
  detectCategory,
  fetchGenericProductImage,
  getGenericImageUrl,
  lookupBarcode,
} from './src/services/productService';
import { extractOpenFoodFactsNetWeight } from './src/services/unitConversionService';
import {
  SUPPORTED_LANGUAGES,
  detectDeviceLanguage,
  t,
} from './src/i18n/translations';
import SwipeableItemRow from './src/components/SwipeableItemRow';
import EditItemModal from './src/components/EditItemModal';
import PeopleManagerModal from './src/components/PeopleManagerModal';
import ScannerModal from './src/components/ScannerModal';
import PickQuantityModal from './src/components/PickQuantityModal';
import StoreLogo from './src/components/StoreLogo';
import StoreDropdownPicker from './src/components/StoreDropdownPicker';
import LoyaltyCardModal from './src/components/LoyaltyCardModal';
import WalletScreen from './src/components/WalletScreen';
import AuthScreen from './src/components/AuthScreen';

const normalizeRecipientKey = (name) =>
  String(name || '').trim().toLowerCase();

const dedupeRecipients = (namesList = []) => {
  const seen = new Map();
  namesList.forEach((raw) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = normalizeRecipientKey(clean);
    if (!seen.has(key)) {
      seen.set(key, clean);
    }
  });
  return Array.from(seen.values());
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [language, setLanguage] = useState(() => detectDeviceLanguage());
  const [canDebug, setCanDebug] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [linkingGuestModal, setLinkingGuestModal] = useState(false);

  const [lists, setLists] = useState([]);
  const [activeListId, setActiveListId] = useState(null);
  const [items, setItems] = useState([]);

  const [textInput, setTextInput] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('p');
  const [newItemNoteInput, setNewItemNoteInput] = useState('');
  const [addPanelOpen, setAddPanelOpen] = useState(false);

  const [personFilter, setPersonFilter] = useState(null);
  const [groupMode, setGroupMode] = useState('category');

  const [legacyUserRecipients, setLegacyUserRecipients] = useState([]);
  const [recipientsScope, setRecipientsScope] = useState('global');
  const [recipientColors, setRecipientColors] = useState({});
  const [selectedRecipient, setSelectedRecipient] = useState('');
  const [personalLoyaltyCards, setPersonalLoyaltyCards] = useState({});

  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannerMode, setScannerMode] = useState('product');
  const [scanned, setScanned] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const [globalMenuVisible, setGlobalMenuVisible] = useState(false);
  const [walletScreenVisible, setWalletScreenVisible] = useState(false);
  const [loyaltyModalVisible, setLoyaltyModalVisible] = useState(false);
  const [walletTarget, setWalletTarget] = useState(null);
  const [scannedCardDraft, setScannedCardDraft] = useState(null);

  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [sharedMembers, setSharedMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const [newListModalVisible, setNewListModalVisible] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListStore, setNewListStore] = useState(null);

  const [manageListModalVisible, setManageListModalVisible] = useState(false);
  const [renameListInput, setRenameListInput] = useState('');
  const [editListStore, setEditListStore] = useState(null);

  const [editingItem, setEditingItem] = useState(null);
  const [pickProgressItem, setPickProgressItem] = useState(null);
  const [peopleManagerVisible, setPeopleManagerVisible] = useState(false);

  const [listColors, setListColors] = useState({});
  const [editListColor, setEditListColor] = useState(null);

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
        } else {
          setLegacyUserRecipients([]);
          setRecipientsScope('global');
          setRecipientColors({});
          setListColors({});
          setPersonalLoyaltyCards({});
          setCanDebug(false);
          setDebugMode(false);
        }
      },
      () => {}
    );
  }, [user]);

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

  // Migration unique des anciens users/{uid}.recipients vers lists/{activeListId}.recipients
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

  const activeList = lists.find((l) => l.id === activeListId);
  const isSharedList = (activeList?.memberUids?.length || 1) > 1;
  const isListOwner = Boolean(activeList && activeList.ownerUid === user?.uid);
  const isListAdmin = Boolean(
    isListOwner || (activeList?.adminUids || []).includes(user?.uid)
  );

  const getColorForList = (listId) =>
    (listId && listColors[listId]) || '#0F172A';

  const activeListColor = getColorForList(activeListId);

  const getListColorSectionLabel = () => {
    const translated = t(language, 'listColorLabel');
    if (translated && translated !== 'listColorLabel') return translated;
    if (language === 'nl') return 'Kleur van de lijst (persoonlijk)';
    if (language === 'en') return 'List color (personal)';
    return 'Couleur de la liste (personnelle)';
  };

  const getScopeLabel = (key, fallbackFr, fallbackNl, fallbackEn) => {
    const translated = t(language, key);
    if (translated && translated !== key) return translated;
    if (language === 'nl') return fallbackNl;
    if (language === 'en') return fallbackEn;
    return fallbackFr;
  };

  useEffect(() => {
    if (!shareModalVisible || !activeList?.memberUids?.length) {
      setSharedMembers([]);
      return;
    }

    let cancelled = false;
    const loadMembers = async () => {
      setLoadingMembers(true);
      try {
        const results = await Promise.all(
          activeList.memberUids.map(async (uid) => {
            if (uid === user?.uid && user?.email) {
              return { uid, email: user.email };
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
        if (!cancelled) setSharedMembers(results);
      } finally {
        if (!cancelled) setLoadingMembers(false);
      }
    };

    loadMembers();
    return () => {
      cancelled = true;
    };
  }, [shareModalVisible, activeList?.memberUids, user?.uid, user?.email]);

  const cardModalStoreId = walletTarget ? walletTarget.storeId : activeList?.storeId;
  const cardModalIsShared = walletTarget ? walletTarget.isSharedList : isSharedList;
  const cardModalListId = walletTarget ? walletTarget.listId : activeListId;
  const cardModalStore = getStoreById(cardModalStoreId);

  const cardModalCanEdit = useMemo(() => {
    if (!cardModalIsShared) return true;
    const targetList = lists.find((l) => l.id === cardModalListId);
    if (!targetList || !user?.uid) return false;
    return (
      targetList.ownerUid === user.uid ||
      (targetList.adminUids || []).includes(user.uid)
    );
  }, [cardModalIsShared, cardModalListId, lists, user?.uid]);

  const activePersonalCard = cardModalStoreId
    ? personalLoyaltyCards[cardModalStoreId] || null
    : null;

  const activeLoyaltyCard = useMemo(() => {
    if (!cardModalStoreId) return null;
    if (cardModalIsShared) {
      const targetList = lists.find((l) => l.id === cardModalListId);
      return targetList?.loyaltyCard || null;
    }
    return personalLoyaltyCards[cardModalStoreId] || null;
  }, [cardModalStoreId, cardModalIsShared, cardModalListId, lists, personalLoyaltyCards]);

  const currentListHasCard = Boolean(
    activeList?.storeId &&
      (isSharedList
        ? activeList?.loyaltyCard?.number
        : personalLoyaltyCards[activeList.storeId]?.number)
  );

  const totalSavedCardsCount = useMemo(() => {
    let count = Object.values(personalLoyaltyCards || {}).filter((c) => c?.number).length;
    (lists || []).forEach((l) => {
      if ((l.memberUids?.length || 1) > 1 && l.storeId && l.loyaltyCard?.number) {
        if (personalLoyaltyCards?.[l.storeId]?.number !== l.loyaltyCard.number) {
          count += 1;
        }
      }
    });
    return count;
  }, [personalLoyaltyCards, lists]);

  const handleSaveLoyaltyCard = async (cardData) => {
    if (!cardModalStoreId || !user?.uid) return;
    if (cardModalIsShared && !cardModalCanEdit) return;

    await setDoc(
      doc(db, 'users', user.uid),
      {
        loyaltyCards: {
          [cardModalStoreId]: {
            number: String(cardData.number),
            format: cardData.format,
            updatedAt: Date.now(),
          },
        },
      },
      { merge: true }
    );

    if (cardModalIsShared && cardModalListId) {
      await updateDoc(doc(db, 'lists', cardModalListId), {
        loyaltyCard: {
          number: String(cardData.number),
          format: cardData.format,
        },
      });
    }
  };

  const handleDeleteLoyaltyCard = async () => {
    if (!cardModalStoreId || !user?.uid) return;
    if (cardModalIsShared && !cardModalCanEdit) return;

    if (cardModalIsShared && cardModalListId) {
      await updateDoc(doc(db, 'lists', cardModalListId), {
        loyaltyCard: deleteField(),
      });
    } else {
      await updateDoc(doc(db, 'users', user.uid), {
        [`loyaltyCards.${cardModalStoreId}`]: deleteField(),
      });
    }
  };

  // Source unique des destinataires : lists/{listId}.recipients (mode Global ou Par liste)
  const scopedRecipients = useMemo(() => {
    if (recipientsScope === 'list') {
      return dedupeRecipients(activeList?.recipients || []);
    }
    const allFromLists = lists.flatMap((l) =>
      Array.isArray(l.recipients) ? l.recipients : []
    );
    return dedupeRecipients([
      ...(activeList?.recipients || []),
      ...allFromLists,
    ]);
  }, [recipientsScope, activeList?.recipients, lists]);

  const allRecipients = useMemo(() => {
    const itemRecipients = items
      .map((i) => i.recipient)
      .filter((r) => r && r.trim());
    return dedupeRecipients([...scopedRecipients, ...itemRecipients]);
  }, [scopedRecipients, items]);

  const resolveCanonicalRecipient = (rawName) => {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    const key = normalizeRecipientKey(clean);
    const existing = allRecipients.find(
      (r) => normalizeRecipientKey(r) === key
    );
    return existing || clean;
  };

  const ensureRecipientInActiveList = async (rawName) => {
    const canonical = resolveCanonicalRecipient(rawName);
    if (!canonical || !activeListId) return canonical;
    const currentListRecipients = Array.isArray(activeList?.recipients)
      ? activeList.recipients
      : [];
    const alreadyInList = currentListRecipients.some(
      (r) => normalizeRecipientKey(r) === normalizeRecipientKey(canonical)
    );
    if (!alreadyInList) {
      await updateDoc(doc(db, 'lists', activeListId), {
        recipients: arrayUnion(canonical),
      }).catch(() => {});
    }
    return canonical;
  };

  const selfColor = recipientColors['self'] || '#0F172A';

  const getColorForPerson = (personName) => {
    if (!personName) return selfColor;
    if (recipientColors[personName]) return recipientColors[personName];

    const key = normalizeRecipientKey(personName);
    const matchedColorEntry = Object.entries(recipientColors).find(
      ([k]) => k !== 'self' && normalizeRecipientKey(k) === key
    );
    if (matchedColorEntry) return matchedColorEntry[1];

    const idx = allRecipients.findIndex(
      (r) => normalizeRecipientKey(r) === key
    );
    return PERSON_COLORS[(idx >= 0 ? idx + 1 : 1) % PERSON_COLORS.length];
  };

  const togglePersonFilter = (filterKey) => {
    setPersonFilter((prev) => {
      if (filterKey === '__SELF__') {
        return prev === '__SELF__' ? null : '__SELF__';
      }
      return prev &&
        prev !== '__SELF__' &&
        normalizeRecipientKey(prev) === normalizeRecipientKey(filterKey)
        ? null
        : filterKey;
    });
  };

  const filteredItems = useMemo(() => {
    if (!personFilter) return items;
    if (personFilter === '__SELF__') {
      return items.filter((i) => !i.recipient || !i.recipient.trim());
    }
    const filterKey = normalizeRecipientKey(personFilter);
    return items.filter(
      (i) => normalizeRecipientKey(i.recipient) === filterKey
    );
  }, [items, personFilter]);

  const checkedCount = filteredItems.filter((i) => i.checked).length;

  const safeCategories = useMemo(
    () => (Array.isArray(categories) ? categories : DEFAULT_CATEGORIES || []),
    [categories]
  );

  const sections = useMemo(() => {
    const isItemCompleted = (item) => {
      const qty = item.quantity || 1;
      const picked = item.pickedQuantity ?? (item.checked ? qty : 0);
      return Boolean(item.checked || picked >= qty);
    };

    const pendingItems = filteredItems.filter((i) => !isItemCompleted(i));
    const completedItems = filteredItems.filter((i) => isItemCompleted(i));

    let resultSections = [];

    if (groupMode === 'person') {
      const groupsMap = new Map();
      const selfItems = pendingItems.filter((i) => !i.recipient || !i.recipient.trim());
      if (selfItems.length > 0) {
        const selfLabel = t(language, 'myPersonalShopping');
        groupsMap.set('__SELF_GROUP__', {
          id: '__SELF_GROUP__',
          displayTitle: selfLabel,
          icon: 'home-outline',
          color: selfColor,
          data: selfItems,
        });
      }

      pendingItems.forEach((item) => {
        const canonicalPerson = resolveCanonicalRecipient(item.recipient);
        if (!canonicalPerson) return;
        const personKey = normalizeRecipientKey(canonicalPerson);
        if (!groupsMap.has(personKey)) {
          groupsMap.set(personKey, {
            id: `person_${personKey}`,
            displayTitle: `${t(language, 'forPerson')} ${canonicalPerson}`,
            icon: 'person-circle-outline',
            color: getColorForPerson(canonicalPerson),
            data: [],
          });
        }
        groupsMap.get(personKey).data.push(item);
      });

      resultSections = Array.from(groupsMap.values());
    } else {
      const knownIds = safeCategories.map((c) => c.id);
      const grouped = safeCategories
        .map((cat) => ({
          ...cat,
          displayTitle: getCategoryLabel(cat, language),
          data: pendingItems.filter((item) => (item.category || 'Autres') === cat.id),
        }))
        .filter((sec) => sec.data.length > 0);

      const orphanItems = pendingItems.filter(
        (item) => !knownIds.includes(item.category || 'Autres')
      );
      if (orphanItems.length > 0) {
        grouped.push({
          id: 'Autres',
          displayTitle: getCategoryLabel('Autres', language),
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
  }, [filteredItems, safeCategories, groupMode, recipientColors, language, allRecipients]);

  const saveRecipientName = async (name, chosenColor = null) => {
    const canonical = await ensureRecipientInActiveList(name);
    if (!canonical || !user?.uid) return;

    const colorToSave =
      chosenColor ||
      getColorForPerson(canonical) ||
      PERSON_COLORS[(allRecipients.length + 1) % PERSON_COLORS.length];

    await setDoc(
      doc(db, 'users', user.uid),
      {
        recipientColors: { [canonical]: colorToSave },
      },
      { merge: true }
    );
  };

  const handleChangePersonColor = async (personKey, newColor) => {
    if (!user?.uid) return;
    const safeKey =
      personKey === '__SELF__' ? 'self' : resolveCanonicalRecipient(personKey);
    await setDoc(
      doc(db, 'users', user.uid),
      { recipientColors: { [safeKey]: newColor } },
      { merge: true }
    );
  };

  const handleRenamePerson = async (oldClean, newClean) => {
    const cleanNew = String(newClean || '').trim();
    if (!cleanNew || !user?.uid) return;
    const oldKey = normalizeRecipientKey(oldClean);

    const preservedColor = getColorForPerson(oldClean) || PERSON_COLORS[1];
    const updatedColors = { ...recipientColors };
    Object.keys(updatedColors).forEach((k) => {
      if (k !== 'self' && normalizeRecipientKey(k) === oldKey) {
        delete updatedColors[k];
      }
    });
    updatedColors[cleanNew] = preservedColor;

    await setDoc(
      doc(db, 'users', user.uid),
      { recipientColors: updatedColors },
      { merge: true }
    );

    const targetLists =
      recipientsScope === 'global'
        ? lists
        : lists.filter((l) => l.id === activeListId);

    for (const targetList of targetLists) {
      const currentRecs = Array.isArray(targetList.recipients)
        ? targetList.recipients
        : [];
      const hasOld = currentRecs.some(
        (r) => normalizeRecipientKey(r) === oldKey
      );
      if (hasOld || targetList.id === activeListId) {
        const nextRecs = dedupeRecipients(
          currentRecs.map((r) =>
            normalizeRecipientKey(r) === oldKey ? cleanNew : r
          )
        );
        if (
          targetList.id === activeListId &&
          !nextRecs.some(
            (r) => normalizeRecipientKey(r) === normalizeRecipientKey(cleanNew)
          )
        ) {
          nextRecs.push(cleanNew);
        }
        await updateDoc(doc(db, 'lists', targetList.id), {
          recipients: nextRecs,
        }).catch(() => {});
      }
    }

    if (activeListId) {
      const batch = writeBatch(db);
      items
        .filter((i) => normalizeRecipientKey(i.recipient) === oldKey)
        .forEach((i) => {
          batch.update(doc(db, 'lists', activeListId, 'items', i.id), {
            recipient: cleanNew,
          });
        });
      await batch.commit();
    }

    if (normalizeRecipientKey(selectedRecipient) === oldKey) {
      setSelectedRecipient(cleanNew);
    }
    if (
      personFilter &&
      personFilter !== '__SELF__' &&
      normalizeRecipientKey(personFilter) === oldKey
    ) {
      setPersonFilter(cleanNew);
    }
  };

  const handleDeletePerson = (personName) => {
    const targetKey = normalizeRecipientKey(personName);
    Alert.alert(
      t(language, 'deletePersonTitle'),
      t(language, 'deletePersonConfirm', { name: personName }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'delete'),
          style: 'destructive',
          onPress: async () => {
            const targetLists =
              recipientsScope === 'global'
                ? lists
                : lists.filter((l) => l.id === activeListId);

            for (const targetList of targetLists) {
              const currentRecs = Array.isArray(targetList.recipients)
                ? targetList.recipients
                : [];
              const filteredRecs = currentRecs.filter(
                (r) => normalizeRecipientKey(r) !== targetKey
              );
              if (filteredRecs.length !== currentRecs.length) {
                await updateDoc(doc(db, 'lists', targetList.id), {
                  recipients: filteredRecs,
                }).catch(() => {});
              }
            }

            if (user?.uid) {
              const colorUpdates = {};
              Object.keys(recipientColors).forEach((k) => {
                if (k !== 'self' && normalizeRecipientKey(k) === targetKey) {
                  colorUpdates[`recipientColors.${k}`] = deleteField();
                }
              });
              if (Object.keys(colorUpdates).length > 0) {
                await updateDoc(doc(db, 'users', user.uid), colorUpdates).catch(
                  () => {}
                );
              }
            }

            if (normalizeRecipientKey(selectedRecipient) === targetKey) {
              setSelectedRecipient('');
            }
            if (
              personFilter &&
              personFilter !== '__SELF__' &&
              normalizeRecipientKey(personFilter) === targetKey
            ) {
              setPersonFilter(null);
            }
          },
        },
      ]
    );
  };

  const handleSaveEditedItem = async (itemId, updatedPayload) => {
    const targetId = typeof itemId === 'string' ? itemId : editingItem?.id;
    if (!targetId || !activeListId) return;

    const targetItem = items.find((i) => i.id === targetId) || editingItem;
    const payload =
      updatedPayload && typeof updatedPayload === 'object' && !Array.isArray(updatedPayload)
        ? updatedPayload
        : itemId && typeof itemId === 'object'
        ? itemId
        : {};

    const cleanName = String(payload.name ?? targetItem?.name ?? '').trim();
    if (!cleanName) return;

    const newUnit = payload.unit || targetItem?.unit || 'p';
    const uCfg = getUnitConfig(newUnit);
    const parsedQty = parseFloat(
      String(payload.quantity ?? targetItem?.quantity ?? uCfg.min).replace(',', '.')
    );
    const validQty =
      !isNaN(parsedQty) && parsedQty > 0 ? roundQuantity(parsedQty) : uCfg.min;

    const parsedWeight = parseFloat(
      String(payload.unitWeight ?? '').replace(',', '.')
    );
    const validUnitWeight =
      !isNaN(parsedWeight) && parsedWeight > 0 ? parsedWeight : null;

    const rawRecipient = payload.recipient ?? targetItem?.recipient ?? '';
    const canonicalRecipient = await ensureRecipientInActiveList(rawRecipient);

    const updates = {
      name: cleanName,
      quantity: validQty,
      unit: newUnit,
      unitWeight: validUnitWeight,
      unitWeightType: validUnitWeight
        ? payload.unitWeightType || targetItem?.unitWeightType || 'g'
        : null,
      category: payload.category || targetItem?.category || 'Autres',
      recipient: canonicalRecipient,
      note: String(payload.note ?? targetItem?.note ?? '').trim(),
    };

    if (Object.prototype.hasOwnProperty.call(payload, 'image')) {
      updates.image = payload.image;
    } else if (
      targetItem &&
      !targetItem.barcode &&
      updates.name.toLowerCase() !== targetItem.name.toLowerCase()
    ) {
      const localGeneric = getGenericImageUrl(updates.name);
      if (localGeneric) {
        updates.image = localGeneric;
      } else {
        const fetchedImg = await fetchGenericProductImage(updates.name, language);
        updates.image = fetchedImg || null;
      }
    }

    setEditingItem(null);
    await updateDoc(doc(db, 'lists', activeListId, 'items', targetId), updates);

    try {
      const cleanKey = updates.name.toLowerCase().trim().replace(/\//g, '-');
      if (cleanKey) {
        await setDoc(doc(db, 'lists', activeListId, 'preferences', cleanKey), {
          category: updates.category,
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
        if (payload.resetBarcodePref) {
          await deleteDoc(barcodePrefRef);
        } else {
          await setDoc(barcodePrefRef, {
            name: updates.name,
            category: updates.category,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {}
  };

  const handleCreateList = async () => {
    const name = newListName.trim();
    if (!name || !user?.uid) return;

    const alreadyExists = lists.some(
      (l) => (l.name || '').trim().toLowerCase() === name.toLowerCase()
    );
    if (alreadyExists) {
      Alert.alert(
        t(language, 'nameAlreadyUsedTitle'),
        t(language, 'listNameExistsMsg', { name })
      );
      return;
    }

    const finalStoreId = newListStore || detectStoreFromListName(name) || null;

    const docRef = await addDoc(collection(db, 'lists'), {
      name,
      storeId: finalStoreId,
      recipients: [],
      ownerUid: user.uid,
      adminUids: [],
      memberUids: [user.uid],
      createdAt: serverTimestamp(),
    });
    setActiveListId(docRef.id);
    setNewListName('');
    setNewListStore(null);
    setNewListModalVisible(false);
  };

  const savePersonalListColor = async (listId, color) => {
    if (!user?.uid || !listId) return;
    if (color) {
      await setDoc(
        doc(db, 'users', user.uid),
        { listColors: { [listId]: color } },
        { merge: true }
      );
    } else {
      await updateDoc(doc(db, 'users', user.uid), {
        [`listColors.${listId}`]: deleteField(),
      });
    }
  };

  const handleRenameList = async () => {
    if (!isListAdmin) return;
    const trimmed = renameListInput.trim();
    if (!trimmed || !activeListId) return;

    const alreadyExists = lists.some(
      (l) =>
        l.id !== activeListId &&
        (l.name || '').trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      Alert.alert(
        t(language, 'nameAlreadyUsedTitle'),
        t(language, 'otherListNameExistsMsg', { name: trimmed })
      );
      return;
    }

    await updateDoc(doc(db, 'lists', activeListId), {
      name: trimmed,
      storeId: editListStore || null,
    });
    await savePersonalListColor(activeListId, editListColor);
    setManageListModalVisible(false);
  };

  const handleDeleteList = () => {
    if (!activeListId || !activeList || !isListOwner) return;
    if (lists.length <= 1) {
      Alert.alert(
        t(language, 'actionImpossibleTitle'),
        t(language, 'keepAtLeastOneListMsg')
      );
      return;
    }
    Alert.alert(
      t(language, 'deleteListTitle'),
      t(language, 'deleteListConfirm', { name: activeList.name }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'delete'),
          style: 'destructive',
          onPress: async () => {
            const targetId = activeListId;
            const itemsSnap = await getDocs(
              collection(db, 'lists', targetId, 'items')
            );
            const batch = writeBatch(db);
            itemsSnap.forEach((itemDoc) => batch.delete(itemDoc.ref));
            batch.delete(doc(db, 'lists', targetId));
            await batch.commit();
            if (user?.uid && listColors[targetId]) {
              await savePersonalListColor(targetId, null).catch(() => {});
            }
            setManageListModalVisible(false);
          },
        },
      ]
    );
  };

  const handleLeaveActiveList = () => {
    if (!activeListId || !activeList || isListOwner || !user?.uid) return;
    Alert.alert(
      t(language, 'leaveListTitle'),
      t(language, 'leaveListConfirm', { name: activeList.name }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'leave'),
          style: 'destructive',
          onPress: async () => {
            try {
              const targetId = activeListId;
              await updateDoc(doc(db, 'lists', targetId), {
                memberUids: arrayRemove(user.uid),
                adminUids: arrayRemove(user.uid),
              });
              if (listColors[targetId]) {
                await savePersonalListColor(targetId, null).catch(() => {});
              }
              setManageListModalVisible(false);
              setShareModalVisible(false);
            } catch (err) {
              Alert.alert(
                t(language, 'errorTitle'),
                t(language, 'removeMemberErrorMsg')
              );
            }
          },
        },
      ]
    );
  };

  const handleClearChecked = () => {
    if (!activeListId || checkedCount === 0) return;
    Alert.alert(
      t(language, 'clearPickedTitle'),
      t(language, 'clearPickedConfirm', { count: checkedCount }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'clear'),
          style: 'destructive',
          onPress: async () => {
            const batch = writeBatch(db);
            filteredItems
              .filter((i) => i.checked)
              .forEach((i) =>
                batch.delete(doc(db, 'lists', activeListId, 'items', i.id))
              );
            await batch.commit();
          },
        },
      ]
    );
  };

  const handleShareList = async () => {
    if (!isListAdmin) return;
    const targetEmail = shareEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@') || !activeListId) {
      Alert.alert(
        t(language, 'invalidEmailTitle'),
        t(language, 'invalidEmailMsg')
      );
      return;
    }

    try {
      const userSnap = await getDocs(
        query(collection(db, 'users'), where('email', '==', targetEmail))
      );
      if (userSnap.empty) {
        Alert.alert(
          t(language, 'userNotFoundTitle'),
          t(language, 'userNotFoundMsg')
        );
        return;
      }

      const targetUid = userSnap.docs[0].id;
      await updateDoc(doc(db, 'lists', activeListId), {
        memberUids: arrayUnion(targetUid),
      });
      Alert.alert(
        t(language, 'listSharedTitle'),
        t(language, 'listSharedMsg', { email: targetEmail })
      );
      setShareEmail('');
    } catch (err) {
      Alert.alert(t(language, 'errorTitle'), t(language, 'shareErrorMsg'));
    }
  };

  const handleToggleAdmin = async (member) => {
    if (!activeListId || !isListOwner || !member?.uid || member.uid === user?.uid) return;
    const isCurrentlyAdmin = (activeList?.adminUids || []).includes(member.uid);
    try {
      await updateDoc(doc(db, 'lists', activeListId), {
        adminUids: isCurrentlyAdmin
          ? arrayRemove(member.uid)
          : arrayUnion(member.uid),
      });
    } catch (err) {
      Alert.alert(t(language, 'errorTitle'), t(language, 'shareErrorMsg'));
    }
  };

  const handleRemoveMember = (member) => {
    if (!activeListId || !member?.uid) return;
    const isSelf = member.uid === user?.uid;

    Alert.alert(
      isSelf ? t(language, 'leaveListTitle') : t(language, 'removeMemberTitle'),
      isSelf
        ? t(language, 'leaveListConfirm', { name: activeList?.name || '' })
        : t(language, 'removeMemberConfirm', { email: member.email }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: isSelf ? t(language, 'leave') : t(language, 'remove'),
          style: 'destructive',
          onPress: async () => {
            try {
              const targetId = activeListId;
              await updateDoc(doc(db, 'lists', targetId), {
                memberUids: arrayRemove(member.uid),
                adminUids: arrayRemove(member.uid),
              });
              if (isSelf) {
                if (listColors[targetId]) {
                  await savePersonalListColor(targetId, null).catch(() => {});
                }
                setShareModalVisible(false);
              }
            } catch (err) {
              Alert.alert(
                t(language, 'errorTitle'),
                t(language, 'removeMemberErrorMsg')
              );
            }
          },
        },
      ]
    );
  };

  const resolveCategoryWithMemory = async (productName, apiTags = []) => {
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

  const addManualItem = async () => {
    const trimmedRaw = textInput.trim();
    const trimmedNote = newItemNoteInput.trim();
    if (!trimmedRaw || !activeListId) return;

    const parsed = parseQuickQuantityAndUnit(trimmedRaw, selectedUnit);
    const finalName = parsed.name;
    const finalUnit = parsed.unit;
    const unitCfg = getUnitConfig(finalUnit);
    const initialQty = parsed.quantity ?? unitCfg.min;
    const canonicalRecipient = await ensureRecipientInActiveList(selectedRecipient);

    const existing = items.find(
      (i) =>
        !i.checked &&
        i.name.toLowerCase() === finalName.toLowerCase() &&
        (i.unit || 'p') === finalUnit &&
        normalizeRecipientKey(i.recipient) === normalizeRecipientKey(canonicalRecipient) &&
        !trimmedNote
    );

    setTextInput('');
    setNewItemNoteInput('');
    setSelectedUnit('p');

    if (existing) {
      const increment = parsed.quantity ?? unitCfg.step;
      await updateDoc(doc(db, 'lists', activeListId, 'items', existing.id), {
        quantity: roundQuantity((existing.quantity || unitCfg.min) + increment),
      });
    } else {
      const autoCategory = await resolveCategoryWithMemory(finalName);
      const authorName = user.email ? user.email.split('@')[0] : t(language, 'me');
      const docRef = await addDoc(collection(db, 'lists', activeListId, 'items'), {
        name: finalName,
        brand: t(language, 'addedBy', { name: authorName }),
        image: null,
        quantity: initialQty,
        unit: finalUnit,
        pickedQuantity: 0,
        category: autoCategory,
        recipient: canonicalRecipient,
        note: trimmedNote,
        checked: false,
        createdAtMs: Date.now(),
      });

      fetchGenericProductImage(finalName, language).then((foundImage) => {
        if (foundImage) {
          updateDoc(docRef, { image: foundImage }).catch(() => {});
        }
      });
    }
  };

  const handleOpenScanner = async (mode = 'product') => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          t(language, 'cameraPermissionTitle'),
          t(language, 'cameraPermissionMsg')
        );
        return;
      }
    }
    setScannerMode(mode);
    setScanned(false);
    setScannerVisible(true);
  };

  const handleBarCodeScanned = async ({ data, type }) => {
    if (scanned || !activeListId) return;
    setScanned(true);

    if (scannerMode === 'loyaltyCard') {
      setScannerVisible(false);
      setScannedCardDraft({ number: String(data), format: type });
      setLoyaltyModalVisible(true);
      return;
    }

    setLoadingProduct(true);
    const trimmedNote = newItemNoteInput.trim();

    try {
      let listBarcodePref = null;
      try {
        const barcodePrefSnap = await getDoc(
          doc(db, 'lists', activeListId, 'preferences', `barcode_${data}`)
        );
        if (barcodePrefSnap.exists()) {
          listBarcodePref = barcodePrefSnap.data();
        }
      } catch (err) {}

      const found = await lookupBarcode(data, language);

      if (listBarcodePref || (found && found.name)) {
        const productName = listBarcodePref?.name || found.name;
        const autoCategory =
          listBarcodePref?.category ||
          (await resolveCategoryWithMemory(productName, found?.categoriesTags || []));
        const canonicalRecipient = await ensureRecipientInActiveList(selectedRecipient);

        const existing = items.find(
          (i) =>
            !i.checked &&
            normalizeRecipientKey(i.recipient) ===
              normalizeRecipientKey(canonicalRecipient) &&
            !trimmedNote &&
            (i.barcode === data || i.name.toLowerCase() === productName.toLowerCase())
        );

        if (existing) {
          const uCfg = getUnitConfig(existing.unit || 'p');
          await updateDoc(doc(db, 'lists', activeListId, 'items', existing.id), {
            quantity: roundQuantity((existing.quantity || uCfg.min) + uCfg.step),
          });
        } else {
          const netWeight = found?.rawProduct
            ? extractOpenFoodFactsNetWeight(found.rawProduct)
            : null;

          await addDoc(collection(db, 'lists', activeListId, 'items'), {
            name: productName,
            brand: found?.brand || t(language, 'unknownBrand'),
            image: found?.image || null,
            barcode: data,
            quantity: 1,
            unit: 'p',
            unitWeight: netWeight?.amount || null,
            unitWeightType: netWeight?.unit || null,
            pickedQuantity: 0,
            category: autoCategory,
            recipient: canonicalRecipient,
            note: trimmedNote,
            checked: false,
            createdAtMs: Date.now(),
          });
        }
        setNewItemNoteInput('');
        setScannerVisible(false);
      } else {
        Alert.alert(
          t(language, 'unknownProductTitle'),
          t(language, 'unknownProductMsg', { barcode: data }),
          [{ text: t(language, 'ok'), onPress: () => setScannerVisible(false) }]
        );
      }
    } catch (error) {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg'),
        [{ text: t(language, 'ok'), onPress: () => setScannerVisible(false) }]
      );
    } finally {
      setLoadingProduct(false);
    }
  };

  const changeQuantity = async (item, direction) => {
    if (!activeListId) return;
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

  const handleCheckPress = async (item) => {
    if (!activeListId) return;
    const qty = roundQuantity(item.quantity || 1);
    const nextChecked = !item.checked;
    await updateDoc(doc(db, 'lists', activeListId, 'items', item.id), {
      checked: nextChecked,
      pickedQuantity: nextChecked ? qty : 0,
    });
  };

  const updatePickedProgress = async (
    item,
    newPicked,
    newTotalQty = null,
    newUnit = null
  ) => {
    if (!activeListId || !item) return;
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
    setPickProgressItem(null);
  };

  const deleteItem = async (itemId) => {
    if (!activeListId) return;
    await deleteDoc(doc(db, 'lists', activeListId, 'items', itemId));
  };

  const openManageActiveList = () => {
    if (!activeList) return;
    setRenameListInput(activeList.name);
    setEditListStore(activeList.storeId || null);
    setEditListColor(listColors[activeList.id] || null);
    setManageListModalVisible(true);
  };

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        language={language}
        debugModeEnabled={canDebug && debugMode}
      />
    );
  }

  const activeProgressItem = pickProgressItem
    ? items.find((i) => i.id === pickProgressItem.id) || pickProgressItem
    : null;

  const activeHeaderTextColor = getContrastTextColor(activeListColor);
  const activeHeaderSubColor =
    activeHeaderTextColor === '#FFFFFF'
      ? 'rgba(255, 255, 255, 0.75)'
      : 'rgba(15, 23, 42, 0.72)';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={activeListColor} />

      {walletScreenVisible ? (
        <WalletScreen
          personalCards={personalLoyaltyCards}
          lists={lists}
          language={language}
          blockBackHandler={scannerVisible || loyaltyModalVisible}
          onSelectCard={(entry) => {
            setWalletTarget({
              storeId: entry.storeId,
              isSharedList: entry.isSharedList,
              listId: entry.listId,
            });
            setScannedCardDraft(null);
            setLoyaltyModalVisible(true);
          }}
          onAddNewCardForStore={(storeId) => {
            setWalletTarget({
              storeId,
              isSharedList: false,
              listId: null,
            });
            setScannedCardDraft(null);
            setLoyaltyModalVisible(true);
          }}
          onClose={() => {
            setWalletTarget(null);
            setLoyaltyModalVisible(false);
            setWalletScreenVisible(false);
          }}
        />
      ) : (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
          <View style={[styles.header, { backgroundColor: activeListColor }]}>
            <TouchableOpacity
              style={{ flex: 1, paddingRight: 10 }}
              onPress={openManageActiveList}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <StoreLogo storeId={activeList?.storeId} size={28} />
                <Text
                  style={[styles.headerTitle, { color: activeHeaderTextColor }]}
                  numberOfLines={1}
                >
                  {activeList?.name || 'WeShoppy'}
                </Text>
                {activeList && !isListOwner && (
                  <Ionicons
                    name="people"
                    size={18}
                    color={activeHeaderTextColor === '#FFFFFF' ? '#34D399' : '#059669'}
                  />
                )}
                {isListAdmin && (
                  <Ionicons
                    name="pencil"
                    size={16}
                    color={activeHeaderSubColor}
                  />
                )}
              </View>
              <Text style={[styles.headerSubtitle, { color: activeHeaderSubColor }]}>
                {filteredItems.filter((i) => !i.checked).length} {t(language, 'remaining')} •{' '}
                {checkedCount} {t(language, 'picked')}
                {personFilter
                  ? ` (${personFilter === '__SELF__' ? t(language, 'me') : personFilter})`
                  : ''}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.iconHeaderBtn,
                { backgroundColor: 'rgba(15, 23, 42, 0.28)' },
              ]}
              onPress={() => setGlobalMenuVisible(true)}
            >
              <Ionicons name="menu-outline" size={24} color={activeHeaderTextColor} />
            </TouchableOpacity>
          </View>

          <View style={styles.listsBar}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={lists}
              keyExtractor={(l) => l.id}
              renderItem={({ item }) => {
                const isActive = item.id === activeListId;
                const isInvited = Boolean(item.ownerUid && item.ownerUid !== user?.uid);
                const itemColor = getColorForList(item.id);
                const isCustomColor = Boolean(listColors[item.id]);
                const activeChipTextColor = getContrastTextColor(itemColor);

                return (
                  <TouchableOpacity
                    style={[
                      styles.listChip,
                      { flexDirection: 'row', alignItems: 'center', gap: 6 },
                      isActive
                        ? { backgroundColor: itemColor }
                        : isCustomColor && { borderWidth: 1.5, borderColor: itemColor },
                    ]}
                    onPress={() => setActiveListId(item.id)}
                    onLongPress={() => {
                      setActiveListId(item.id);
                      setRenameListInput(item.name);
                      setEditListStore(item.storeId || null);
                      setEditListColor(listColors[item.id] || null);
                      setManageListModalVisible(true);
                    }}
                  >
                    <StoreLogo storeId={item.storeId} size={18} />
                    {isInvited && (
                      <Ionicons
                        name="people"
                        size={14}
                        color={
                          isActive
                            ? activeChipTextColor === '#FFFFFF'
                              ? '#34D399'
                              : '#059669'
                            : '#059669'
                        }
                      />
                    )}
                    <Text
                      style={[
                        styles.listChipText,
                        isActive && {
                          color: activeChipTextColor,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {item.name}
                      {item.memberUids?.length > 1 ? ` (${item.memberUids.length})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              }}
              ListFooterComponent={
                <TouchableOpacity
                  style={styles.newListChip}
                  onPress={() => {
                    setNewListName('');
                    setNewListStore(null);
                    setNewListModalVisible(true);
                  }}
                >
                  <Ionicons name="add" size={18} color="#0F172A" />
                  <Text style={styles.newListChipText}>{t(language, 'newList')}</Text>
                </TouchableOpacity>
              }
            />
          </View>

          {addPanelOpen && (
            <View style={styles.inputSection}>
              <View style={styles.inputSectionHeader}>
                <Text style={styles.inputSectionTitle}>{t(language, 'addItemTitle')}</Text>
                <TouchableOpacity
                  style={styles.closeAddPanelBtn}
                  onPress={() => setAddPanelOpen(false)}
                >
                  <Ionicons name="close" size={18} color="#065F46" />
                  <Text style={styles.closeAddPanelText}>{t(language, 'close')}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder={
                    selectedRecipient
                      ? `${t(language, 'inputPlaceholder')} (${selectedRecipient})`
                      : t(language, 'inputPlaceholder')
                  }
                  placeholderTextColor="#94A3B8"
                  value={textInput}
                  onChangeText={setTextInput}
                  onSubmitEditing={addManualItem}
                  autoFocus
                />
                <TouchableOpacity style={styles.addBtn} onPress={addManualItem}>
                  <Ionicons name="add" size={26} color="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.scanInlineBtn}
                  onPress={() => handleOpenScanner('product')}
                >
                  <Ionicons name="barcode-outline" size={22} color="#FFFFFF" />
                  <Text style={styles.scanInlineBtnText}>Scan</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.unitBarContent}
              >
                <Text style={styles.recipientBarLabel}>{t(language, 'unit')}</Text>
                {UNIT_OPTIONS.map((u) => {
                  const isSelected = selectedUnit === u.id;
                  return (
                    <TouchableOpacity
                      key={u.id}
                      style={[
                        styles.unitChip,
                        isSelected && styles.unitChipActive,
                      ]}
                      onPress={() => setSelectedUnit(u.id)}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          isSelected && styles.unitChipTextActive,
                        ]}
                      >
                        {u.id}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.noteInputRow}>
                <Ionicons name="chatbubble-ellipses-outline" size={16} color="#94A3B8" />
                <TextInput
                  style={styles.noteInputInline}
                  placeholder={t(language, 'notePlaceholder')}
                  placeholderTextColor="#94A3B8"
                  value={newItemNoteInput}
                  onChangeText={setNewItemNoteInput}
                  onSubmitEditing={addManualItem}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.recipientBarContent}
              >
                <Text style={styles.recipientBarLabel}>{t(language, 'forWho')}</Text>
                <TouchableOpacity
                  style={[
                    styles.personChip,
                    selectedRecipient === ''
                      ? { backgroundColor: selfColor }
                      : { borderWidth: 1.5, borderColor: selfColor },
                  ]}
                  onPress={() => setSelectedRecipient('')}
                >
                  <Text
                    style={[
                      styles.personChipText,
                      selectedRecipient === '' && {
                        color: getContrastTextColor(selfColor),
                        fontWeight: 'bold',
                      },
                    ]}
                  >
                    {t(language, 'me')}
                  </Text>
                </TouchableOpacity>
                {allRecipients.map((person) => {
                  const pColor = getColorForPerson(person);
                  const isSelected =
                    normalizeRecipientKey(selectedRecipient) ===
                    normalizeRecipientKey(person);
                  return (
                    <TouchableOpacity
                      key={normalizeRecipientKey(person)}
                      style={[
                        styles.personChip,
                        isSelected
                          ? { backgroundColor: pColor }
                          : { borderWidth: 1.5, borderColor: pColor },
                      ]}
                      onPress={() => setSelectedRecipient(person)}
                    >
                      <Text
                        style={[
                          styles.personChipText,
                          isSelected && {
                            color: getContrastTextColor(pColor),
                            fontWeight: 'bold',
                          },
                        ]}
                      >
                        {person}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  style={styles.addPersonChip}
                  onPress={() => setPeopleManagerVisible(true)}
                >
                  <Ionicons name="settings-outline" size={13} color="#4338CA" />
                  <Text style={styles.addPersonChipText}>{t(language, 'manage')}</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          )}

          <View style={styles.filterBarContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterBarContent}
            >
              <Ionicons
                name="filter-outline"
                size={15}
                color="#64748B"
                style={{ marginRight: 4 }}
              />
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  personFilter === '__SELF__'
                    ? { backgroundColor: selfColor, borderColor: selfColor }
                    : { borderColor: selfColor, borderWidth: 1.5 },
                ]}
                onPress={() => togglePersonFilter('__SELF__')}
              >
                <View style={styles.filterChipInner}>
                  {personFilter !== '__SELF__' && (
                    <View style={[styles.filterDot, { backgroundColor: selfColor }]} />
                  )}
                  <Text
                    style={[
                      styles.filterChipText,
                      personFilter === '__SELF__' && {
                        color: getContrastTextColor(selfColor),
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {t(language, 'me')} (
                    {items.filter((i) => !i.recipient || !i.recipient.trim()).length})
                  </Text>
                </View>
              </TouchableOpacity>
              {allRecipients.map((person) => {
                const personKey = normalizeRecipientKey(person);
                const count = items.filter(
                  (i) => normalizeRecipientKey(i.recipient) === personKey
                ).length;
                const isSelected =
                  personFilter &&
                  personFilter !== '__SELF__' &&
                  normalizeRecipientKey(personFilter) === personKey;
                const pColor = getColorForPerson(person);
                return (
                  <TouchableOpacity
                    key={personKey}
                    style={[
                      styles.filterChip,
                      isSelected
                        ? { backgroundColor: pColor, borderColor: pColor }
                        : { borderColor: pColor, borderWidth: 1.5 },
                    ]}
                    onPress={() => togglePersonFilter(person)}
                  >
                    <View style={styles.filterChipInner}>
                      {!isSelected && (
                        <View style={[styles.filterDot, { backgroundColor: pColor }]} />
                      )}
                      <Text
                        style={[
                          styles.filterChipText,
                          isSelected && {
                            color: getContrastTextColor(pColor),
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {person} ({count})
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.sortToggleBar}>
            <TouchableOpacity
              style={[
                styles.sortToggleBtn,
                groupMode === 'category' && styles.sortToggleBtnActive,
              ]}
              onPress={() => setGroupMode('category')}
            >
              <Ionicons
                name="grid-outline"
                size={15}
                color={groupMode === 'category' ? '#FFFFFF' : '#475569'}
              />
              <Text
                style={[
                  styles.sortToggleText,
                  groupMode === 'category' && styles.sortToggleTextActive,
                ]}
              >
                {t(language, 'byCategory')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortToggleBtn,
                groupMode === 'person' && styles.sortToggleBtnActiveIndigo,
              ]}
              onPress={() => setGroupMode('person')}
            >
              <Ionicons
                name="people-outline"
                size={15}
                color={groupMode === 'person' ? '#FFFFFF' : '#475569'}
              />
              <Text
                style={[
                  styles.sortToggleText,
                  groupMode === 'person' && styles.sortToggleTextActive,
                ]}
              >
                {t(language, 'byPerson')}
              </Text>
            </TouchableOpacity>
          </View>

          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <SwipeableItemRow
                item={item}
                recipientColor={getColorForPerson((item.recipient || '').trim())}
                language={language}
                onCheckPress={handleCheckPress}
                onPartialPress={(it) => setPickProgressItem(it)}
                onEditPress={setEditingItem}
                onChangeQty={changeQuantity}
                onDelete={deleteItem}
              />
            )}
            renderSectionHeader={({ section }) => (
  <View style={styles.sectionHeader}>
    <View style={styles.sectionHeaderLeft}>
      {section.iconSet === 'mci' ? (
        <MaterialCommunityIcons name={section.icon} size={19} color={section.color} />
      ) : (
        <Ionicons name={section.icon} size={18} color={section.color} />
      )}
      <Text style={[styles.sectionTitle, { color: section.color }]}>
        {section.displayTitle || getCategoryLabel(section.id, language)}
      </Text>
      <Text style={styles.sectionCount}>({section.data.length})</Text>
    </View>

    {section.id === '__PICKED__' && (
      <TouchableOpacity
        style={styles.sectionClearBtn}
        activeOpacity={0.7}
        onPress={handleClearChecked}
      >
        <Ionicons name="trash-outline" size={14} color="#DC2626" />
        <Text style={styles.sectionClearBtnText}>{t(language, 'clear')}</Text>
      </TouchableOpacity>
    )}
  </View>
)}
            contentContainerStyle={styles.listContent}
            stickySectionHeadersEnabled={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="cart-outline" size={64} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>
                  {personFilter
                    ? t(language, 'emptyFilterTitle')
                    : t(language, 'emptyListTitle')}
                </Text>
                <Text style={styles.emptySub}>
                  {personFilter
                    ? t(language, 'emptyFilterSub')
                    : t(language, 'emptyListSub')}
                </Text>
              </View>
            }
          />

          {!addPanelOpen && (
            <TouchableOpacity
              style={[
                styles.fabAddButton,
                { backgroundColor: activeListColor },
              ]}
              activeOpacity={0.85}
              onPress={() => {
                if (personFilter === '__SELF__') setSelectedRecipient('');
                else if (personFilter) setSelectedRecipient(personFilter);
                setAddPanelOpen(true);
              }}
            >
              <Ionicons name="add" size={22} color={activeHeaderTextColor} />
              <Text style={[styles.fabAddText, { color: activeHeaderTextColor }]}>
                {t(language, 'add')}
              </Text>
            </TouchableOpacity>
          )}

          <View style={[styles.bottomContextBar, { backgroundColor: activeListColor }]}>
            {activeList?.storeId && (currentListHasCard || !isSharedList || isListAdmin) && (
              <TouchableOpacity
                style={[
                  styles.bottomActionBtn,
                  currentListHasCard && styles.bottomActionBtnCardActive,
                ]}
                onPress={() => {
                  setWalletTarget(null);
                  setScannedCardDraft(null);
                  setLoyaltyModalVisible(true);
                }}
              >
                <Ionicons
                  name="barcode-outline"
                  size={20}
                  color={currentListHasCard ? '#FFFFFF' : '#34D399'}
                />
                <Text
                  style={[
                    styles.bottomActionText,
                    currentListHasCard && { color: '#FFFFFF', fontWeight: 'bold' },
                  ]}
                >
                  {currentListHasCard ? t(language, 'card') : t(language, 'addCard')}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.bottomActionBtn}
              onPress={() => setShareModalVisible(true)}
            >
              <Ionicons name="person-add-outline" size={20} color="#E2E8F0" />
              <Text style={styles.bottomActionText}>
                {t(language, 'share')}
                {isSharedList ? ` (${activeList.memberUids.length})` : ''}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomIconOnlyBtn}
              onPress={openManageActiveList}
            >
              <Ionicons name="settings-outline" size={20} color="#E2E8F0" />
            </TouchableOpacity>
          </View>

          <Modal
            visible={globalMenuVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setGlobalMenuVisible(false)}
          >
            <TouchableOpacity
              style={styles.menuBackdrop}
              activeOpacity={1}
              onPress={() => setGlobalMenuVisible(false)}
            >
              <View style={styles.globalMenuCard}>
                <View style={styles.globalMenuHeader}>
                  <Text style={styles.globalMenuTitle}>{t(language, 'menuTitle')}</Text>
                  <Text style={styles.globalMenuEmail} numberOfLines={1}>
                    {user?.isAnonymous ? t(language, 'guestModeStatus') : user?.email}
                  </Text>
                </View>

                {(user?.isAnonymous || (canDebug && debugMode)) && (
                  <>
                    <TouchableOpacity
                      style={styles.globalMenuItem}
                      onPress={() => {
                        setGlobalMenuVisible(false);
                        setLinkingGuestModal(true);
                      }}
                    >
                      <View style={[styles.menuIconCircle, { backgroundColor: '#DCFCE7' }]}>
                        <Ionicons name="shield-checkmark-outline" size={20} color="#16A34A" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.globalMenuItemTitle, { color: '#16A34A' }]}>
                          {user?.isAnonymous
                            ? t(language, 'saveAccountTitle')
                            : 'Lier un mot de passe (Debug)'}
                        </Text>
                        <Text style={styles.globalMenuItemSub}>
                          {user?.isAnonymous
                            ? t(language, 'saveAccountSub')
                            : `Ajouter une connexion email à ${user?.email || ''}`}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <View style={styles.menuDivider} />
                  </>
                )}

                <TouchableOpacity
                  style={styles.globalMenuItem}
                  onPress={() => {
                    setGlobalMenuVisible(false);
                    setWalletScreenVisible(true);
                  }}
                >
                  <View style={[styles.menuIconCircle, { backgroundColor: '#ECFDF5' }]}>
                    <Ionicons name="wallet-outline" size={20} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.globalMenuItemTitle}>
                      {t(language, 'walletTitle')}
                    </Text>
                    <Text style={styles.globalMenuItemSub}>
                      {totalSavedCardsCount} {t(language, 'walletSub')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.globalMenuItem}
                  onPress={() => {
                    setGlobalMenuVisible(false);
                    setPeopleManagerVisible(true);
                  }}
                >
                  <View style={[styles.menuIconCircle, { backgroundColor: '#EEF2FF' }]}>
                    <Ionicons name="people-outline" size={20} color="#4338CA" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.globalMenuItemTitle}>
                      {t(language, 'peopleTitle')}
                    </Text>
                    <Text style={styles.globalMenuItemSub}>
                      {t(language, 'peopleSub')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>

                <View style={styles.menuDivider} />

                <View style={styles.languageMenuBox}>
                  <Text style={styles.languageMenuLabel}>
                    {getScopeLabel(
                      'recipientsScopeLabel',
                      'Destinataires',
                      'Ontvangers',
                      'Recipients'
                    )}
                  </Text>
                  <View style={styles.languageChipsRow}>
                    {[
                      {
                        code: 'global',
                        label: getScopeLabel(
                          'recipientsScopeGlobal',
                          'Toutes les listes',
                          'Alle lijsten',
                          'All lists'
                        ),
                      },
                      {
                        code: 'list',
                        label: getScopeLabel(
                          'recipientsScopeList',
                          'Par liste',
                          'Per lijst',
                          'Per list'
                        ),
                      },
                    ].map((opt) => {
                      const isActive = recipientsScope === opt.code;
                      return (
                        <TouchableOpacity
                          key={opt.code}
                          style={[
                            styles.langChip,
                            isActive && styles.langChipActive,
                          ]}
                          onPress={async () => {
                            setRecipientsScope(opt.code);
                            if (user?.uid) {
                              await setDoc(
                                doc(db, 'users', user.uid),
                                { recipientsScope: opt.code },
                                { merge: true }
                              );
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.langChipText,
                              isActive && styles.langChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.menuDivider} />

                <View style={styles.languageMenuBox}>
                  <Text style={styles.languageMenuLabel}>
                    {t(language, 'languageLabel')}
                  </Text>
                  <View style={styles.languageChipsRow}>
                    {SUPPORTED_LANGUAGES.map((item) => {
                      const isActive = language === item.code;
                      return (
                        <TouchableOpacity
                          key={item.code}
                          style={[
                            styles.langChip,
                            isActive && styles.langChipActive,
                          ]}
                          onPress={async () => {
                            setLanguage(item.code);
                            if (user?.uid) {
                              await setDoc(
                                doc(db, 'users', user.uid),
                                { language: item.code },
                                { merge: true }
                              );
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.langChipText,
                              isActive && styles.langChipTextActive,
                            ]}
                          >
                            {item.code.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.menuDivider} />

                {canDebug && (
                  <>
                    <TouchableOpacity
                      style={styles.globalMenuItem}
                      onPress={async () => {
                        const nextDebug = !debugMode;
                        setDebugMode(nextDebug);
                        if (user?.uid) {
                          await setDoc(
                            doc(db, 'users', user.uid),
                            { debugMode: nextDebug },
                            { merge: true }
                          );
                        }
                      }}
                    >
                      <View
                        style={[
                          styles.menuIconCircle,
                          { backgroundColor: debugMode ? '#FEF3C7' : '#F1F5F9' },
                        ]}
                      >
                        <Ionicons
                          name="bug-outline"
                          size={20}
                          color={debugMode ? '#D97706' : '#64748B'}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.globalMenuItemTitle}>
                          {t(language, 'debugModeTitle')}
                        </Text>
                        <Text style={styles.globalMenuItemSub}>
                          {debugMode
                            ? t(language, 'debugModeOn')
                            : t(language, 'debugModeOff')}
                        </Text>
                      </View>
                      <Ionicons
                        name={debugMode ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={debugMode ? '#10B981' : '#CBD5E1'}
                      />
                    </TouchableOpacity>

                    <View style={styles.menuDivider} />
                  </>
                )}

                <TouchableOpacity
                  style={styles.globalMenuItem}
                  onPress={() => {
                    setGlobalMenuVisible(false);
                    if (user?.isAnonymous) {
                      Alert.alert(
                        t(language, 'guestLogoutWarningTitle'),
                        t(language, 'guestLogoutWarningMsg'),
                        [
                          { text: t(language, 'cancel'), style: 'cancel' },
                          {
                            text: t(language, 'saveAccountTitle'),
                            onPress: () => setLinkingGuestModal(true),
                          },
                          {
                            text: t(language, 'leaveAnywayBtn'),
                            style: 'destructive',
                            onPress: () => signOut(auth),
                          },
                        ]
                      );
                    } else {
                      signOut(auth);
                    }
                  }}
                >
                  <View style={[styles.menuIconCircle, { backgroundColor: '#FEE2E2' }]}>
                    <Ionicons name="log-out-outline" size={20} color="#DC2626" />
                  </View>
                  <Text style={[styles.globalMenuItemTitle, { color: '#DC2626' }]}>
                    {t(language, 'logout')}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.versionFooterText}>
                  WeShoppy v{appConfig.expo.version}
                </Text>
              </View>
            </TouchableOpacity>
          </Modal>

          <EditItemModal
            item={editingItem}
            categories={safeCategories}
            allRecipients={allRecipients}
            language={language}
            debugMode={canDebug && debugMode}
            onClose={() => setEditingItem(null)}
            onSave={handleSaveEditedItem}
          />

          <PeopleManagerModal
            visible={peopleManagerVisible}
            savedRecipients={allRecipients}
            recipientColors={recipientColors}
            items={items}
            language={language}
            onClose={() => setPeopleManagerVisible(false)}
            onAddPerson={async (name, color) => {
              await saveRecipientName(name, color);
              setSelectedRecipient(resolveCanonicalRecipient(name));
            }}
            onRenamePerson={handleRenamePerson}
            onChangePersonColor={handleChangePersonColor}
            onDeletePerson={handleDeletePerson}
            onSelectPerson={setSelectedRecipient}
          />

          <PickQuantityModal
            item={activeProgressItem}
            language={language}
            onClose={() => setPickProgressItem(null)}
            onConfirm={updatePickedProgress}
          />

          <Modal visible={manageListModalVisible} transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>
                  {t(language, 'manageListTitle')}
                </Text>

                {isListAdmin ? (
                  <>
                    <TextInput
                      style={styles.authInput}
                      placeholder={t(language, 'listNamePlaceholder')}
                      placeholderTextColor="#94A3B8"
                      value={renameListInput}
                      onChangeText={(txt) => {
                        setRenameListInput(txt);
                        const detected = detectStoreFromListName(txt);
                        if (detected) setEditListStore(detected);
                      }}
                    />

                    <StoreDropdownPicker
                      selectedStoreId={editListStore}
                      onSelectStore={setEditListStore}
                      currentListName={renameListInput}
                      language={language}
                      onAutoFillName={setRenameListInput}
                    />
                  </>
                ) : (
                  <Text style={styles.modalSub}>
                    {t(language, 'memberManageHint')}
                  </Text>
                )}

                <Text style={styles.colorPickerLabel}>
                  {getListColorSectionLabel()}
                </Text>
                <View style={styles.colorSwatchesGrid}>
                  {[LIST_COLORS.slice(0, 8), LIST_COLORS.slice(8, 16)].map(
                    (rowColors, rowIndex) => (
                      <View key={rowIndex} style={styles.colorSwatchesRow}>
                        {rowColors.map((hex) => {
                          const currentSelected = editListColor || '#0F172A';
                          const isSelected =
                            currentSelected.toLowerCase() === hex.toLowerCase();
                          return (
                            <TouchableOpacity
                              key={hex}
                              style={[
                                styles.colorSwatch,
                                { backgroundColor: hex },
                                isSelected && styles.colorSwatchSelected,
                              ]}
                              onPress={() =>
                                setEditListColor(hex === '#0F172A' ? null : hex)
                              }
                            >
                              {isSelected && (
                                <Ionicons
                                  name="checkmark"
                                  size={15}
                                  color={getContrastTextColor(hex)}
                                />
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )
                  )}
                </View>

                <View style={styles.modalBtnsRight}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setManageListModalVisible(false)}
                  >
                    <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.confirmBtn}
                    onPress={async () => {
                      if (isListAdmin) {
                        await handleRenameList();
                      } else {
                        await savePersonalListColor(activeListId, editListColor);
                        setManageListModalVisible(false);
                      }
                    }}
                  >
                    <Text style={styles.confirmBtnText}>{t(language, 'save')}</Text>
                  </TouchableOpacity>
                </View>

                {isListOwner ? (
                  <TouchableOpacity style={styles.deleteListFullBtn} onPress={handleDeleteList}>
                    <Ionicons name="trash-outline" size={17} color="#EF4444" />
                    <Text style={styles.deleteListBtnText}>
                      {t(language, 'deleteThisList')}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.deleteListFullBtn}
                    onPress={handleLeaveActiveList}
                  >
                    <Ionicons name="exit-outline" size={17} color="#EF4444" />
                    <Text style={styles.deleteListBtnText}>
                      {t(language, 'leaveThisList')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </Modal>

          <Modal visible={shareModalVisible} transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>
                  {t(language, 'shareListTitle', { name: activeList?.name || '' })}
                </Text>
                <Text style={styles.modalSub}>
                  {t(language, 'sharedWithCount', {
                    count: activeList?.memberUids?.length || 1,
                  })}
                </Text>

                {isListAdmin && (
                  <>
                    <TextInput
                      style={styles.authInput}
                      placeholder={t(language, 'shareEmailPlaceholder')}
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={shareEmail}
                      onChangeText={setShareEmail}
                    />
                    <View style={styles.modalBtnsRight}>
                      <TouchableOpacity
                        style={styles.cancelBtn}
                        onPress={() => setShareModalVisible(false)}
                      >
                        <Text style={styles.cancelBtnText}>{t(language, 'close')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.confirmBtn} onPress={handleShareList}>
                        <Text style={styles.confirmBtnText}>{t(language, 'share')}</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                <View style={styles.sharedMembersDivider} />

                {loadingMembers ? (
                  <ActivityIndicator
                    size="small"
                    color="#10B981"
                    style={{ marginVertical: 10 }}
                  />
                ) : (
                  <ScrollView style={styles.sharedMembersList}>
                    {sharedMembers.map((member) => {
                      const isOwner = member.uid === activeList?.ownerUid;
                      const isCoManager =
                        !isOwner && (activeList?.adminUids || []).includes(member.uid);
                      const isSelf = member.uid === user?.uid;

                      const canToggleAdmin = isListOwner && !isSelf;
                      const canRemove =
                        (isListOwner && !isSelf) ||
                        (!isListOwner && isListAdmin && !isOwner && !isCoManager && !isSelf) ||
                        (!isListOwner && isSelf);

                      return (
                        <View key={member.uid} style={styles.sharedMemberRow}>
                          <Ionicons
                            name="person-circle-outline"
                            size={20}
                            color="#64748B"
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.sharedMemberEmail} numberOfLines={1}>
                              {member.email}
                            </Text>
                            {isOwner && (
                              <Text style={styles.ownerRoleText}>
                                {t(language, 'ownerBadge')}
                              </Text>
                            )}
                            {isCoManager && (
                              <Text style={styles.coManagerRoleText}>
                                {t(language, 'coManagerBadge')}
                              </Text>
                            )}
                          </View>

                          {canToggleAdmin && (
                            <TouchableOpacity
                              style={styles.roleActionBtn}
                              onPress={() => handleToggleAdmin(member)}
                            >
                              <Ionicons
                                name={isCoManager ? 'shield-checkmark' : 'shield-outline'}
                                size={18}
                                color={isCoManager ? '#4338CA' : '#94A3B8'}
                              />
                            </TouchableOpacity>
                          )}

                          {canRemove && (
                            <TouchableOpacity
                              style={styles.removeMemberBtn}
                              onPress={() => handleRemoveMember(member)}
                            >
                              <Ionicons
                                name={isSelf ? 'exit-outline' : 'trash-outline'}
                                size={18}
                                color="#EF4444"
                              />
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </ScrollView>
                )}

                {!isListAdmin && (
                  <View style={styles.modalBtnsRight}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => setShareModalVisible(false)}
                    >
                      <Text style={styles.cancelBtnText}>{t(language, 'close')}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </Modal>

          <Modal visible={newListModalVisible} transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t(language, 'newListTitle')}</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder={t(language, 'newListPlaceholder')}
                  placeholderTextColor="#94A3B8"
                  value={newListName}
                  onChangeText={(txt) => {
                    setNewListName(txt);
                    const detected = detectStoreFromListName(txt);
                    if (detected) setNewListStore(detected);
                  }}
                />

                <StoreDropdownPicker
                  selectedStoreId={newListStore}
                  onSelectStore={setNewListStore}
                  currentListName={newListName}
                  language={language}
                  onAutoFillName={setNewListName}
                />

                <View style={styles.modalBtnsRight}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      setNewListName('');
                      setNewListStore(null);
                      setNewListModalVisible(false);
                    }}
                  >
                    <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.confirmBtn} onPress={handleCreateList}>
                    <Text style={styles.confirmBtnText}>{t(language, 'create')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          <Modal visible={linkingGuestModal} animationType="slide">
            <AuthScreen
              isLinkingGuest={true}
              language={language}
              debugModeEnabled={canDebug && debugMode}
              onCancelLink={() => setLinkingGuestModal(false)}
            />
          </Modal>
        </SafeAreaView>
      )}

      {/* Global overlays accessible from BOTH Lists screen and WalletScreen */}
      <ScannerModal
        visible={scannerVisible}
        scanned={scanned}
        loadingProduct={loadingProduct}
        selectedRecipient={selectedRecipient}
        scanMode={scannerMode}
        storeName={cardModalStore?.name || ''}
        language={language}
        onBarCodeScanned={handleBarCodeScanned}
        onClose={() => {
          setScannerVisible(false);
          if (scannerMode === 'loyaltyCard') {
            setLoyaltyModalVisible(true);
          }
        }}
      />

      <LoyaltyCardModal
        visible={loyaltyModalVisible}
        storeId={cardModalStoreId}
        isSharedList={cardModalIsShared}
        canEdit={cardModalCanEdit}
        activeCard={activeLoyaltyCard}
        personalCard={activePersonalCard}
        scannedDraft={scannedCardDraft}
        language={language}
        onClearScannedDraft={() => setScannedCardDraft(null)}
        onRequestScanCard={() => {
          setLoyaltyModalVisible(false);
          handleOpenScanner('loyaltyCard');
        }}
        onSaveCard={handleSaveLoyaltyCard}
        onDeleteCard={handleDeleteLoyaltyCard}
        onClose={() => {
          setScannedCardDraft(null);
          setWalletTarget(null);
          setLoyaltyModalVisible(false);
        }}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF', flexShrink: 1 },
  headerSubtitle: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  iconHeaderBtn: { backgroundColor: '#1E293B', padding: 9, borderRadius: 12 },
  listsBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  listChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
  },
  listChipActive: { backgroundColor: '#0F172A' },
  listChipText: { color: '#475569', fontWeight: '600', fontSize: 13 },
  listChipTextActive: { color: '#FFFFFF' },
  newListChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  newListChipText: { color: '#0F172A', fontWeight: '600', fontSize: 13 },
  inputSection: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
    paddingTop: 12,
    paddingBottom: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#10B981',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  inputSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 8,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  inputSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#065F46',
  },
  closeAddPanelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 3,
  },
  closeAddPanelText: { fontSize: 12, fontWeight: '600', color: '#065F46' },
  inputRow: { flexDirection: 'row', paddingHorizontal: 14, gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 15,
    color: '#0F172A',
  },
  addBtn: {
    backgroundColor: '#0F172A',
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanInlineBtn: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    gap: 4,
  },
  scanInlineBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  unitBarContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
    alignItems: 'center',
    gap: 6,
  },
  unitChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unitChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  unitChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  unitChipTextActive: {
    color: '#FFFFFF',
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginHorizontal: 14,
    marginTop: 8,
    paddingHorizontal: 12,
    height: 38,
    gap: 8,
  },
  noteInputInline: { flex: 1, fontSize: 13, color: '#0F172A' },
  recipientBarContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    alignItems: 'center',
    gap: 6,
  },
  recipientBarLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 2,
  },
  personChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  personChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  addPersonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    gap: 4,
  },
  addPersonChipText: { fontSize: 12, fontWeight: '600', color: '#4338CA' },
  filterBarContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterBarContent: { paddingHorizontal: 14, alignItems: 'center', gap: 6 },
  filterChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipInner: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  filterDot: { width: 8, height: 8, borderRadius: 4 },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  sortToggleBar: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    marginHorizontal: 14,
    marginTop: 8,
    padding: 3,
    borderRadius: 12,
    gap: 4,
  },
  sortToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 9,
    gap: 6,
  },
  sortToggleBtnActive: { backgroundColor: '#0F172A' },
  sortToggleBtnActiveIndigo: { backgroundColor: '#4338CA' },
  sortToggleText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  sortToggleTextActive: { color: '#FFFFFF' },
  listContent: { padding: 12, paddingBottom: 145 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 6,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: { fontSize: 14, fontWeight: 'bold' },
  sectionCount: { fontSize: 12, color: '#94A3B8' },
  sectionClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  sectionClearBtnText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  fabAddButton: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 5,
    elevation: 6,
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  fabAddText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  bottomContextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 8,
  },
  bottomActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 6,
  },
  bottomIconOnlyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  bottomActionBtnCardActive: {
    backgroundColor: '#10B981',
  },
  bottomActionText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 64,
    paddingRight: 16,
  },
  globalMenuCard: {
    width: 285,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  globalMenuHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 4,
  },
  globalMenuTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  globalMenuEmail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  globalMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  menuIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  globalMenuItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  globalMenuItemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  languageMenuBox: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  languageMenuLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  languageChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  langChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  langChipActive: {
    backgroundColor: '#0F172A',
  },
  langChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  langChipTextActive: {
    color: '#FFFFFF',
  },
  versionFooterText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
    paddingTop: 6,
    paddingBottom: 2,
  },
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#475569', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#94A3B8', textAlign: 'center', marginTop: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0F172A', marginBottom: 10 },
  modalSub: { fontSize: 13, color: '#64748B', marginBottom: 10 },
  colorPickerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 6,
    marginBottom: 8,
  },
  colorSwatchesGrid: {
    gap: 8,
    marginBottom: 12,
  },
  colorSwatchesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorSwatchSelected: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
  },
  sharedMembersDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 14,
  },
  sharedMembersList: {
    maxHeight: 180,
  },
  sharedMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    gap: 8,
  },
  sharedMemberEmail: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  ownerRoleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    marginTop: 1,
  },
  coManagerRoleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
    marginTop: 1,
  },
  roleActionBtn: {
    padding: 4,
  },
  removeMemberBtn: {
    padding: 4,
  },
  authInput: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  modalBtnsRight: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelBtnText: { color: '#64748B', fontWeight: '600' },
  confirmBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  confirmBtnText: { color: '#FFFFFF', fontWeight: 'bold' },
  deleteListFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  deleteListBtnText: { color: '#EF4444', fontWeight: '600', fontSize: 14 },
});