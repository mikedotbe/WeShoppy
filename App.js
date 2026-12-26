import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SectionList,
  Modal,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import appConfig from './app.json';
import { auth, db } from './firebaseConfig';
import {
  getCategoriesForDomain,
  getCategoryLabel,
} from './src/constants/categories';
import { FEATURES, FREE_LIMITS } from './src/constants/features';
import { isChristmasSeason } from './src/utils/seasonalTheme';
import ChristmasSticker from './src/components/ChristmasSticker';
import { formatQuantityWithUnit } from './src/constants/units';
import { detectCategory } from './src/services/productService';
import {
  DEFAULT_BOFROST_PRESET,
  syncBofrostDeliveryReminders,
  triggerBofrostTestReminder,
  scheduleBofrostTestAtTime,
} from './src/services/bofrostService';
import {
  subscribeNotificationTaps,
  subscribeAppActiveSync,
  getScheduledNotificationsDebug,
} from './src/services/notificationService';
import { t } from './src/i18n/translations';
import useFirestoreSync from './src/hooks/useFirestoreSync';
import { useUserPlan } from './src/hooks/useUserPlan';
import usePersonalCatalog from './src/hooks/usePersonalCatalog';
import useListManagement from './src/hooks/useListManagement';
import useTagsManager from './src/hooks/useTagsManager';
import useItemActions from './src/hooks/useItemActions';
import useBarcodeScanner from './src/hooks/useBarcodeScanner';
import {
  buildListSections,
  createListDoc,
  updateUserDoc,
} from './src/services/listService';
import { isBookList } from './src/services/bookService';
import ListHeaderBar from './src/components/ListHeaderBar';
import TagFilterBar from './src/components/TagFilterBar';
import BottomContextBar from './src/components/BottomContextBar';
import SwipeableItemRow from './src/components/SwipeableItemRow';
import BookItemRow from './src/components/BookItemRow';
import BofrostItemRow from './src/components/BofrostItemRow';
import BofrostListHeader from './src/components/BofrostListHeader';
import BofrostAddModal from './src/components/BofrostAddModal';
import BofrostProductDetailModal from './src/components/BofrostProductDetailModal';
import BofrostEditItemModal from './src/components/BofrostEditItemModal';
import BofrostDeliveryDateModal from './src/components/BofrostDeliveryDateModal';
import EditItemModal from './src/components/EditItemModal';
import BookDetailModal from './src/components/BookDetailModal';
import MoveItemModal from './src/components/MoveItemModal';
import TagsManagerModal from './src/components/TagsManagerModal';
import ScannerModal from './src/components/ScannerModal';
import BookDetectedModal from './src/components/BookDetectedModal';
import PickQuantityModal from './src/components/PickQuantityModal';
import LoyaltyCardModal from './src/components/LoyaltyCardModal';
import WalletScreen from './src/components/WalletScreen';
import AuthScreen from './src/components/AuthScreen';
import GlobalMenuModal from './src/components/GlobalMenuModal';
import ManageListModal from './src/components/ManageListModal';
import ShareListModal from './src/components/ShareListModal';
import NewListModal from './src/components/NewListModal';
import AddItemPanelV2 from './src/components/AddItemPanelV2';
import PersonalCatalogModal from './src/components/PersonalCatalogModal';
import BarcodeLookupDebugModal from './src/components/BarcodeLookupDebugModal';
import ProGateModal from './src/components/ProGateModal';

