import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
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
import { signOut } from 'firebase/auth';
import {
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  arrayUnion,
  deleteField,
  writeBatch,
} from 'firebase/firestore';
import appConfig from './app.json';
import { auth, db } from './firebaseConfig';
import { DEFAULT_CATEGORIES, getCategoryLabel } from './src/constants/categories';
import { TAG_COLOR_OPTIONS, getContrastTextColor } from './src/constants/colors';
import {
  getUnitConfig,
  roundQuantity,
  parseQuickQuantityAndUnit,
} from './src/constants/units';
import { detectStoreFromListName, getStoreById } from './src/constants/stores';
import {
  fetchGenericProductImage,
  lookupBarcode,
} from './src/services/productService';
import { extractOpenFoodFactsNetWeight } from './src/services/unitConversionService';
import { DEFAULT_BOFROST_PRESET } from './src/services/bofrostService';
import { t } from './src/i18n/translations';
import useFirestoreSync from './src/hooks/useFirestoreSync';
import {
  isBofrostList,
  isBofrostStoreId,
  isClassicList,
  normalizeTagKey,
  dedupeTags,
  updateUserDoc,
  savePersonalListColorDoc,
  loadSharedMembersDocs,
  saveLoyaltyCardDoc,
  deleteLoyaltyCardDoc,
  createListDoc,
  updateListDoc,
  deleteListWithItemsDoc,
  removeMemberDoc,
  shareListByEmailDoc,
  toggleListAdminDoc,
  clearCheckedItemsDoc,
  resolveCategoryWithMemoryDoc,
  saveEditedItemDoc,
  changeItemQuantityDoc,
  toggleItemCheckedDoc,
  updateItemPickedProgressDoc,
  deleteItemDoc,
  moveItemToListDoc,
} from './src/services/listService';
import SwipeableItemRow from './src/components/SwipeableItemRow';
import BofrostItemRow from './src/components/BofrostItemRow';
import BofrostListHeader from './src/components/BofrostListHeader';
import BofrostAddModal from './src/components/BofrostAddModal';
import BofrostProductDetailModal from './src/components/BofrostProductDetailModal';
import BofrostEditItemModal from './src/components/BofrostEditItemModal';
import EditItemModal from './src/components/EditItemModal';
import MoveItemModal from './src/components/MoveItemModal';
import TagsManagerModal from './src/components/TagsManagerModal';
import ScannerModal from './src/components/ScannerModal';
import PickQuantityModal from './src/components/PickQuantityModal';
import StoreLogo from './src/components/StoreLogo';
import LoyaltyCardModal from './src/components/LoyaltyCardModal';
import WalletScreen from './src/components/WalletScreen';
import AuthScreen from './src/components/AuthScreen';
import GlobalMenuModal from './src/components/GlobalMenuModal';
import ManageListModal from './src/components/ManageListModal';
import ShareListModal from './src/components/ShareListModal';
import NewListModal from './src/components/NewListModal';
import AddItemPanel from './src/components/AddItemPanel';

const FALLBACK_TAG_COLORS = TAG_COLOR_OPTIONS.map((c) => c.hex);

