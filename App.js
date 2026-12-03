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
import { Ionicons } from '@expo/vector-icons';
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
import { auth, db } from './firebaseConfig';
import {
  CATEGORIES_SCHEMA_VERSION,
  DEFAULT_CATEGORIES,
} from './src/constants/categories';
import {
  PERSON_COLORS,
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
} from './src/services/productService';
import { extractOpenFoodFactsNetWeight } from './src/services/unitConversionService';
import SwipeableItemRow from './src/components/SwipeableItemRow';
import EditItemModal from './src/components/EditItemModal';
import PeopleManagerModal from './src/components/PeopleManagerModal';
import ScannerModal from './src/components/ScannerModal';
import PickQuantityModal from './src/components/PickQuantityModal';
import StoreLogo from './src/components/StoreLogo';
import StoreDropdownPicker from './src/components/StoreDropdownPicker';
import LoyaltyCardModal from './src/components/LoyaltyCardModal';
import AuthScreen from './src/components/AuthScreen';

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  const [lists, setLists] = useState([]);
  const [activeListId, setActiveListId] = useState(null);
  const [items, setItems] = useState([]);

  const [textInput, setTextInput] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('p');
  const [newItemNoteInput, setNewItemNoteInput] = useState('');
  const [addPanelOpen, setAddPanelOpen] = useState(false);

  const [personFilter, setPersonFilter] = useState(null);
  const [groupMode, setGroupMode] = useState('category');

  const [savedRecipients, setSavedRecipients] = useState([]);
  const [recipientColors, setRecipientColors] = useState({});
  const [selectedRecipient, setSelectedRecipient] = useState('');
  const [personalLoyaltyCards, setPersonalLoyaltyCards] = useState({});

  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannerMode, setScannerMode] = useState('product'); // 'product' | 'loyaltyCard'
  const [scanned, setScanned] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const [loyaltyModalVisible, setLoyaltyModalVisible] = useState(false);
  const [scannedCardDraft, setScannedCardDraft] = useState(null);

  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [newListModalVisible, setNewListModalVisible] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListStore, setNewListStore] = useState(null);

  const [manageListModalVisible, setManageListModalVisible] = useState(false);
  const [renameListInput, setRenameListInput] = useState('');
  const [editListStore, setEditListStore] = useState(null);

  const [editingItem, setEditingItem] = useState(null);
  const [pickProgressItem, setPickProgressItem] = useState(null);
  const [peopleManagerVisible, setPeopleManagerVisible] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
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
    return onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setSavedRecipients(Array.isArray(data.recipients) ? data.recipients : []);
        setRecipientColors(data.recipientColors || {});
        setPersonalLoyaltyCards(data.loyaltyCards || {});
      } else {
        setSavedRecipients([]);
        setRecipientColors({});
        setPersonalLoyaltyCards({});
      }
    });
  }, [user]);

  useEffect(() => {
    if (!user?.email) {
      setLists([]);
      setActiveListId(null);
      return;
    }

    const q = query(
      collection(db, 'lists'),
      where('members', 'array-contains', user.email.toLowerCase())
    );

    return onSnapshot(q, async (snapshot) => {
      const userLists = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (userLists.length === 0) {
        try {
          await addDoc(collection(db, 'lists'), {
            name: 'Courses maison',
            storeId: null,
            owner: user.email.toLowerCase(),
            members: [user.email.toLowerCase()],
            createdAt: serverTimestamp(),
          });
        } catch (err) {}
      } else {
        setLists(userLists);
        setActiveListId((prev) =>
          prev && userLists.some((l) => l.id === prev) ? prev : userLists[0].id
        );
      }
    });
  }, [user]);

  useEffect(() => {
    if (!activeListId) {
      setItems([]);
      return;
    }

    return onSnapshot(collection(db, 'lists', activeListId, 'items'), (snapshot) => {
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
    });
  }, [activeListId]);

  const activeList = lists.find((l) => l.id === activeListId);
  const activeStore = getStoreById(activeList?.storeId);
  const isSharedList = (activeList?.members?.length || 1) > 1;

  // Carte active selon le statut de la liste (partagée -> sur la liste, privée -> dans le profil user)
  const activePersonalCard = activeList?.storeId
    ? personalLoyaltyCards[activeList.storeId] || null
    : null;
  const activeLoyaltyCard = activeList?.storeId
    ? isSharedList
      ? activeList.loyaltyCard || null
      : activePersonalCard
    : null;

  const handleSaveLoyaltyCard = async (cardData) => {
    if (!activeList?.storeId || !user?.uid) return;
    const storeId = activeList.storeId;

    // On mémorise toujours le format et numéro dans le profil de l'utilisateur pour cette enseigne
    await setDoc(
      doc(db, 'users', user.uid),
      {
        loyaltyCards: {
          [storeId]: {
            number: cardData.number,
            format: cardData.format,
            updatedAt: Date.now(),
          },
        },
      },
      { merge: true }
    );

    // Si la liste est partagée, la carte est également enregistrée sur la liste partagée
    if (isSharedList && activeListId) {
      await updateDoc(doc(db, 'lists', activeListId), {
        loyaltyCard: {
          number: cardData.number,
          format: cardData.format,
        },
      });
    }
  };

  const handleDeleteLoyaltyCard = async () => {
    if (!activeList?.storeId || !user?.uid) return;
    const storeId = activeList.storeId;

    if (isSharedList && activeListId) {
      await updateDoc(doc(db, 'lists', activeListId), {
        loyaltyCard: deleteField(),
      });
    } else {
      await updateDoc(doc(db, 'users', user.uid), {
        [`loyaltyCards.${storeId}`]: deleteField(),
      });
    }
  };

  const allRecipients = useMemo(() => {
    const set = new Set(savedRecipients);
    items.forEach((i) => {
      if (i.recipient && i.recipient.trim()) set.add(i.recipient.trim());
    });
    return Array.from(set);
  }, [savedRecipients, items]);

  const selfColor = recipientColors['self'] || '#0F172A';

  const getColorForPerson = (personName) => {
    if (!personName) return selfColor;
    if (recipientColors[personName]) return recipientColors[personName];
    const idx = allRecipients.indexOf(personName);
    return PERSON_COLORS[(idx >= 0 ? idx + 1 : 1) % PERSON_COLORS.length];
  };

  const togglePersonFilter = (filterKey) => {
    setPersonFilter((prev) => (prev === filterKey ? null : filterKey));
  };

  const filteredItems = useMemo(() => {
    if (!personFilter) return items;
    if (personFilter === '__SELF__') {
      return items.filter((i) => !i.recipient || !i.recipient.trim());
    }
    return items.filter((i) => (i.recipient || '').trim() === personFilter);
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
        groupsMap.set('Moi (courses personnelles)', {
          id: 'Moi (courses personnelles)',
          icon: 'home-outline',
          color: selfColor,
          data: selfItems,
        });
      }

      pendingItems.forEach((item) => {
        const person = (item.recipient || '').trim();
        if (!person) return;
        if (!groupsMap.has(person)) {
          groupsMap.set(person, {
            id: `Pour ${person}`,
            icon: 'person-circle-outline',
            color: getColorForPerson(person),
            data: [],
          });
        }
        groupsMap.get(person).data.push(item);
      });

      resultSections = Array.from(groupsMap.values());
    } else {
      const knownIds = safeCategories.map((c) => c.id);
      const grouped = safeCategories
        .map((cat) => ({
          ...cat,
          data: pendingItems.filter((item) => (item.category || 'Autres') === cat.id),
        }))
        .filter((sec) => sec.data.length > 0);

      const orphanItems = pendingItems.filter(
        (item) => !knownIds.includes(item.category || 'Autres')
      );
      if (orphanItems.length > 0) {
        grouped.push({
          id: 'Autres',
          icon: 'pricetag-outline',
          color: '#64748B',
          data: orphanItems,
        });
      }

      resultSections = grouped;
    }

    if (completedItems.length > 0) {
      resultSections.push({
        id: 'Articles pris',
        icon: 'checkmark-circle',
        color: '#059669',
        data: completedItems,
      });
    }

    return resultSections;
  }, [filteredItems, safeCategories, groupMode, recipientColors]);

  const saveRecipientName = async (name, chosenColor = null) => {
    const clean = name.trim();
    if (!clean || !user?.uid) return;
    const colorToSave =
      chosenColor ||
      recipientColors[clean] ||
      PERSON_COLORS[(savedRecipients.length + 1) % PERSON_COLORS.length];

    await setDoc(
      doc(db, 'users', user.uid),
      {
        recipients: arrayUnion(clean),
        recipientColors: { [clean]: colorToSave },
      },
      { merge: true }
    );
  };

  const handleChangePersonColor = async (personKey, newColor) => {
    if (!user?.uid) return;
    const safeKey = personKey === '__SELF__' ? 'self' : personKey;
    await setDoc(
      doc(db, 'users', user.uid),
      { recipientColors: { [safeKey]: newColor } },
      { merge: true }
    );
  };

  const handleRenamePerson = async (oldClean, newClean) => {
    const updatedList = savedRecipients.map((p) => (p === oldClean ? newClean : p));
    if (!updatedList.includes(newClean)) updatedList.push(newClean);

    const preservedColor = recipientColors[oldClean] || PERSON_COLORS[1];
    const updatedColors = { ...recipientColors, [newClean]: preservedColor };
    if (oldClean !== newClean) delete updatedColors[oldClean];

    await setDoc(
      doc(db, 'users', user.uid),
      { recipients: updatedList, recipientColors: updatedColors },
      { merge: true }
    );

    if (activeListId) {
      const batch = writeBatch(db);
      items
        .filter((i) => i.recipient === oldClean)
        .forEach((i) => {
          batch.update(doc(db, 'lists', activeListId, 'items', i.id), {
            recipient: newClean,
          });
        });
      await batch.commit();
    }

    if (selectedRecipient === oldClean) setSelectedRecipient(newClean);
    if (personFilter === oldClean) setPersonFilter(newClean);
  };

  const handleDeletePerson = (personName) => {
    Alert.alert(
      'Supprimer la personne',
      `Retirer « ${personName} » de ta liste de personnes enregistrées ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await updateDoc(doc(db, 'users', user.uid), {
              recipients: arrayRemove(personName),
              [`recipientColors.${personName}`]: deleteField(),
            });
            if (selectedRecipient === personName) setSelectedRecipient('');
            if (personFilter === personName) setPersonFilter(null);
          },
        },
      ]
    );
  };

  const handleSaveEditedItem = async (itemId, updates) => {
    if (!activeListId) return;
    try {
      const targetItem = items.find((i) => i.id === itemId);
      const nextQty = roundQuantity(updates.quantity || 1);
      const currentPicked = targetItem?.pickedQuantity ?? 0;
      const nextPicked = targetItem?.checked
        ? nextQty
        : roundQuantity(Math.min(currentPicked, nextQty));

      await updateDoc(doc(db, 'lists', activeListId, 'items', itemId), {
        name: updates.name,
        quantity: nextQty,
        unit: updates.unit || 'p',
        pickedQuantity: nextPicked,
        checked: nextPicked >= nextQty,
        category: updates.category,
        recipient: updates.recipient,
        note: updates.note,
        image: updates.image,
      });

      const prefKey = updates.name.trim().toLowerCase().replace(/\//g, '_');
      await setDoc(doc(db, 'users', user.uid, 'preferences', prefKey), {
        category: updates.category,
        updatedAt: serverTimestamp(),
      });

      if (updates.recipient) {
        await saveRecipientName(updates.recipient);
      }
      setEditingItem(null);
    } catch (err) {
      Alert.alert(
        'Erreur',
        "Impossible de sauvegarder l'article (la photo est peut-être trop lourde)."
      );
    }
  };

  const handleCreateList = async () => {
    const name = newListName.trim();
    if (!name || !user?.email) return;

    const alreadyExists = lists.some(
      (l) => (l.name || '').trim().toLowerCase() === name.toLowerCase()
    );
    if (alreadyExists) {
      Alert.alert(
        'Nom déjà utilisé',
        `Une liste nommée « ${name} » existe déjà. Choisis un autre nom.`
      );
      return;
    }

    const finalStoreId = newListStore || detectStoreFromListName(name) || null;

    const docRef = await addDoc(collection(db, 'lists'), {
      name,
      storeId: finalStoreId,
      owner: user.email.toLowerCase(),
      members: [user.email.toLowerCase()],
      createdAt: serverTimestamp(),
    });
    setActiveListId(docRef.id);
    setNewListName('');
    setNewListStore(null);
    setNewListModalVisible(false);
  };

  const handleRenameList = async () => {
    const trimmed = renameListInput.trim();
    if (!trimmed || !activeListId) return;

    const alreadyExists = lists.some(
      (l) =>
        l.id !== activeListId &&
        (l.name || '').trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      Alert.alert(
        'Nom déjà utilisé',
        `Une autre liste porte déjà le nom « ${trimmed} ». Choisis un autre nom.`
      );
      return;
    }

    await updateDoc(doc(db, 'lists', activeListId), {
      name: trimmed,
      storeId: editListStore || null,
    });
    setManageListModalVisible(false);
  };

  const handleDeleteList = () => {
    if (!activeListId || !activeList) return;
    if (lists.length <= 1) {
      Alert.alert('Action impossible', 'Tu dois conserver au moins une liste.');
      return;
    }
    Alert.alert(
      'Supprimer la liste',
      `Supprimer définitivement « ${activeList.name} » et tous ses articles ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            const itemsSnap = await getDocs(
              collection(db, 'lists', activeListId, 'items')
            );
            const batch = writeBatch(db);
            itemsSnap.forEach((itemDoc) => batch.delete(itemDoc.ref));
            batch.delete(doc(db, 'lists', activeListId));
            await batch.commit();
            setManageListModalVisible(false);
          },
        },
      ]
    );
  };

  const handleClearChecked = () => {
    if (!activeListId || checkedCount === 0) return;
    Alert.alert(
      'Vider les articles pris',
      `Supprimer les ${checkedCount} article(s) pris affichés ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Vider',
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
    const targetEmail = shareEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@') || !activeListId) {
      Alert.alert('Email invalide', 'Entre une adresse email valide.');
      return;
    }
    await updateDoc(doc(db, 'lists', activeListId), {
      members: arrayUnion(targetEmail),
    });
    Alert.alert('Liste partagée !', `Accessible à ${targetEmail} sur WeShoppy.`);
    setShareEmail('');
    setShareModalVisible(false);
  };

  const resolveCategoryWithMemory = async (productName, apiTags = []) => {
    try {
      const prefKey = productName.trim().toLowerCase().replace(/\//g, '_');
      const prefSnap = await getDoc(
        doc(db, 'users', user.uid, 'preferences', prefKey)
      );
      if (prefSnap.exists() && prefSnap.data().category) {
        return prefSnap.data().category;
      }
    } catch (err) {}
    return detectCategory(productName, safeCategories, apiTags);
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

    const existing = items.find(
      (i) =>
        !i.checked &&
        i.name.toLowerCase() === finalName.toLowerCase() &&
        (i.unit || 'p') === finalUnit &&
        (i.recipient || '') === selectedRecipient &&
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
      const docRef = await addDoc(collection(db, 'lists', activeListId, 'items'), {
        name: finalName,
        brand: `Ajouté par ${user.email.split('@')[0]}`,
        image: null,
        quantity: initialQty,
        unit: finalUnit,
        pickedQuantity: 0,
        category: autoCategory,
        recipient: selectedRecipient,
        note: trimmedNote,
        checked: false,
        createdAtMs: Date.now(),
      });

      fetchGenericProductImage(finalName).then((foundImage) => {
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
        Alert.alert('Permission requise', 'Autorise la caméra pour scanner.');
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

    // Mode carte de fidélité : mémorisation directe du numéro + format scanné
    if (scannerMode === 'loyaltyCard') {
      setScannerVisible(false);
      setScannedCardDraft({ number: data, format: type });
      setLoyaltyModalVisible(true);
      return;
    }

    // Mode produit en rayon
    setLoadingProduct(true);
    const trimmedNote = newItemNoteInput.trim();

    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v0/product/${data}.json`
      );
      const json = await response.json();

      if (json.status === 1 && json.product) {
        const product = json.product;
        const productName =
          product.product_name_fr || product.product_name || `Produit (${data})`;
        const autoCategory = await resolveCategoryWithMemory(
          productName,
          product.categories_tags || []
        );

        const existing = items.find(
          (i) =>
            !i.checked &&
            (i.recipient || '') === selectedRecipient &&
            !trimmedNote &&
            (i.barcode === data || i.name.toLowerCase() === productName.toLowerCase())
        );

        if (existing) {
          const uCfg = getUnitConfig(existing.unit || 'p');
          await updateDoc(doc(db, 'lists', activeListId, 'items', existing.id), {
            quantity: roundQuantity((existing.quantity || uCfg.min) + uCfg.step),
          });
        } else {
          const netWeight = extractOpenFoodFactsNetWeight(product);

          await addDoc(collection(db, 'lists', activeListId, 'items'), {
            name: productName,
            brand: product.brands || 'Marque inconnue',
            image: product.image_front_small_url || product.image_url || null,
            barcode: data,
            quantity: 1,
            unit: 'p',
            unitWeight: netWeight?.amount || null,
            unitWeightType: netWeight?.unit || null,
            pickedQuantity: 0,
            category: autoCategory,
            recipient: selectedRecipient,
            note: trimmedNote,
            checked: false,
            createdAtMs: Date.now(),
          });
        }
        setNewItemNoteInput('');
        setScannerVisible(false);
      } else {
        Alert.alert('Produit inconnu', `Code-barres ${data} non référencé.`, [
          { text: 'OK', onPress: () => setScannerVisible(false) },
        ]);
      }
    } catch (error) {
      Alert.alert('Erreur réseau', 'Impossible de lire le produit.', [
        { text: 'OK', onPress: () => setScannerVisible(false) },
      ]);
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

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  if (!user) return <AuthScreen />;

  const activeProgressItem = pickProgressItem
    ? items.find((i) => i.id === pickProgressItem.id) || pickProgressItem
    : null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar barStyle="light-content" backgroundColor="#0F172A" />

        {/* En-tête */}
        <View style={styles.header}>
          <TouchableOpacity
            style={{ flex: 1, paddingRight: 6 }}
            onPress={() => {
              if (activeList) {
                setRenameListInput(activeList.name);
                setEditListStore(activeList.storeId || null);
                setManageListModalVisible(true);
              }
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <StoreLogo storeId={activeList?.storeId} size={28} />
              <Text style={styles.headerTitle} numberOfLines={1}>
                {activeList?.name || 'WeShoppy'}
              </Text>
              <Ionicons name="pencil" size={16} color="#94A3B8" />
            </View>
            <Text style={styles.headerSubtitle}>
              {filteredItems.filter((i) => !i.checked).length} restant(s) • {checkedCount} pris
              {personFilter
                ? ` (${personFilter === '__SELF__' ? 'Moi' : personFilter})`
                : ''}
            </Text>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            {/* Bouton Carte de fidélité (visible dès qu'une enseigne est choisie) */}
            {activeList?.storeId && (
              <TouchableOpacity
                style={[
                  styles.loyaltyHeaderBtn,
                  activeLoyaltyCard && styles.loyaltyHeaderBtnActive,
                ]}
                onPress={() => {
                  setScannedCardDraft(null);
                  setLoyaltyModalVisible(true);
                }}
              >
                <Ionicons
                  name="card-outline"
                  size={18}
                  color={activeLoyaltyCard ? '#FFFFFF' : '#94A3B8'}
                />
                <Text
                  style={[
                    styles.loyaltyHeaderBtnText,
                    activeLoyaltyCard && { color: '#FFFFFF' },
                  ]}
                >
                  {activeLoyaltyCard ? 'Carte' : '+ Carte'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.iconHeaderBtn}
              onPress={() => setPeopleManagerVisible(true)}
            >
              <Ionicons name="people-outline" size={20} color="#A5B4FC" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconHeaderBtn}
              onPress={() => setShareModalVisible(true)}
            >
              <Ionicons name="person-add-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconHeaderBtn} onPress={() => signOut(auth)}>
              <Ionicons name="log-out-outline" size={20} color="#F87171" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Sélecteur de listes */}
        <View style={styles.listsBar}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={lists}
            keyExtractor={(l) => l.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.listChip,
                  { flexDirection: 'row', alignItems: 'center', gap: 6 },
                  item.id === activeListId && styles.listChipActive,
                ]}
                onPress={() => setActiveListId(item.id)}
                onLongPress={() => {
                  setActiveListId(item.id);
                  setRenameListInput(item.name);
                  setEditListStore(item.storeId || null);
                  setManageListModalVisible(true);
                }}
              >
                <StoreLogo storeId={item.storeId} size={18} />
                <Text
                  style={[
                    styles.listChipText,
                    item.id === activeListId && styles.listChipTextActive,
                  ]}
                >
                  {item.name}
                  {item.members?.length > 1 ? ` (${item.members.length})` : ''}
                </Text>
              </TouchableOpacity>
            )}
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
                <Text style={styles.newListChipText}>Liste</Text>
              </TouchableOpacity>
            }
          />
        </View>

        {/* Panneau d'ajout encadré */}
        {addPanelOpen && (
          <View style={styles.inputSection}>
            <View style={styles.inputSectionHeader}>
              <Text style={styles.inputSectionTitle}>Ajouter un article</Text>
              <TouchableOpacity
                style={styles.closeAddPanelBtn}
                onPress={() => setAddPanelOpen(false)}
              >
                <Ionicons name="close" size={18} color="#065F46" />
                <Text style={styles.closeAddPanelText}>Fermer</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder={
                  selectedRecipient
                    ? `Ex: 2 kg pommes ou lait (${selectedRecipient})...`
                    : 'Ex: 2 kg pommes, 500 g beurre, lait...'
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

            {/* Choix rapide de l'unité */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.unitBarContent}
            >
              <Text style={styles.recipientBarLabel}>Unité :</Text>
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
                placeholder="Commentaire / précision (optionnel : sans sel, petit pot...)"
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
              <Text style={styles.recipientBarLabel}>Pour :</Text>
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
                  Moi
                </Text>
              </TouchableOpacity>
              {allRecipients.map((person) => {
                const pColor = getColorForPerson(person);
                const isSelected = selectedRecipient === person;
                return (
                  <TouchableOpacity
                    key={person}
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
                <Text style={styles.addPersonChipText}>Gérer</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* Filtre exclusif par personne */}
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
                  Moi ({items.filter((i) => !i.recipient || !i.recipient.trim()).length})
                </Text>
              </View>
            </TouchableOpacity>
            {allRecipients.map((person) => {
              const count = items.filter((i) => (i.recipient || '').trim() === person).length;
              const isSelected = personFilter === person;
              const pColor = getColorForPerson(person);
              return (
                <TouchableOpacity
                  key={person}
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

        {/* Bascule Par rayon / Par personne */}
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
              Par rayon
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
              Par personne
            </Text>
          </TouchableOpacity>
        </View>

        {/* Liste des articles */}
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SwipeableItemRow
              item={item}
              recipientColor={getColorForPerson((item.recipient || '').trim())}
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
                <Ionicons name={section.icon} size={18} color={section.color} />
                <Text style={[styles.sectionTitle, { color: section.color }]}>
                  {section.id}
                </Text>
                <Text style={styles.sectionCount}>({section.data.length})</Text>
              </View>

              {section.id === 'Articles pris' && (
                <TouchableOpacity
                  style={styles.sectionClearBtn}
                  activeOpacity={0.7}
                  onPress={handleClearChecked}
                >
                  <Ionicons name="trash-outline" size={14} color="#DC2626" />
                  <Text style={styles.sectionClearBtnText}>Vider</Text>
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
                {personFilter ? 'Aucun article pour ce filtre' : 'Cette liste est vide'}
              </Text>
              <Text style={styles.emptySub}>
                {personFilter
                  ? 'Appuie à nouveau sur le bouton de filtre pour tout réafficher.'
                  : 'Appuie sur « + Ajouter » en bas à droite pour remplir ta liste !'}
              </Text>
            </View>
          }
        />

        {!addPanelOpen && (
          <TouchableOpacity
            style={styles.fabAddButton}
            activeOpacity={0.85}
            onPress={() => {
              if (personFilter === '__SELF__') setSelectedRecipient('');
              else if (personFilter) setSelectedRecipient(personFilter);
              setAddPanelOpen(true);
            }}
          >
            <Ionicons name="add" size={26} color="#FFFFFF" />
            <Text style={styles.fabAddText}>Ajouter</Text>
          </TouchableOpacity>
        )}

        <EditItemModal
          item={editingItem}
          categories={safeCategories}
          allRecipients={allRecipients}
          onClose={() => setEditingItem(null)}
          onSave={handleSaveEditedItem}
        />

        <PeopleManagerModal
          visible={peopleManagerVisible}
          savedRecipients={savedRecipients}
          recipientColors={recipientColors}
          items={items}
          onClose={() => setPeopleManagerVisible(false)}
          onAddPerson={async (name, color) => {
            await saveRecipientName(name, color);
            setSelectedRecipient(name);
          }}
          onRenamePerson={handleRenamePerson}
          onChangePersonColor={handleChangePersonColor}
          onDeletePerson={handleDeletePerson}
          onSelectPerson={setSelectedRecipient}
        />

        <ScannerModal
          visible={scannerVisible}
          scanned={scanned}
          loadingProduct={loadingProduct}
          selectedRecipient={selectedRecipient}
          scanMode={scannerMode}
          storeName={activeStore?.name || ''}
          onBarCodeScanned={handleBarCodeScanned}
          onClose={() => setScannerVisible(false)}
        />

        <LoyaltyCardModal
          visible={loyaltyModalVisible}
          storeId={activeList?.storeId}
          isSharedList={isSharedList}
          activeCard={activeLoyaltyCard}
          personalCard={activePersonalCard}
          scannedDraft={scannedCardDraft}
          onClearScannedDraft={() => setScannedCardDraft(null)}
          onRequestScanCard={() => {
            setLoyaltyModalVisible(false);
            handleOpenScanner('loyaltyCard');
          }}
          onSaveCard={handleSaveLoyaltyCard}
          onDeleteCard={handleDeleteLoyaltyCard}
          onClose={() => {
            setScannedCardDraft(null);
            setLoyaltyModalVisible(false);
          }}
        />

        <PickQuantityModal
          item={activeProgressItem}
          onClose={() => setPickProgressItem(null)}
          onConfirm={updatePickedProgress}
        />

        {/* Modale Gérer la liste */}
        <Modal visible={manageListModalVisible} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Gérer la liste</Text>
              <TextInput
                style={styles.authInput}
                placeholder="Nom de la liste"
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
                onAutoFillName={setRenameListInput}
              />

              <View style={styles.modalBtnsRight}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setManageListModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmBtn} onPress={handleRenameList}>
                  <Text style={styles.confirmBtnText}>Enregistrer</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.deleteListFullBtn} onPress={handleDeleteList}>
                <Ionicons name="trash-outline" size={17} color="#EF4444" />
                <Text style={styles.deleteListBtnText}>Supprimer cette liste</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Modale Partager */}
        <Modal visible={shareModalVisible} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Partager « {activeList?.name} »</Text>
              <Text style={styles.modalSub}>
                Membres actuels : {activeList?.members?.join(', ')}
              </Text>
              <TextInput
                style={styles.authInput}
                placeholder="Email du proche (ex: marie@gmail.com)"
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
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmBtn} onPress={handleShareList}>
                  <Text style={styles.confirmBtnText}>Partager</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Modale Nouvelle liste */}
        <Modal visible={newListModalVisible} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Nouvelle liste</Text>
              <TextInput
                style={styles.authInput}
                placeholder="Nom (ex: Courses Hubo, Carrefour, LEGO...)"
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
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmBtn} onPress={handleCreateList}>
                  <Text style={styles.confirmBtnText}>Créer</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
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
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFFFFF', flexShrink: 1 },
  headerSubtitle: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  loyaltyHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  loyaltyHeaderBtnActive: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  loyaltyHeaderBtnText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: 'bold',
  },
  iconHeaderBtn: { backgroundColor: '#1E293B', padding: 8, borderRadius: 12 },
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
  listContent: { padding: 12, paddingBottom: 95 },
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
    right: 18,
    bottom: 22,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 30,
    gap: 6,
    elevation: 6,
  },
  fabAddText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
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