const isDebugPreviewId = (id) =>
  id === '__DEBUG_DELHAIZE__' ||
  id === '__DEBUG_CARREFOUR__' ||
  id === '__DEBUG_CARREFOUR_FR__' ||
  id === '__DEBUG_NEWPHARMA__' ||
  id === '__DEBUG_ACTION_BE__' ||
  id === '__DEBUG_HUBO__' ||
  id === '__DEBUG_VANDENBORRE__' ||
  id === '__DEBUG_COOLBLUE__' ||
  id === '__DEBUG_GEORGES__' ||
  id === '__DEBUG_MR_BRICOLAGE__';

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
    orderedLists,
    activeListId,
    activeListReady,
    setActiveListId,
    items,
    itemsLoading,
    remainingCountByList,
    tagsScope,
    setTagsScope,
    tagColors,
    personalLoyaltyCards,
    listColors,
    setListOrder,
  } = useFirestoreSync();

  const [debugProOverride, setDebugProOverride] = useState(null);
  const [proGateFeature, setProGateFeature] = useState(null);
  const [linkingGuestModal, setLinkingGuestModal] = useState(false);
  const [globalMenuVisible, setGlobalMenuVisible] = useState(false);
  const [catalogManagerVisible, setCatalogManagerVisible] = useState(false);
  const [barcodeLookupDebugVisible, setBarcodeLookupDebugVisible] = useState(false);
  const [pendingNotificationListId, setPendingNotificationListId] = useState(null);
  const [scannedBanner, setScannedBanner] = useState(null);
  const [scannedProductDraft, setScannedProductDraft] = useState(null);
  const [detectedBook, setDetectedBook] = useState(null);
  const scannedBannerTimerRef = useRef(null);
  const lastSharedCatalogSyncSigRef = useRef('');
  const catalogScanCallbackRef = useRef(null);

  const debugActive = Boolean(canDebug && debugMode);
  const { isPro, plan, hasFeature } = useUserPlan(
    user,
    debugActive ? debugProOverride : null
  );

  // Catalogue Mémoire Pro synchronisé en temps réel (inactif pour les comptes gratuits)
  const {
    catalogEnabled,
    catalogReady,
    catalogEntries,
    findCatalogByBarcode,
    searchCatalog,
    saveCatalogEntry,
    linkBarcodeToCatalog,
    resetCatalogBarcode,
    syncSharedItemsIntoCatalog,
  } = usePersonalCatalog({
    user,
    hasFeature,
  });

  const {
    activeList,
    activePrimaryType,
    activeSecondaryTypes,
    activeIsBofrost,
    activeBofrostPresetId,
    showSortToggleBar,
    isSharedList,
    isListOwner,
    isListAdmin,
    activeListColor,
    canMoveCurrentListItems,
    handleMoveList,
    getListColorSectionLabel,
    walletScreenVisible,
    setWalletScreenVisible,
    loyaltyModalVisible,
    setLoyaltyModalVisible,
    scannedCardDraft,
    setScannedCardDraft,
    cardModalStoreId,
    cardModalIsShared,
    cardModalStore,
    cardModalStoreName,
    cardModalCustomMeta,
    updateCardModalCustomMeta,
    cardModalCanEdit,
    activePersonalCard,
    activeLoyaltyCard,
    currentListHasCard,
    showCardButton,
    totalSavedCardsCount,
    handleSaveLoyaltyCard,
    handleDeleteLoyaltyCard,
    openActiveListCardModal,
    handleSelectWalletCard,
    handleAddNewWalletCard,
    closeWalletScreen,
    closeLoyaltyModal,
    shareModalVisible,
    setShareModalVisible,
    shareEmail,
    setShareEmail,
    sharedMembers,
    loadingMembers,
    handleShareList,
    handleToggleAdmin,
    handleRemoveMember,
    newListModalVisible,
    newListName,
    setNewListName,
    newListStore,
    setNewListStore,
    newListPrimaryType,
    setNewListPrimaryType,
    newListSecondaryTypes,
    setNewListSecondaryTypes,
    newListTags,
    setNewListTags,
    openNewListModalWithGate,
    closeNewListModal,
    handleCreateList,
    manageListModalVisible,
    setManageListModalVisible,
    renameListInput,
    setRenameListInput,
    editListStore,
    setEditListStore,
    editListPrimaryType,
    setEditListPrimaryType,
    editListSecondaryTypes,
    setEditListSecondaryTypes,
    editListSitePresetId,
    setEditListSitePresetId,
    editListShowTagSort,
    setEditListShowTagSort,
    editListTags,
    setEditListTags,
    editListColor,
    setEditListColor,
    openManageListFor,
    handleSaveManagedList,
    handleDeleteList,
    handleLeaveActiveList,
  } = useListManagement({
    user,
    lists,
    orderedLists,
    activeListId,
    setActiveListId,
    listColors,
    personalLoyaltyCards,
    setListOrder,
    isPro,
    hasFeature,
    debugActive,
    language,
    onRequireProFeature: setProGateFeature,
  });

  const activeIsBookList = useMemo(() => isBookList(activeList), [activeList]);

  const {
    tagFilter,
    groupMode,
    setGroupMode,
    selectedTag,
    setSelectedTag,
    tagsManagerVisible,
    setTagsManagerVisible,
    allTags,
    selfColor,
    resolvedTagColors,
    filteredItems,
    resolveCanonicalTag,
    ensureTagInActiveList,
    getColorForTag,
    toggleTagFilter,
    saveTagName,
    handleChangeTagColor,
    handleRenameTag,
    handleDeleteTag,
  } = useTagsManager({
    user,
    lists,
    activeList,
    activeListId,
    items,
    tagsScope,
    tagColors,
    isListAdmin,
    showSortToggleBar,
    language,
  });

  const safeCategories = useMemo(
    () => getCategoriesForDomain(activePrimaryType, categories),
    [activePrimaryType, categories]
  );

  const {
    textInput,
    handleChangeTextInput,
    selectedUnit,
    handleSelectUnit,
    selectedQuantity,
    setSelectedQuantity,
    newItemNoteInput,
    setNewItemNoteInput,
    addPanelOpen,
    setAddPanelOpen,
    bofrostAddVisible,
    setBofrostAddVisible,
    bofrostDetailItem,
    setBofrostDetailItem,
    bofrostDateModalVisible,
    setBofrostDateModalVisible,
    editingItem,
    setEditingItem,
    itemToMove,
    setItemToMove,
    movingItem,
    pickProgressItem,
    setPickProgressItem,
    activeProgressItem,
    remainingCount,
    checkedCount,
    handleSaveEditedItem,
    handleConfirmMoveItem,
    handleClearChecked,
    handleAddBofrostProduct,
    handleSaveBofrostNextDelivery,
    handleOpenAddModal,
    addCatalogItem,
    addManualItem,
    addMultipleManualItems,
    handleToggleItemChecked,
    handleChangeItemQuantity,
    handleDeleteItem,
    handleConfirmPickedProgress,
  } = useItemActions({
    user,
    activeListId,
    activeStoreId: activeList?.storeId || null,
    activePrimaryType,
    activeIsBofrost,
    activeBofrostPresetId,
    isListAdmin,
    items,
    filteredItems,
    categories: safeCategories,
    tagFilter,
    selectedTag,
    setSelectedTag,
    ensureTagInActiveList,
    hasFeature,
    onRequireProFeature: setProGateFeature,
    catalogEnabled,
    saveCatalogEntry,
    resetCatalogBarcode,
    language,
  });

  // Détecte si l'utilisateur possède déjà une liste Librairie Club
  const clubList = useMemo(
    () =>
      lists.find(
        (l) =>
          String(l.storeId || '').toLowerCase() === 'club' ||
          /\bclub\b/i.test(String(l.name || ''))
      ) || null,
    [lists]
  );

  const createClubLocked =
    !hasFeature(FEATURES.UNLIMITED_LISTS) && lists.length >= FREE_LIMITS.maxLists;

  const handleSaveEditedBook = async (itemId, payload) => {
    if (!activeListId || !itemId) return;
    try {
      await updateDoc(doc(db, 'lists', activeListId, 'items', itemId), payload);
      setEditingItem(null);
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg')
      );
    }
  };

  // Import doux pour les membres Pro sur une liste partagée :
  // enrichit leur catalogue personnel avec les articles scannés/aliasés présents sur la liste
  useEffect(() => {
    if (
      !catalogEnabled ||
      !catalogReady ||
      !isSharedList ||
      activeIsBofrost ||
      !activeListId ||
      items.length === 0
    ) {
      return;
    }

    const signature = `${activeListId}:${items
      .filter((i) => i.barcode || i.image || (Array.isArray(i.aliases) && i.aliases.length > 0))
      .map((i) => `${i.id}|${i.barcode || ''}|${i.name || ''}|${(i.aliases || []).length}`)
      .sort()
      .join(';')}`;

    if (!signature || signature === lastSharedCatalogSyncSigRef.current) return;
    lastSharedCatalogSyncSigRef.current = signature;

    syncSharedItemsIntoCatalog(items, {
      storeId: activeList?.storeId || null,
      primaryType: activePrimaryType,
    }).catch(() => {});
  }, [
    catalogEnabled,
    catalogReady,
    isSharedList,
    activeIsBofrost,
    activeListId,
    activeList?.storeId,
    activePrimaryType,
    items,
    syncSharedItemsIntoCatalog,
  ]);

  // Affiche le bandeau d'ajustement rapide [- +] pendant 4 s après association code-barres
  const showScannedBanner = (info) => {
    if (!info?.id) return;
    if (scannedBannerTimerRef.current) {
      clearTimeout(scannedBannerTimerRef.current);
    }
    setScannedBanner(info);
    scannedBannerTimerRef.current = setTimeout(() => {
      setScannedBanner(null);
      scannedBannerTimerRef.current = null;
    }, 4000);
  };

  useEffect(() => {
    setScannedBanner(null);
    setScannedProductDraft(null);
    setDetectedBook(null);
    if (scannedBannerTimerRef.current) {
      clearTimeout(scannedBannerTimerRef.current);
      scannedBannerTimerRef.current = null;
    }
  }, [activeListId]);

  useEffect(() => {
    return () => {
      if (scannedBannerTimerRef.current) {
        clearTimeout(scannedBannerTimerRef.current);
      }
    };
  }, []);

  const {
    scannerVisible,
    scannerMode,
    scanned,
    loadingProduct,
    linkingItemName,
    handleOpenScanner,
    closeScanner,
    handleBarCodeScanned,
  } = useBarcodeScanner({
    activeListId,
    activeStoreId: activeList?.storeId || null,
    activePrimaryType,
    categories: safeCategories,
    language,
    debugActive,
    catalogEnabled,
    findCatalogByBarcode,
    linkBarcodeToCatalog,
    onProductScanned: showScannedBanner,
    onProductScannedToPanel: (entry) => {
      setScannedProductDraft(entry);
      setAddPanelOpen(true);
    },
    onBookDetectedFallback: (book) => {
      setDetectedBook(book);
    },
    onLinkBarcodeCancelled: (draft) => {
      if (draft) setEditingItem(draft);
    },
    onLoyaltyCardScanned: (draft) => {
      setScannedCardDraft(draft);
      setLoyaltyModalVisible(true);
    },
  });

  const handleOpenPersonalCatalog = () => {
    if (!catalogEnabled) {
      setProGateFeature(t(language, 'proBenefitPersonalCatalog'));
      return;
    }
    setCatalogManagerVisible(true);
  };

  const handleScannerBarcodeInput = ({ data, type }) => {
    if (catalogScanCallbackRef.current) {
      const cb = catalogScanCallbackRef.current;
      catalogScanCallbackRef.current = null;
      closeScanner();
      if (data) cb(String(data).trim());
      return;
    }
    handleBarCodeScanned({ data, type });
  };

  const handleAddDetectedBookToClub = async (book, targetClubList) => {
    if (!book || !targetClubList?.id) return;
    try {
      const bookGenre = book.genre || 'livre';
      await addDoc(collection(db, 'lists', targetClubList.id, 'items'), {
        name: book.name,
        productName: book.productName || null,
        genre: bookGenre,
        category: bookGenre,
        brand: book.brand || null,
        image: book.image || null,
        barcode: book.barcode || null,
        bookFormat: book.bookFormat || null,
        packaging: book.packaging || null,
        price: book.price ?? null,
        priceFormatted: book.priceFormatted || null,
        publisher: book.publisher || null,
        pages: book.pages ?? null,
        publishedDate: book.publishedDate || null,
        description: book.description || null,
        productUrl: book.productUrl || null,
        source: book.source || 'club',
        quantity: 1,
        unit: 'p',
        pickedQuantity: 0,
        tag: '',
        note: '',
        checked: false,
        createdAtMs: Date.now(),
      });
      setDetectedBook(null);
      showScannedBanner({
        id: `book_${book.barcode}_${Date.now()}`,
        name: `${book.productName || book.name} → ${targetClubList.name}`,
        quantity: 1,
        unit: 'p',
        _readOnly: true,
      });
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg')
      );
    }
  };

  const handleCreateClubListAndAddBook = async (book) => {
    if (!book || !user?.uid) return;

    if (createClubLocked) {
      setDetectedBook(null);
      setProGateFeature(t(language, 'proBenefitUnlimitedLists'));
      return;
    }

    try {
      const newListName = 'Librairie Club';
      const newListId = await createListDoc({
        uid: user.uid,
        name: newListName,
        storeId: 'club',
        tags: [],
      });

      await handleAddDetectedBookToClub(book, {
        id: newListId,
        name: newListName,
      });
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg')
      );
    }
  };

  const handleKeepDetectedBookInActiveList = async (book) => {
    if (!book || !activeListId) return;
    try {
      const bookGenre = book.genre || 'livre';
      const resolvedCategory = activeIsBookList ? bookGenre : 'catBook';
      const createdRef = await addDoc(
        collection(db, 'lists', activeListId, 'items'),
        {
          name: book.name,
          productName: book.productName || null,
          genre: bookGenre,
          category: resolvedCategory,
          brand: book.brand || null,
          image: book.image || null,
          barcode: book.barcode || null,
          bookFormat: book.bookFormat || null,
          packaging: book.packaging || null,
          price: book.price ?? null,
          priceFormatted: book.priceFormatted || null,
          publisher: book.publisher || null,
          pages: book.pages ?? null,
          publishedDate: book.publishedDate || null,
          description: book.description || null,
          productUrl: book.productUrl || null,
          source: book.source || 'club',
          quantity: 1,
          unit: 'p',
          pickedQuantity: 0,
          tag: selectedTag || '',
          note: '',
          checked: false,
          createdAtMs: Date.now(),
        }
      );
      setDetectedBook(null);
      showScannedBanner({
        id: createdRef.id,
        name: book.productName || book.name,
        quantity: 1,
        unit: 'p',
      });
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg')
      );
    }
  };

  const listsRef = useRef(lists);
  listsRef.current = lists;

  const languageRef = useRef(language);
  languageRef.current = language;

  useEffect(() => {
    if (!user || !lists.length) return;
    syncBofrostDeliveryReminders(lists, language);
  }, [user?.uid, lists, language]);

  useEffect(() => {
    if (!user?.uid) return;
    return subscribeAppActiveSync(() => {
      if (listsRef.current.length) {
        syncBofrostDeliveryReminders(listsRef.current, languageRef.current);
      }
    });
  }, [user?.uid]);

  useEffect(() => {
    return subscribeNotificationTaps((data) => {
      if (data?.listId) {
        setPendingNotificationListId(String(data.listId));
      }
    });
  }, []);

  useEffect(() => {
    if (!pendingNotificationListId || !activeListReady) return;
    const exists = lists.some((l) => l.id === pendingNotificationListId);
    if (exists) {
      setBofrostDateModalVisible(false);
      setManageListModalVisible(false);
      setGlobalMenuVisible(false);
      setCatalogManagerVisible(false);
      setBarcodeLookupDebugVisible(false);
      setWalletScreenVisible(false);
      setActiveListId(pendingNotificationListId);
    }
    setPendingNotificationListId(null);
  }, [
    pendingNotificationListId,
    activeListReady,
    lists,
    setActiveListId,
    setBofrostDateModalVisible,
    setManageListModalVisible,
    setWalletScreenVisible,
  ]);

  const getDebugPreviewDomain = (previewId) => {
    if (previewId === '__DEBUG_VANDENBORRE__' || previewId === '__DEBUG_COOLBLUE__') {
      return 'tech';
    }
    if (
      previewId === '__DEBUG_HUBO__' ||
      previewId === '__DEBUG_GEORGES__' ||
      previewId === '__DEBUG_MR_BRICOLAGE__'
    ) {
      return 'diy';
    }
    return activePrimaryType;
  };

  const handlePreviewDebugItem = (previewItem) => {
    const previewCats = getCategoriesForDomain(
      getDebugPreviewDomain(previewItem?.id),
      categories
    );
    const detectedCat = detectCategory(
      previewItem.name,
      previewCats,
      previewItem.categoriesTags || []
    );
    setEditingItem({
      ...previewItem,
      category: detectedCat || 'catOther',
    });
  };

  const sections = useMemo(
    () =>
      buildListSections({
        filteredItems,
        categories: safeCategories,
        groupMode,
        showSortToggleBar,
        activeIsBofrost,
        activeIsBookList,
        selfColor,
        language,
        resolveCanonicalTag,
        getColorForTag,
      }),
    [
      filteredItems,
      safeCategories,
      groupMode,
      showSortToggleBar,
      activeIsBofrost,
      activeIsBookList,
      selfColor,
      language,
      resolveCanonicalTag,
      getColorForTag,
    ]
  );

  const liveScannedBannerItem = useMemo(() => {
    if (!scannedBanner?.id) return null;
    if (scannedBanner._readOnly) return scannedBanner;
    return items.find((i) => i.id === scannedBanner.id) || scannedBanner;
  }, [scannedBanner, items]);

  const handleStepScannedBanner = (dir) => {
    if (!liveScannedBannerItem || liveScannedBannerItem._readOnly) return;
    handleChangeItemQuantity(liveScannedBannerItem, dir);
    showScannedBanner(liveScannedBannerItem);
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
        debugModeEnabled={debugActive}
      />
    );
  }

  const activeFilterLabel =
    showSortToggleBar && tagFilter
      ? tagFilter === '__SELF__'
        ? t(language, 'me')
        : tagFilter
      : null;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={activeListColor} />

      {walletScreenVisible ? (
        <WalletScreen
          personalCards={personalLoyaltyCards}
          lists={lists}
          language={language}
          blockBackHandler={scannerVisible || loyaltyModalVisible}
          onSelectCard={handleSelectWalletCard}
          onAddNewCardForStore={handleAddNewWalletCard}
          onClose={closeWalletScreen}
        />
      ) : (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
          <ListHeaderBar
            activeList={activeList}
            activeListId={activeListId}
            activeListColor={activeListColor}
            orderedLists={orderedLists}
            listColors={listColors}
            remainingCountByList={remainingCountByList}
            currentUserUid={user?.uid}
            hideListTabs={addPanelOpen}
            isListOwner={isListOwner}
            isListAdmin={isListAdmin}
            remainingCount={remainingCount}
            checkedCount={checkedCount}
            activeFilterLabel={activeFilterLabel}
            showBofrostDelivery={activeIsBofrost}
            nextDeliveryDate={activeList?.nextDeliveryDate || null}
            canEditDeliveryDate={isListAdmin}
            onPressDeliveryDate={() => {
              if (isListAdmin) setBofrostDateModalVisible(true);
            }}
            language={language}
            onSelectList={setActiveListId}
            onLongPressList={(listItem) => {
              setActiveListId(listItem.id);
              openManageListFor(listItem);
            }}
            onOpenManageActiveList={() => openManageListFor(activeList)}
            onOpenGlobalMenu={() => setGlobalMenuVisible(true)}
            onOpenNewList={openNewListModalWithGate}
          />

          {activeIsBofrost && (
            <BofrostListHeader
              items={filteredItems}
              sitePresetId={activeBofrostPresetId}
              language={language}
            />
          )}

          {!activeIsBofrost && addPanelOpen && (
            <AddItemPanelV2
              language={language}
              activeListColor={activeListColor}
              activeStoreId={activeList?.storeId || null}
              activePrimaryType={activePrimaryType}
              activeSecondaryTypes={activeSecondaryTypes}
              categories={safeCategories}
              isBookList={activeIsBookList}
              catalogEnabled={catalogEnabled}
              searchCatalog={searchCatalog}
              onSelectCatalogSuggestion={addCatalogItem}
              scannedProductDraft={scannedProductDraft}
              onConsumeScannedProductDraft={() => setScannedProductDraft(null)}
              textInput={textInput}
              onChangeTextInput={handleChangeTextInput}
              selectedUnit={selectedUnit}
              onSelectUnit={handleSelectUnit}
              selectedQuantity={selectedQuantity}
              onChangeQuantity={setSelectedQuantity}
              newItemNoteInput={newItemNoteInput}
              onChangeNoteInput={setNewItemNoteInput}
              selectedTag={selectedTag}
              onSelectTag={setSelectedTag}
              allTags={allTags}
              selfColor={selfColor}
              getColorForTag={getColorForTag}
              onAddManualItem={addManualItem}
              onAddMultipleItems={addMultipleManualItems}
              onOpenScanner={() => handleOpenScanner('product')}
              onOpenTagsManager={() => setTagsManagerVisible(true)}
              onClose={() => setAddPanelOpen(false)}
            />
          )}

          <TagFilterBar
            visible={showSortToggleBar && !addPanelOpen}
            items={items}
            allTags={allTags}
            tagFilter={tagFilter}
            selfColor={selfColor}
            getColorForTag={getColorForTag}
            groupMode={groupMode}
            language={language}
            onToggleTagFilter={toggleTagFilter}
            onChangeGroupMode={setGroupMode}
          />

          <SectionList
            sections={sections}
            key={activeListId}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) =>
              activeIsBofrost ? (
                <BofrostItemRow
                  item={item}
                  language={language}
                  onToggleChecked={handleToggleItemChecked}
                  onChangeQuantity={handleChangeItemQuantity}
                  onOpenDetail={setBofrostDetailItem}
                  onDelete={handleDeleteItem}
                />
              ) : activeIsBookList ? (
                <BookItemRow
                  item={item}
                  tagColor={getColorForTag((item.tag || '').trim())}
                  canMove={canMoveCurrentListItems}
                  onMove={setItemToMove}
                  onCheckPress={handleToggleItemChecked}
                  onEditPress={setEditingItem}
                  onDelete={handleDeleteItem}
                />
              ) : (
                <SwipeableItemRow
                  item={item}
                  tagColor={getColorForTag((item.tag || '').trim())}
                  language={language}
                  canMove={canMoveCurrentListItems}
                  onMove={setItemToMove}
                  onCheckPress={handleToggleItemChecked}
                  onPartialPress={setPickProgressItem}
                  onEditPress={setEditingItem}
                  onChangeQty={handleChangeItemQuantity}
                  onDelete={handleDeleteItem}
                />
              )
            }
            renderSectionHeader={({ section }) => (
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderLeft}>
                  {section.iconSet === 'mci' ? (
                    <MaterialCommunityIcons
                      name={section.icon}
                      size={19}
                      color={section.color}
                    />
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
              itemsLoading ? (
                <View style={styles.emptyState}>
                  <ActivityIndicator size="large" color={activeListColor} />
                </View>
              ) : (
                <View style={styles.emptyState}>
                  {isChristmasSeason() ? (
                    <ChristmasSticker
                      variant="pale"
                      size={112}
                      style={{ marginBottom: 4 }}
                    />
                  ) : (
                    <Ionicons name="cart-outline" size={64} color="#CBD5E1" />
                  )}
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
              )
            }
          />

          {liveScannedBannerItem && (
            <View style={styles.scanToastContainer}>
              <View style={styles.scanToastCard}>
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                <Text style={styles.scanToastText} numberOfLines={1}>
                  {t(language, 'scanToastAdded')} {liveScannedBannerItem.name}
                </Text>

                {!liveScannedBannerItem._readOnly && (
                  <View style={styles.scanToastStepper}>
                    <TouchableOpacity
                      style={styles.scanToastStepBtn}
                      onPress={() => handleStepScannedBanner(-1)}
                    >
                      <Ionicons name="remove" size={15} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.scanToastQty}>
                      {formatQuantityWithUnit(
                        liveScannedBannerItem.quantity || 1,
                        liveScannedBannerItem.unit || 'p',
                        language
                      )}
                    </Text>
                    <TouchableOpacity
                      style={styles.scanToastStepBtn}
                      onPress={() => handleStepScannedBanner(1)}
                    >
                      <Ionicons name="add" size={15} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  onPress={() => setScannedBanner(null)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="close" size={16} color="#94A3B8" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          <BottomContextBar
            activeListColor={activeListColor}
            addPanelOpen={addPanelOpen}
            showCardButton={showCardButton}
            currentListHasCard={currentListHasCard}
            isSharedList={isSharedList}
            memberCount={activeList?.memberUids?.length || 1}
            language={language}
            onOpenAdd={handleOpenAddModal}
            onOpenCard={openActiveListCardModal}
            onOpenShare={() => setShareModalVisible(true)}
            onOpenManageList={() => openManageListFor(activeList)}
          />

          <BofrostAddModal
            visible={bofrostAddVisible}
            sitePresetId={activeBofrostPresetId}
            language={language}
            onClose={() => setBofrostAddVisible(false)}
            onAddProduct={handleAddBofrostProduct}
            onInspectProduct={setBofrostDetailItem}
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

          <BofrostDeliveryDateModal
            visible={bofrostDateModalVisible}
            currentDateIso={activeList?.nextDeliveryDate || null}
            language={language}
            debugMode={debugActive}
            onTestNotification={async () => {
              const ok = await triggerBofrostTestReminder(activeList, language, 5);
              if (!ok) {
                Alert.alert(
                  'Debug Notif',
                  'Permission refusée ou environnement non supporté.'
                );
              }
            }}
            onScheduleAtTime={async (timeStr, targetIso) => {
              const ok = await scheduleBofrostTestAtTime(
                activeList,
                language,
                timeStr,
                targetIso
              );
              if (ok) {
                Alert.alert(
                  'Debug Notif',
                  `Rappel programmé à ${timeStr}${targetIso ? ` (${targetIso})` : " (aujourd'hui)"}.`
                );
              } else {
                Alert.alert(
                  'Debug Notif',
                  'Heure invalide (format HH:MM), déjà passée, ou permission refusée.'
                );
              }
            }}
            onInspectScheduled={async () => {
              const scheduledItems = await getScheduledNotificationsDebug();
              const summary = scheduledItems.length
                ? scheduledItems
                    .map((n) => {
                      const when = n.triggerAtMs
                        ? new Date(n.triggerAtMs).toLocaleString()
                        : 'date inconnue';
                      return `• ${n.id}\n  → ${when}`;
                    })
                    .join('\n\n')
                : 'Aucune notification programmée dans l’OS.';
              Alert.alert(`Programmées (${scheduledItems.length})`, summary);
            }}
            onClose={() => setBofrostDateModalVisible(false)}
            onSaveDate={handleSaveBofrostNextDelivery}
          />

          <GlobalMenuModal
            visible={globalMenuVisible}
            user={user}
            language={language}
            isPro={isPro}
            canDebug={canDebug}
            debugMode={debugMode}
            debugProOverride={debugProOverride}
            rememberLastList={rememberLastList}
            totalSavedCardsCount={totalSavedCardsCount}
            appVersion={appConfig.expo.version}
            onClose={() => setGlobalMenuVisible(false)}
            onOpenLinkingGuest={() => setLinkingGuestModal(true)}
            onOpenWallet={() => setWalletScreenVisible(true)}
            onOpenTagsManager={() => setTagsManagerVisible(true)}
            onOpenPersonalCatalog={handleOpenPersonalCatalog}
            onOpenBarcodeLookupDebug={() => setBarcodeLookupDebugVisible(true)}
            onChangeLanguage={async (code) => {
              setLanguage(code);
              await updateUserDoc(user?.uid, { language: code });
            }}
            onToggleRememberLastList={() => setRememberLastList(!rememberLastList)}
            onToggleDebugMode={async () => {
              const nextDebug = !debugMode;
              setDebugMode(nextDebug);
              if (!nextDebug) {
                setDebugProOverride(null);
              }
              await updateUserDoc(user?.uid, { debugMode: nextDebug });
            }}
            onLogout={() => signOut(auth)}
          />

          <PersonalCatalogModal
            visible={catalogManagerVisible}
            onClose={() => {
              catalogScanCallbackRef.current = null;
              setCatalogManagerVisible(false);
            }}
            uid={user?.uid}
            language={language}
            entries={catalogEntries}
            debugMode={debugActive}
            scannerActive={scannerVisible}
            onOpenScannerForBarcode={(cb) => {
              catalogScanCallbackRef.current = cb;
              handleOpenScanner('product');
            }}
          />

          <BarcodeLookupDebugModal
            visible={barcodeLookupDebugVisible && debugActive}
            onClose={() => {
              catalogScanCallbackRef.current = null;
              setBarcodeLookupDebugVisible(false);
            }}
            language={language}
            extraEntries={catalogEntries}
            user={user}
            plan={plan}
            isPro={isPro}
            appVersion={appConfig.expo.version}
            debugProOverride={debugProOverride}
            onChangeDebugProOverride={setDebugProOverride}
            onPreviewDebugItem={handlePreviewDebugItem}
            onOpenLinkingGuest={() => setLinkingGuestModal(true)}
            scannerActive={scannerVisible}
            onOpenScannerForBarcode={(cb) => {
              catalogScanCallbackRef.current = cb;
              handleOpenScanner('product');
            }}
          />

          {activeIsBofrost && !isDebugPreviewId(editingItem?.id) ? (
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
          ) : activeIsBookList && !isDebugPreviewId(editingItem?.id) ? (
            <BookDetailModal
              item={editingItem}
              allTags={allTags}
              tagColors={resolvedTagColors}
              language={language}
              debugMode={debugActive}
              onClose={() => setEditingItem(null)}
              onSave={handleSaveEditedBook}
            />
          ) : (
            <EditItemModal
              item={editingItem}
              categories={
                isDebugPreviewId(editingItem?.id)
                  ? getCategoriesForDomain(
                      getDebugPreviewDomain(editingItem?.id),
                      categories
                    )
                  : safeCategories
              }
              activeStoreId={activeList?.storeId || null}
              activePrimaryType={activePrimaryType}
              allTags={allTags}
              tagColors={resolvedTagColors}
              language={language}
              debugMode={debugActive}
              canUseCatalog={catalogEnabled}
              onRequestLinkBarcode={(itemDraft) => {
                setEditingItem(null);
                if (!catalogEnabled) {
                  setProGateFeature(t(language, 'proBenefitPersonalCatalog'));
                  return;
                }
                handleOpenScanner('linkBarcode', { itemDraft });
              }}
              onClose={() => setEditingItem(null)}
              onSave={(itemId, payload) => {
                const currentId = itemId || editingItem?.id;
                if (isDebugPreviewId(currentId)) {
                  const label =
                    currentId === '__DEBUG_MR_BRICOLAGE__'
                      ? 'Test Mr.Bricolage'
                      : currentId === '__DEBUG_GEORGES__'
                      ? 'Test Georges.be'
                      : currentId === '__DEBUG_COOLBLUE__'
                      ? 'Test Coolblue.be'
                      : currentId === '__DEBUG_VANDENBORRE__'
                      ? 'Test Vanden Borre'
                      : currentId === '__DEBUG_HUBO__'
                      ? 'Test Hubo.be'
                      : currentId === '__DEBUG_ACTION_BE__'
                      ? 'Test Action.be'
                      : currentId === '__DEBUG_NEWPHARMA__'
                      ? 'Test Newpharma'
                      : currentId === '__DEBUG_CARREFOUR_FR__'
                      ? 'Test Carrefour.fr'
                      : currentId === '__DEBUG_CARREFOUR__'
                      ? 'Test Carrefour.be'
                      : 'Test Delhaize';
                  setEditingItem(null);
                  Alert.alert(
                    label,
                    'Aperçu fermé (non enregistré dans la liste).'
                  );
                  return;
                }
                handleSaveEditedItem(itemId, payload);
              }}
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
            isPro={isPro}
            onClose={() => setPickProgressItem(null)}
            onConfirm={handleConfirmPickedProgress}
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
            editListPrimaryType={editListPrimaryType}
            onSelectPrimaryType={setEditListPrimaryType}
            editListSecondaryTypes={editListSecondaryTypes}
            onChangeSecondaryTypes={setEditListSecondaryTypes}
            itemCount={items.length}
            editListSitePresetId={editListSitePresetId}
            onSelectSitePreset={setEditListSitePresetId}
            editListShowTagSort={editListShowTagSort}
            onToggleShowTagSort={setEditListShowTagSort}
            onListCleared={() => {
              if (activeIsBofrost) {
                setEditListSitePresetId(DEFAULT_BOFROST_PRESET);
              }
            }}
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
            newListPrimaryType={newListPrimaryType}
            onSelectPrimaryType={setNewListPrimaryType}
            newListSecondaryTypes={newListSecondaryTypes}
            onChangeSecondaryTypes={setNewListSecondaryTypes}
            availableTags={allTags}
            selectedTags={newListTags}
            onChangeSelectedTags={setNewListTags}
            tagColors={resolvedTagColors}
            onClose={closeNewListModal}
            onCreateList={handleCreateList}
          />

          <BookDetectedModal
            visible={Boolean(detectedBook)}
            book={detectedBook}
            clubList={clubList}
            language={language}
            activeListName={activeList?.name || ''}
            createClubLocked={createClubLocked}
            onAddToClubList={handleAddDetectedBookToClub}
            onCreateClubListAndAdd={handleCreateClubListAndAddBook}
            onKeepInActiveList={handleKeepDetectedBookInActiveList}
            onClose={() => setDetectedBook(null)}
          />

          <ProGateModal
            visible={Boolean(proGateFeature)}
            featureTitle={proGateFeature}
            isGuest={Boolean(user?.isAnonymous)}
            language={language}
            onClose={() => setProGateFeature(null)}
            onLinkAccount={() => setLinkingGuestModal(true)}
          />

          <Modal visible={linkingGuestModal} animationType="slide">
            <AuthScreen
              isLinkingGuest={true}
              language={language}
              debugModeEnabled={debugActive}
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
        storeName={cardModalStoreName || cardModalStore?.name || ''}
        linkItemName={linkingItemName}
        language={language}
        onBarCodeScanned={handleScannerBarcodeInput}
        onClose={() => {
          const pendingCatalogCb = catalogScanCallbackRef.current;
          catalogScanCallbackRef.current = null;
          const wasCard = scannerMode === 'loyaltyCard';
          const cancelledDraft = closeScanner();
          if (pendingCatalogCb) {
            pendingCatalogCb(null);
          } else if (wasCard) {
            setLoyaltyModalVisible(true);
          } else if (cancelledDraft) {
            setEditingItem(cancelledDraft);
          }
        }}
      />

      <LoyaltyCardModal
        visible={loyaltyModalVisible}
        storeId={cardModalStoreId}
        initialCustomName={cardModalCustomMeta?.customName || ''}
        initialCustomColor={cardModalCustomMeta?.customColor || null}
        isSharedList={cardModalIsShared}
        canEdit={cardModalCanEdit}
        activeCard={activeLoyaltyCard}
        personalCard={activePersonalCard}
        scannedDraft={scannedCardDraft}
        language={language}
        onClearScannedDraft={() => setScannedCardDraft(null)}
        onRequestScanCard={(draftMeta) => {
          if (draftMeta) updateCardModalCustomMeta(draftMeta);
          setLoyaltyModalVisible(false);
          handleOpenScanner('loyaltyCard');
        }}
        onSaveCard={handleSaveLoyaltyCard}
        onDeleteCard={handleDeleteLoyaltyCard}
        onClose={closeLoyaltyModal}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  listContent: { padding: 12, paddingBottom: 145 },
  scanToastContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 84,
    zIndex: 20,
  },
  scanToastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  scanToastText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  scanToastStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingHorizontal: 2,
  },
  scanToastStepBtn: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanToastQty: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    minWidth: 26,
    textAlign: 'center',
  },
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
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#475569', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#94A3B8', textAlign: 'center', marginTop: 6 },
});