export default function App() {
  const {
    user,
    authLoading,
    categories,
    language,
    setLanguage,
    canDebug,
    debugMode,
    setDebugMode,
    rememberLastList,
    setRememberLastList,
    lists,
    activeListId,
    activeListReady,
    setActiveListId,
    items,
    tagsScope,
    setTagsScope,
    tagColors,
    personalLoyaltyCards,
    listColors,
    listOrder,
    setListOrder,
  } = useFirestoreSync();

  const [linkingGuestModal, setLinkingGuestModal] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('p');
  const [newItemNoteInput, setNewItemNoteInput] = useState('');
  const [addPanelOpen, setAddPanelOpen] = useState(false);
  const [bofrostAddVisible, setBofrostAddVisible] = useState(false);
  const [bofrostDetailItem, setBofrostDetailItem] = useState(null);

  const [tagFilter, setTagFilter] = useState(null);
  const [groupMode, setGroupMode] = useState('category');
  const [selectedTag, setSelectedTag] = useState('');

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
  const [newListTags, setNewListTags] = useState([]);

  const [manageListModalVisible, setManageListModalVisible] = useState(false);
  const [renameListInput, setRenameListInput] = useState('');
  const [editListStore, setEditListStore] = useState(null);
  const [editListSitePresetId, setEditListSitePresetId] = useState(
    DEFAULT_BOFROST_PRESET
  );
  const [editListShowTagSort, setEditListShowTagSort] = useState(false);
  const [editListTags, setEditListTags] = useState([]);
  const [editListColor, setEditListColor] = useState(null);

  const [editingItem, setEditingItem] = useState(null);
  const [itemToMove, setItemToMove] = useState(null);
  const [movingItem, setMovingItem] = useState(false);
  const [pickProgressItem, setPickProgressItem] = useState(null);
  const [tagsManagerVisible, setTagsManagerVisible] = useState(false);

  const activeList = lists.find((l) => l.id === activeListId);
  const activeIsBofrost = isBofrostList(activeList);
  const activeBofrostPresetId =
    activeList?.sitePresetId || DEFAULT_BOFROST_PRESET;
  const showSortToggleBar = !activeIsBofrost || Boolean(activeList?.showTagSort);
  const isSharedList = (activeList?.memberUids?.length || 1) > 1;
  const isListOwner = Boolean(activeList && activeList.ownerUid === user?.uid);
  const isListAdmin = Boolean(
    isListOwner || (activeList?.adminUids || []).includes(user?.uid)
  );

  const orderedLists = useMemo(() => {
    if (!listOrder.length) return lists;
    const orderMap = new Map(listOrder.map((id, idx) => [id, idx]));
    return [...lists].sort((a, b) => {
      const idxA = orderMap.has(a.id) ? orderMap.get(a.id) : Number.MAX_SAFE_INTEGER;
      const idxB = orderMap.has(b.id) ? orderMap.get(b.id) : Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });
  }, [lists, listOrder]);

  const eligibleMoveTargetLists = useMemo(
    () => orderedLists.filter((l) => l.id !== activeListId && isClassicList(l)),
    [orderedLists, activeListId]
  );

  const canMoveCurrentListItems =
    isClassicList(activeList) && eligibleMoveTargetLists.length > 0;

  useEffect(() => {
    setItemToMove(null);
  }, [activeListId]);

  const handleMoveList = async (listId, direction) => {
    const currentIds = orderedLists.map((l) => l.id);
    const idx = currentIds.indexOf(listId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= currentIds.length) return;

    const nextIds = [...currentIds];
    [nextIds[idx], nextIds[targetIdx]] = [nextIds[targetIdx], nextIds[idx]];

    setListOrder(nextIds);
    await updateUserDoc(user?.uid, { listOrder: nextIds });
  };

  const getColorForList = (listId) => (listId && listColors[listId]) || '#0F172A';
  const activeListColor = getColorForList(activeListId);

  const getListColorSectionLabel = () => {
    const translated = t(language, 'listColorLabel');
    if (translated && translated !== 'listColorLabel') return translated;
    if (language === 'nl') return 'Kleur van de lijst (persoonlijk)';
    if (language === 'en') return 'List color (personal)';
    return 'Couleur de la liste (personnelle)';
  };

  useEffect(() => {
    if (!shareModalVisible || !activeList?.memberUids?.length) {
      setSharedMembers([]);
      return;
    }

    let cancelled = false;
    setLoadingMembers(true);
    loadSharedMembersDocs(activeList.memberUids, user)
      .then((results) => {
        if (!cancelled) setSharedMembers(results);
      })
      .finally(() => {
        if (!cancelled) setLoadingMembers(false);
      });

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
    await saveLoyaltyCardDoc({
      uid: user.uid,
      storeId: cardModalStoreId,
      isShared: cardModalIsShared,
      listId: cardModalListId,
      cardData,
    });
  };

  const handleDeleteLoyaltyCard = async () => {
    if (!cardModalStoreId || !user?.uid) return;
    if (cardModalIsShared && !cardModalCanEdit) return;
    await deleteLoyaltyCardDoc({
      uid: user.uid,
      storeId: cardModalStoreId,
      isShared: cardModalIsShared,
      listId: cardModalListId,
    });
  };

  const scopedTags = useMemo(() => {
    if (tagsScope === 'list') {
      return dedupeTags(activeList?.tags || []);
    }
    const allFromLists = lists.flatMap((l) =>
      Array.isArray(l.tags) ? l.tags : []
    );
    return dedupeTags([...(activeList?.tags || []), ...allFromLists]);
  }, [tagsScope, activeList?.tags, lists]);

  const allTags = useMemo(() => {
    const itemTags = items
      .map((i) => i.tag)
      .filter((tName) => tName && tName.trim());
    return dedupeTags([...scopedTags, ...itemTags]);
  }, [scopedTags, items]);

  const resolveCanonicalTag = (rawName) => {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    const key = normalizeTagKey(clean);
    const existing = allTags.find((tName) => normalizeTagKey(tName) === key);
    return existing || clean;
  };

  const ensureTagInActiveList = async (rawName) => {
    const canonical = resolveCanonicalTag(rawName);
    if (!canonical || !activeListId) return canonical;
    const currentListTags = Array.isArray(activeList?.tags)
      ? activeList.tags
      : [];
    const alreadyInList = currentListTags.some(
      (tName) => normalizeTagKey(tName) === normalizeTagKey(canonical)
    );
    if (!alreadyInList) {
      await updateDoc(doc(db, 'lists', activeListId), {
        tags: arrayUnion(canonical),
      }).catch(() => {});
    }
    return canonical;
  };

  const selfColor = tagColors['self'] || '#0F172A';

  const getColorForTag = (tagName) => {
    if (!tagName) return selfColor;
    const key = normalizeTagKey(tagName);

    if (tagColors[tagName]) return tagColors[tagName];
    const personalMatch = Object.entries(tagColors).find(
      ([k]) => k !== 'self' && normalizeTagKey(k) === key
    );
    if (personalMatch) return personalMatch[1];

    const listColorsMap = activeList?.tagColors || {};
    if (listColorsMap[tagName]) return listColorsMap[tagName];
    const listMatch = Object.entries(listColorsMap).find(
      ([k]) => normalizeTagKey(k) === key
    );
    if (listMatch) return listMatch[1];

    const idx = allTags.findIndex((tName) => normalizeTagKey(tName) === key);
    return FALLBACK_TAG_COLORS[(idx >= 0 ? idx + 1 : 1) % FALLBACK_TAG_COLORS.length];
  };

  const resolvedTagColors = useMemo(() => {
    const map = { self: selfColor };
    allTags.forEach((tagName) => {
      map[tagName] = getColorForTag(tagName);
    });
    return map;
  }, [allTags, tagColors, activeList?.tagColors, selfColor]);

  const toggleTagFilter = (filterKey) => {
    setTagFilter((prev) => {
      if (filterKey === '__SELF__') {
        return prev === '__SELF__' ? null : '__SELF__';
      }
      return prev &&
        prev !== '__SELF__' &&
        normalizeTagKey(prev) === normalizeTagKey(filterKey)
        ? null
        : filterKey;
    });
  };

  const filteredItems = useMemo(() => {
    if (!tagFilter || !showSortToggleBar) return items;
    if (tagFilter === '__SELF__') {
      return items.filter((i) => !i.tag || !i.tag.trim());
    }
    const filterKey = normalizeTagKey(tagFilter);
    return items.filter((i) => normalizeTagKey(i.tag) === filterKey);
  }, [items, tagFilter, showSortToggleBar]);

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
        const canonicalTag = resolveCanonicalTag(item.tag);
        if (!canonicalTag) return;
        const tKey = normalizeTagKey(canonicalTag);
        if (!groupsMap.has(tKey)) {
          groupsMap.set(tKey, {
            id: `tag_${tKey}`,
            displayTitle: canonicalTag,
            icon: 'pricetag-outline',
            color: getColorForTag(canonicalTag),
            data: [],
          });
        }
        groupsMap.get(tKey).data.push(item);
      });

      resultSections = Array.from(groupsMap.values());
    } else if (activeIsBofrost) {
      const bofrostGroupsMap = new Map();
      const fallbackLabel = getCategoryLabel('Autres', language) || 'Autres';

      pendingItems.forEach((item) => {
        const rawCat = String(item.category || '').trim();
        const isFallback = !rawCat || rawCat.toLowerCase() === 'autres';
        const groupKey = isFallback ? '__BOFROST_OTHER__' : rawCat;

        if (!bofrostGroupsMap.has(groupKey)) {
          bofrostGroupsMap.set(groupKey, {
            id: isFallback ? 'Autres' : `bofrost_cat_${rawCat}`,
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
  }, [
    filteredItems,
    safeCategories,
    groupMode,
    showSortToggleBar,
    activeIsBofrost,
    tagColors,
    activeList?.tagColors,
    language,
    allTags,
    selfColor,
  ]);

  const saveTagName = async (name, chosenColor = null) => {
    const canonical = await ensureTagInActiveList(name);
    if (!canonical || !user?.uid) return;

    const colorToSave =
      chosenColor ||
      getColorForTag(canonical) ||
      FALLBACK_TAG_COLORS[(allTags.length + 1) % FALLBACK_TAG_COLORS.length];

    await updateUserDoc(user.uid, { tagColors: { [canonical]: colorToSave } });

    if (activeListId) {
      await setDoc(
        doc(db, 'lists', activeListId),
        { tagColors: { [canonical]: colorToSave } },
        { merge: true }
      ).catch(() => {});
    }
  };

  const handleChangeTagColor = async (tagKey, newColor) => {
    if (!user?.uid) return;
    const isSelf = tagKey === '__SELF__' || tagKey === 'self';
    const safeKey = isSelf ? 'self' : resolveCanonicalTag(tagKey);

    await updateUserDoc(user.uid, { tagColors: { [safeKey]: newColor } });

    if (!isSelf && activeListId && isListAdmin) {
      await setDoc(
        doc(db, 'lists', activeListId),
        { tagColors: { [safeKey]: newColor } },
        { merge: true }
      ).catch(() => {});
    }
  };

  const handleRenameTag = async (oldClean, newClean) => {
    const cleanNew = String(newClean || '').trim();
    if (!cleanNew || !user?.uid) return;
    const oldKey = normalizeTagKey(oldClean);

    const preservedColor = getColorForTag(oldClean) || FALLBACK_TAG_COLORS[1];
    const updatedColors = { ...tagColors };
    Object.keys(updatedColors).forEach((k) => {
      if (k !== 'self' && normalizeTagKey(k) === oldKey) {
        delete updatedColors[k];
      }
    });
    updatedColors[cleanNew] = preservedColor;

    await updateUserDoc(user.uid, { tagColors: updatedColors });

    const targetLists =
      tagsScope === 'global'
        ? lists
        : lists.filter((l) => l.id === activeListId);

    for (const targetList of targetLists) {
      const currentTags = Array.isArray(targetList.tags)
        ? targetList.tags
        : [];
      const hasOld = currentTags.some((tName) => normalizeTagKey(tName) === oldKey);
      if (hasOld || targetList.id === activeListId) {
        const nextTags = dedupeTags(
          currentTags.map((tName) =>
            normalizeTagKey(tName) === oldKey ? cleanNew : tName
          )
        );
        if (
          targetList.id === activeListId &&
          !nextTags.some(
            (tName) => normalizeTagKey(tName) === normalizeTagKey(cleanNew)
          )
        ) {
          nextTags.push(cleanNew);
        }
        await updateDoc(doc(db, 'lists', targetList.id), {
          tags: nextTags,
        }).catch(() => {});
      }
    }

    if (activeListId) {
      const batch = writeBatch(db);
      items
        .filter((i) => normalizeTagKey(i.tag) === oldKey)
        .forEach((i) => {
          batch.update(doc(db, 'lists', activeListId, 'items', i.id), {
            tag: cleanNew,
          });
        });
      await batch.commit();
    }

    if (normalizeTagKey(selectedTag) === oldKey) {
      setSelectedTag(cleanNew);
    }
    if (
      tagFilter &&
      tagFilter !== '__SELF__' &&
      normalizeTagKey(tagFilter) === oldKey
    ) {
      setTagFilter(cleanNew);
    }
  };

  const handleDeleteTag = (tagName) => {
    const targetKey = normalizeTagKey(tagName);
    Alert.alert(
      t(language, 'deleteTagTitle'),
      t(language, 'deleteTagConfirm', { name: tagName }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'delete'),
          style: 'destructive',
          onPress: async () => {
            const targetLists =
              tagsScope === 'global'
                ? lists
                : lists.filter((l) => l.id === activeListId);

            for (const targetList of targetLists) {
              const currentTags = Array.isArray(targetList.tags)
                ? targetList.tags
                : [];
              const filteredTags = currentTags.filter(
                (tName) => normalizeTagKey(tName) !== targetKey
              );
              if (filteredTags.length !== currentTags.length) {
                await updateDoc(doc(db, 'lists', targetList.id), {
                  tags: filteredTags,
                }).catch(() => {});
              }
            }

            if (user?.uid) {
              const colorUpdates = {};
              Object.keys(tagColors).forEach((k) => {
                if (k !== 'self' && normalizeTagKey(k) === targetKey) {
                  colorUpdates[`tagColors.${k}`] = deleteField();
                }
              });
              if (Object.keys(colorUpdates).length > 0) {
                await updateDoc(doc(db, 'users', user.uid), colorUpdates).catch(() => {});
              }
            }

            if (normalizeTagKey(selectedTag) === targetKey) {
              setSelectedTag('');
            }
            if (
              tagFilter &&
              tagFilter !== '__SELF__' &&
              normalizeTagKey(tagFilter) === targetKey
            ) {
              setTagFilter(null);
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

    const newUnit = activeIsBofrost ? 'p' : payload.unit || targetItem?.unit || 'p';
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

    const rawTag = payload.tag ?? targetItem?.tag ?? '';
    const canonicalTag = await ensureTagInActiveList(rawTag);

    const hasImageProp =
      !activeIsBofrost && Object.prototype.hasOwnProperty.call(payload, 'image');

    const bofrostFieldUpdates = activeIsBofrost
      ? {
          bofrostCode: Object.prototype.hasOwnProperty.call(payload, 'bofrostCode')
            ? payload.bofrostCode
              ? String(payload.bofrostCode).trim()
              : null
            : targetItem?.bofrostCode ?? null,
          unitPrice: Object.prototype.hasOwnProperty.call(payload, 'unitPrice')
            ? payload.unitPrice !== null && payload.unitPrice !== undefined
              ? Number(payload.unitPrice)
              : null
            : targetItem?.unitPrice ?? null,
          formattedPrice: Object.prototype.hasOwnProperty.call(
            payload,
            'formattedPrice'
          )
            ? payload.formattedPrice || null
            : targetItem?.formattedPrice ?? null,
          grammage: Object.prototype.hasOwnProperty.call(payload, 'grammage')
            ? payload.grammage
              ? String(payload.grammage).trim()
              : null
            : targetItem?.grammage ?? null,
        }
      : {};

    const updates = {
      name: cleanName,
      quantity: validQty,
      unit: newUnit,
      unitWeight: activeIsBofrost ? null : validUnitWeight,
      unitWeightType:
        !activeIsBofrost && validUnitWeight
          ? payload.unitWeightType || targetItem?.unitWeightType || 'g'
          : null,
      category: payload.category || targetItem?.category || 'Autres',
      tag: canonicalTag,
      note: activeIsBofrost ? '' : String(payload.note ?? targetItem?.note ?? '').trim(),
      ...(hasImageProp ? { image: payload.image } : {}),
      ...bofrostFieldUpdates,
    };

    setEditingItem(null);
    await saveEditedItemDoc({
      activeListId,
      targetId,
      targetItem,
      updates,
      language,
      resetBarcodePref: payload.resetBarcodePref,
      hasImageProp,
      isBofrost: activeIsBofrost,
    });
  };

  const handleConfirmMoveItem = async (targetListId) => {
    if (!itemToMove || !activeListId || movingItem) return;
    setMovingItem(true);
    try {
      await moveItemToListDoc({
        sourceListId: activeListId,
        targetListId,
        item: itemToMove,
      });
      setItemToMove(null);
    } catch (err) {
      Alert.alert(
        t(language, 'errorTitle'),
        err?.message || t(language, 'productReadErrorMsg')
      );
    } finally {
      setMovingItem(false);
    }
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
    const cleanedTags = dedupeTags(newListTags);
    const newId = await createListDoc({
      uid: user.uid,
      name,
      storeId: finalStoreId,
      tags: cleanedTags,
      sitePresetId: DEFAULT_BOFROST_PRESET,
    });
    setActiveListId(newId);
    setNewListName('');
    setNewListStore(null);
    setNewListTags([]);
    setNewListModalVisible(false);
  };

  const handleSaveManagedList = async () => {
    if (!activeListId) return;
    try {
      if (isListAdmin) {
        const trimmed = renameListInput.trim();
        if (!trimmed) return;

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

        await updateListDoc({
          listId: activeListId,
          name: trimmed,
          storeId: editListStore,
          tags: dedupeTags(editListTags),
          sitePresetId: editListSitePresetId,
        });

        if (isBofrostStoreId(editListStore)) {
          await updateDoc(doc(db, 'lists', activeListId), {
            showTagSort: Boolean(editListShowTagSort),
          });
        } else if (activeList?.showTagSort !== undefined) {
          await updateDoc(doc(db, 'lists', activeListId), {
            showTagSort: deleteField(),
          });
        }
      }
      await savePersonalListColorDoc(user?.uid, activeListId, editListColor);
      setManageListModalVisible(false);
    } catch (err) {
      if (err?.code === 'LIST_TYPE_LOCKED') {
        Alert.alert(t(language, 'actionImpossibleTitle'), err.message);
      } else {
        Alert.alert(t(language, 'errorTitle'), err?.message || '');
      }
    }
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
            await deleteListWithItemsDoc({
              uid: user?.uid,
              listId: activeListId,
              clearPersonalColor: Boolean(listColors[activeListId]),
            });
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
              await removeMemberDoc({
                listId: activeListId,
                memberUid: user.uid,
                isSelf: true,
                clearPersonalColor: Boolean(listColors[activeListId]),
              });
              setManageListModalVisible(false);
              setShareModalVisible(false);
            } catch {
              Alert.alert(t(language, 'errorTitle'), t(language, 'removeMemberErrorMsg'));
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
          onPress: () =>
            clearCheckedItemsDoc(
              activeListId,
              filteredItems.filter((i) => i.checked)
            ),
        },
      ]
    );
  };

  const handleShareList = async () => {
    if (!isListAdmin) return;
    const targetEmail = shareEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@') || !activeListId) {
      Alert.alert(t(language, 'invalidEmailTitle'), t(language, 'invalidEmailMsg'));
      return;
    }

    try {
      const res = await shareListByEmailDoc(activeListId, targetEmail);
      if (!res.ok) {
        Alert.alert(t(language, 'userNotFoundTitle'), t(language, 'userNotFoundMsg'));
        return;
      }
      Alert.alert(
        t(language, 'listSharedTitle'),
        t(language, 'listSharedMsg', { email: targetEmail })
      );
      setShareEmail('');
    } catch {
      Alert.alert(t(language, 'errorTitle'), t(language, 'shareErrorMsg'));
    }
  };

  const handleToggleAdmin = async (member) => {
    if (!activeListId || !isListOwner || !member?.uid || member.uid === user?.uid) return;
    const isCurrentlyAdmin = (activeList?.adminUids || []).includes(member.uid);
    try {
      await toggleListAdminDoc(activeListId, member.uid, isCurrentlyAdmin);
    } catch {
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
              await removeMemberDoc({
                listId: activeListId,
                memberUid: member.uid,
                isSelf,
                clearPersonalColor: Boolean(listColors[activeListId]),
              });
              if (isSelf) setShareModalVisible(false);
            } catch {
              Alert.alert(t(language, 'errorTitle'), t(language, 'removeMemberErrorMsg'));
            }
          },
        },
      ]
    );
  };

  const handleAddBofrostProduct = async (product) => {
    if (!activeListId || !product) return;

    const presetId = product.sitePresetId || activeBofrostPresetId;
    const code =
      product.bofrostCode != null && String(product.bofrostCode).trim() !== ''
        ? String(product.bofrostCode).trim()
        : null;
    const canonicalTag = await ensureTagInActiveList(selectedTag);

    const existing = items.find(
      (i) =>
        !i.checked &&
        code &&
        String(i.bofrostCode || '').trim() === code &&
        (i.sitePresetId || DEFAULT_BOFROST_PRESET) === presetId &&
        normalizeTagKey(i.tag) === normalizeTagKey(canonicalTag)
    );

    if (existing) {
      await changeItemQuantityDoc(activeListId, existing, 1);
      return;
    }

    const apiCategory = String(product.category || '').trim() || 'Autres';
    const authorName = user?.email ? user.email.split('@')[0] : t(language, 'me');
    await addDoc(collection(db, 'lists', activeListId, 'items'), {
      name: String(product.name || '').trim(),
      brand: t(language, 'addedBy', { name: authorName }),
      source: 'bofrost',
      bofrostCode: code,
      sitePresetId: presetId,
      productUrl: product.productUrl || null,
      image: product.image || null,
      detailImage: product.detailImage || product.image || null,
      quantity: 1,
      unit: 'p',
      unitPrice:
        product.unitPrice !== null && product.unitPrice !== undefined
          ? Number(product.unitPrice)
          : null,
      formattedPrice: product.formattedPrice || null,
      grammage: product.grammage || null,
      basePriceText: product.basePriceText || null,
      pickedQuantity: 0,
      category: apiCategory,
      categoryPath: product.categoryPath || null,
      tag: canonicalTag,
      note: '',
      checked: false,
      createdAtMs: Date.now(),
    });
  };

  const handleOpenAddModal = () => {
    if (tagFilter === '__SELF__') setSelectedTag('');
    else if (tagFilter) setSelectedTag(tagFilter);

    if (activeIsBofrost) {
      setBofrostAddVisible(true);
    } else {
      setAddPanelOpen(true);
    }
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
    const canonicalTag = await ensureTagInActiveList(selectedTag);

    const existing = items.find(
      (i) =>
        !i.checked &&
        i.name.toLowerCase() === finalName.toLowerCase() &&
        (i.unit || 'p') === finalUnit &&
        normalizeTagKey(i.tag) === normalizeTagKey(canonicalTag) &&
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
      const autoCategory = await resolveCategoryWithMemoryDoc(
        activeListId,
        finalName,
        categories
      );
      const authorName = user.email ? user.email.split('@')[0] : t(language, 'me');
      const docRef = await addDoc(collection(db, 'lists', activeListId, 'items'), {
        name: finalName,
        brand: t(language, 'addedBy', { name: authorName }),
        image: null,
        quantity: initialQty,
        unit: finalUnit,
        pickedQuantity: 0,
        category: autoCategory,
        tag: canonicalTag,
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
    const debugActive = Boolean(canDebug && debugMode);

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
      const resolvedSource = listBarcodePref
        ? 'preference'
        : found?.source || 'unknown';

      if (listBarcodePref || (found && found.name)) {
        const productName = listBarcodePref?.name || found.name;
        const autoCategory =
          listBarcodePref?.category ||
          (await resolveCategoryWithMemoryDoc(
            activeListId,
            productName,
            categories,
            found?.categoriesTags || []
          ));
        const canonicalTag = await ensureTagInActiveList(selectedTag);

        const existing = items.find(
          (i) =>
            !i.checked &&
            normalizeTagKey(i.tag) === normalizeTagKey(canonicalTag) &&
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
            source: resolvedSource,
            quantity: 1,
            unit: 'p',
            unitWeight: netWeight?.amount || null,
            unitWeightType: netWeight?.unit || null,
            pickedQuantity: 0,
            category: autoCategory,
            tag: canonicalTag,
            note: trimmedNote,
            checked: false,
            createdAtMs: Date.now(),
          });
        }
        setNewItemNoteInput('');

        if (debugActive) {
          const sourceLabel = listBarcodePref
            ? `Préférence liste (API : ${found?.source || 'aucune'})`
            : found?.source || 'inconnue';
          const priceLine =
            found?.price !== null && found?.price !== undefined
              ? `\nPrix C&G : ${found.price} €`
              : '';

          Alert.alert(
            `Debug Scan — ${sourceLabel}`,
            `Code : ${data}\nArticle : ${productName}${priceLine}\n\nDiagnostic Collect & Go :\n${found?.collectAndGoDebug || 'N/A'}`,
            [{ text: t(language, 'ok'), onPress: () => setScannerVisible(false) }]
          );
        } else {
          setScannerVisible(false);
        }
      } else {
        const baseUnknownMsg = t(language, 'unknownProductMsg', { barcode: data });
        const fullUnknownMsg =
          debugActive && found?.collectAndGoDebug
            ? `${baseUnknownMsg}\n\n[Debug Collect & Go]\n${found.collectAndGoDebug}`
            : baseUnknownMsg;

        Alert.alert(
          t(language, 'unknownProductTitle'),
          fullUnknownMsg,
          [{ text: t(language, 'ok'), onPress: () => setScannerVisible(false) }]
        );
      }
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg'),
        [{ text: t(language, 'ok'), onPress: () => setScannerVisible(false) }]
      );
    } finally {
      setLoadingProduct(false);
    }
  };

  const openManageActiveList = () => {
    if (!activeList) return;
    setRenameListInput(activeList.name);
    setEditListStore(activeList.storeId || null);
    setEditListSitePresetId(activeList.sitePresetId || DEFAULT_BOFROST_PRESET);
    setEditListShowTagSort(Boolean(activeList.showTagSort));
    setEditListTags(dedupeTags(activeList.tags || []));
    setEditListColor(listColors[activeList.id] || null);
    setManageListModalVisible(true);
  };

  if (authLoading || (user && !activeListReady)) {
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
            setWalletTarget({ storeId, isSharedList: false, listId: null });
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
                  <Ionicons name="pencil" size={16} color={activeHeaderSubColor} />
                )}
              </View>
              <Text style={[styles.headerSubtitle, { color: activeHeaderSubColor }]}>
                {filteredItems.filter((i) => !i.checked).length} {t(language, 'remaining')} •{' '}
                {checkedCount} {t(language, 'picked')}
                {showSortToggleBar && tagFilter
                  ? ` (${tagFilter === '__SELF__' ? t(language, 'me') : tagFilter})`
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
              data={orderedLists}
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
                      setEditListSitePresetId(
                        item.sitePresetId || DEFAULT_BOFROST_PRESET
                      );
                      setEditListShowTagSort(Boolean(item.showTagSort));
                      setEditListTags(dedupeTags(item.tags || []));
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
                    setNewListTags([]);
                    setNewListModalVisible(true);
                  }}
                >
                  <Ionicons name="add" size={18} color="#0F172A" />
                  <Text style={styles.newListChipText}>{t(language, 'newList')}</Text>
                </TouchableOpacity>
              }
            />
          </View>

          {activeIsBofrost && (
            <BofrostListHeader
              items={filteredItems}
              sitePresetId={activeBofrostPresetId}
              language={language}
            />
          )}

          {!activeIsBofrost && addPanelOpen && (
            <AddItemPanel
              language={language}
              textInput={textInput}
              onChangeTextInput={setTextInput}
              selectedUnit={selectedUnit}
              onSelectUnit={setSelectedUnit}
              newItemNoteInput={newItemNoteInput}
              onChangeNoteInput={setNewItemNoteInput}
              selectedTag={selectedTag}
              onSelectTag={setSelectedTag}
              allTags={allTags}
              selfColor={selfColor}
              getColorForTag={getColorForTag}
              onAddManualItem={addManualItem}
              onOpenScanner={() => handleOpenScanner('product')}
              onOpenTagsManager={() => setTagsManagerVisible(true)}
              onClose={() => setAddPanelOpen(false)}
            />
          )}

          {showSortToggleBar && (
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
                    tagFilter === '__SELF__'
                      ? { backgroundColor: selfColor, borderColor: selfColor }
                      : { borderColor: selfColor, borderWidth: 1.5 },
                  ]}
                  onPress={() => toggleTagFilter('__SELF__')}
                >
                  <View style={styles.filterChipInner}>
                    {tagFilter !== '__SELF__' && (
                      <View style={[styles.filterDot, { backgroundColor: selfColor }]} />
                    )}
                    <Text
                      style={[
                        styles.filterChipText,
                        tagFilter === '__SELF__' && {
                          color: getContrastTextColor(selfColor),
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {t(language, 'me')} (
                      {items.filter((i) => !i.tag || !i.tag.trim()).length})
                    </Text>
                  </View>
                </TouchableOpacity>
                {allTags.map((tagName) => {
                  const tKey = normalizeTagKey(tagName);
                  const count = items.filter(
                    (i) => normalizeTagKey(i.tag) === tKey
                  ).length;
                  const isSelected =
                    tagFilter &&
                    tagFilter !== '__SELF__' &&
                    normalizeTagKey(tagFilter) === tKey;
                  const tColor = getColorForTag(tagName);
                  return (
                    <TouchableOpacity
                      key={tKey}
                      style={[
                        styles.filterChip,
                        isSelected
                          ? { backgroundColor: tColor, borderColor: tColor }
                          : { borderColor: tColor, borderWidth: 1.5 },
                      ]}
                      onPress={() => toggleTagFilter(tagName)}
                    >
                      <View style={styles.filterChipInner}>
                        {!isSelected && (
                          <View style={[styles.filterDot, { backgroundColor: tColor }]} />
                        )}
                        <Text
                          style={[
                            styles.filterChipText,
                            isSelected && {
                              color: getContrastTextColor(tColor),
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {tagName} ({count})
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {showSortToggleBar && (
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
                  groupMode === 'tag' && styles.sortToggleBtnActiveIndigo,
                ]}
                onPress={() => setGroupMode('tag')}
              >
                <Ionicons
                  name="pricetags-outline"
                  size={15}
                  color={groupMode === 'tag' ? '#FFFFFF' : '#475569'}
                />
                <Text
                  style={[
                    styles.sortToggleText,
                    groupMode === 'tag' && styles.sortToggleTextActive,
                  ]}
                >
                  {t(language, 'byTag')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) =>
              activeIsBofrost ? (
                <BofrostItemRow
                  item={item}
                  language={language}
                  onToggleChecked={(it) =>
                    activeListId && toggleItemCheckedDoc(activeListId, it)
                  }
                  onChangeQuantity={(it, dir) =>
                    activeListId && changeItemQuantityDoc(activeListId, it, dir)
                  }
                  onOpenDetail={(it) => setBofrostDetailItem(it)}
                  onDelete={(it) =>
                    activeListId && deleteItemDoc(activeListId, it.id)
                  }
                />
              ) : (
                <SwipeableItemRow
                  item={item}
                  tagColor={getColorForTag((item.tag || '').trim())}
                  language={language}
                  canMove={canMoveCurrentListItems}
                  onMove={(it) => setItemToMove(it)}
                  onCheckPress={(it) =>
                    activeListId && toggleItemCheckedDoc(activeListId, it)
                  }
                  onPartialPress={(it) => setPickProgressItem(it)}
                  onEditPress={setEditingItem}
                  onChangeQty={(it, dir) =>
                    activeListId && changeItemQuantityDoc(activeListId, it, dir)
                  }
                  onDelete={(id) => activeListId && deleteItemDoc(activeListId, id)}
                />
              )
            }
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
                  {tagFilter
                    ? t(language, 'emptyFilterTitle')
                    : t(language, 'emptyListTitle')}
                </Text>
                <Text style={styles.emptySub}>
                  {tagFilter
                    ? t(language, 'emptyFilterSub')
                    : t(language, 'emptyListSub')}
                </Text>
              </View>
            }
          />

          {!addPanelOpen && (
            <TouchableOpacity
              style={[styles.fabAddButton, { backgroundColor: activeListColor }]}
              activeOpacity={0.85}
              onPress={handleOpenAddModal}
            >
              <Ionicons name="add" size={22} color={activeHeaderTextColor} />
              <Text style={[styles.fabAddText, { color: activeHeaderTextColor }]}>
                {t(language, 'add')}
              </Text>
            </TouchableOpacity>
          )}

          <View style={[styles.bottomContextBar, { backgroundColor: activeListColor }]}>
            {activeList?.storeId &&
              (!activeIsBofrost || (canDebug && debugMode)) &&
              (currentListHasCard || !isSharedList || isListAdmin) && (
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

          <BofrostAddModal
            visible={bofrostAddVisible}
            sitePresetId={activeBofrostPresetId}
            language={language}
            onClose={() => setBofrostAddVisible(false)}
            onAddProduct={handleAddBofrostProduct}
            onInspectProduct={(prod) => setBofrostDetailItem(prod)}
          />

          <BofrostProductDetailModal
            visible={Boolean(bofrostDetailItem)}
            item={bofrostDetailItem}
            sitePresetId={activeBofrostPresetId}
            language={language}
            onClose={() => setBofrostDetailItem(null)}
            onAddOrIncrement={async (prod) => {
              await handleAddBofrostProduct(prod);
              setBofrostDetailItem(null);
            }}
          />

          <GlobalMenuModal
            visible={globalMenuVisible}
            user={user}
            language={language}
            canDebug={canDebug}
            debugMode={debugMode}
            rememberLastList={rememberLastList}
            totalSavedCardsCount={totalSavedCardsCount}
            appVersion={appConfig.expo.version}
            onClose={() => setGlobalMenuVisible(false)}
            onOpenLinkingGuest={() => setLinkingGuestModal(true)}
            onOpenWallet={() => setWalletScreenVisible(true)}
            onOpenTagsManager={() => setTagsManagerVisible(true)}
            onChangeLanguage={async (code) => {
              setLanguage(code);
              await updateUserDoc(user?.uid, { language: code });
            }}
            onToggleRememberLastList={() => setRememberLastList(!rememberLastList)}
            onToggleDebugMode={async () => {
              const nextDebug = !debugMode;
              setDebugMode(nextDebug);
              await updateUserDoc(user?.uid, { debugMode: nextDebug });
            }}
            onLogout={() => signOut(auth)}
          />

          {activeIsBofrost ? (
            <BofrostEditItemModal
              item={editingItem}
              categories={safeCategories}
              allTags={allTags}
              tagColors={resolvedTagColors}
              showTagSort={showSortToggleBar}
              language={language}
              onClose={() => setEditingItem(null)}
              onSave={handleSaveEditedItem}
            />
          ) : (
            <EditItemModal
              item={editingItem}
              categories={safeCategories}
              allTags={allTags}
              tagColors={resolvedTagColors}
              language={language}
              debugMode={canDebug && debugMode}
              onClose={() => setEditingItem(null)}
              onSave={handleSaveEditedItem}
            />
          )}

          <MoveItemModal
            visible={Boolean(itemToMove)}
            item={itemToMove}
            lists={orderedLists}
            activeListId={activeListId}
            listColors={listColors}
            moving={movingItem}
            language={language}
            onClose={() => {
              if (!movingItem) setItemToMove(null);
            }}
            onSelectTargetList={handleConfirmMoveItem}
          />

          <TagsManagerModal
            visible={tagsManagerVisible}
            savedTags={allTags}
            tagColors={resolvedTagColors}
            tagsScope={tagsScope}
            items={items}
            language={language}
            onClose={() => setTagsManagerVisible(false)}
            onAddTag={async (name, color) => {
              await saveTagName(name, color);
              setSelectedTag(resolveCanonicalTag(name));
            }}
            onRenameTag={handleRenameTag}
            onChangeTagColor={handleChangeTagColor}
            onChangeTagsScope={async (nextScope) => {
              setTagsScope(nextScope);
              await updateUserDoc(user?.uid, { tagsScope: nextScope });
            }}
            onDeleteTag={handleDeleteTag}
            onSelectTag={setSelectedTag}
          />

          <PickQuantityModal
            item={activeProgressItem}
            language={language}
            onClose={() => setPickProgressItem(null)}
            onConfirm={async (item, newPicked, newTotalQty, newUnit) => {
              if (!activeListId || !item) return;
              await updateItemPickedProgressDoc(
                activeListId,
                item,
                newPicked,
                newTotalQty,
                newUnit
              );
              setPickProgressItem(null);
            }}
          />

          <ManageListModal
            visible={manageListModalVisible}
            language={language}
            isListAdmin={isListAdmin}
            isListOwner={isListOwner}
            activeListId={activeListId}
            orderedLists={orderedLists}
            renameListInput={renameListInput}
            onChangeRenameListInput={setRenameListInput}
            editListStore={editListStore}
            onSelectStore={setEditListStore}
            itemCount={items.length}
            editListSitePresetId={editListSitePresetId}
            onSelectSitePreset={setEditListSitePresetId}
            editListShowTagSort={editListShowTagSort}
            onToggleShowTagSort={setEditListShowTagSort}
            onListCleared={() => setEditListSitePresetId(DEFAULT_BOFROST_PRESET)}
            availableTags={allTags}
            selectedTags={editListTags}
            onChangeSelectedTags={setEditListTags}
            tagColors={resolvedTagColors}
            editListColor={editListColor}
            onSelectColor={setEditListColor}
            listColorLabel={getListColorSectionLabel()}
            onMoveList={handleMoveList}
            onClose={() => setManageListModalVisible(false)}
            onSave={handleSaveManagedList}
            onDeleteList={handleDeleteList}
            onLeaveList={handleLeaveActiveList}
          />

          <ShareListModal
            visible={shareModalVisible}
            language={language}
            activeList={activeList}
            user={user}
            isListAdmin={isListAdmin}
            isListOwner={isListOwner}
            shareEmail={shareEmail}
            onChangeShareEmail={setShareEmail}
            sharedMembers={sharedMembers}
            loadingMembers={loadingMembers}
            onClose={() => setShareModalVisible(false)}
            onShareList={handleShareList}
            onToggleAdmin={handleToggleAdmin}
            onRemoveMember={handleRemoveMember}
          />

          <NewListModal
            visible={newListModalVisible}
            language={language}
            newListName={newListName}
            onChangeNewListName={setNewListName}
            newListStore={newListStore}
            onSelectStore={setNewListStore}
            availableTags={allTags}
            selectedTags={newListTags}
            onChangeSelectedTags={setNewListTags}
            tagColors={resolvedTagColors}
            onClose={() => {
              setNewListName('');
              setNewListStore(null);
              setNewListTags([]);
              setNewListModalVisible(false);
            }}
            onCreateList={handleCreateList}
          />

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

      <ScannerModal
        visible={scannerVisible}
        scanned={scanned}
        loadingProduct={loadingProduct}
        selectedTag={selectedTag}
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
  listChipText: { color: '#475569', fontWeight: '600', fontSize: 13 },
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
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#475569', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#94A3B8', textAlign: 'center', marginTop: 6 },
});