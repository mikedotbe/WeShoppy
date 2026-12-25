import { useState, useEffect, useMemo } from 'react';
import { Alert } from 'react-native';
import { doc, updateDoc, deleteField } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import {
  detectStoreFromListName,
  getStoreById,
  resolveLoyaltyCardKey,
  resolvePersonalLoyaltyCard,
  countUniquePersonalLoyaltyCards,
} from '../constants/stores';
import { FEATURES, FREE_LIMITS } from '../constants/features';
import {
  DEFAULT_BOFROST_PRESET,
  isBofrostList,
  isBofrostStoreId,
  isClassicList,
  resolveListDomains,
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
} from '../services/listService';
import { t } from '../i18n/translations';

export default function useListManagement({
  user,
  lists = [],
  orderedLists = [],
  activeListId,
  setActiveListId,
  listColors = {},
  personalLoyaltyCards = {},
  setListOrder,
  isPro = false,
  hasFeature,
  debugActive = false,
  language = 'fr',
  onRequireProFeature,
}) {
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
  const [newListPrimaryType, setNewListPrimaryType] = useState(null);
  const [newListSecondaryTypes, setNewListSecondaryTypes] = useState([]);
  const [newListTags, setNewListTags] = useState([]);

  const [manageListModalVisible, setManageListModalVisible] = useState(false);
  const [renameListInput, setRenameListInput] = useState('');
  const [editListStore, setEditListStore] = useState(null);
  const [editListPrimaryType, setEditListPrimaryType] = useState(null);
  const [editListSecondaryTypes, setEditListSecondaryTypes] = useState([]);
  const [editListSitePresetId, setEditListSitePresetId] = useState(
    DEFAULT_BOFROST_PRESET
  );
  const [editListShowTagSort, setEditListShowTagSort] = useState(false);
  const [editListTags, setEditListTags] = useState([]);
  const [editListColor, setEditListColor] = useState(null);

  const activeList = useMemo(
    () => lists.find((l) => l.id === activeListId),
    [lists, activeListId]
  );

  const activeListDomains = useMemo(
    () => resolveListDomains(activeList),
    [activeList]
  );
  const activePrimaryType = activeListDomains.primaryType;
  const activeSecondaryTypes = activeListDomains.secondaryTypes;

  const activeIsBofrost = isBofrostList(activeList);
  const activeBofrostPresetId =
    activeList?.sitePresetId || DEFAULT_BOFROST_PRESET;
  const showSortToggleBar = !activeIsBofrost || Boolean(activeList?.showTagSort);
  const isSharedList = (activeList?.memberUids?.length || 1) > 1;
  const isListOwner = Boolean(activeList && activeList.ownerUid === user?.uid);
  const isListAdmin = Boolean(
    isListOwner || (activeList?.adminUids || []).includes(user?.uid)
  );
  const activeListColor = (activeListId && listColors[activeListId]) || '#0F172A';

  const canMoveCurrentListItems = useMemo(
    () =>
      isClassicList(activeList) &&
      orderedLists.some((l) => l.id !== activeListId && isClassicList(l)),
    [activeList, orderedLists, activeListId]
  );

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

  const getListColorSectionLabel = () => {
    const translated = t(language, 'listColorLabel');
    if (translated && translated !== 'listColorLabel') return translated;
    if (language === 'nl') return 'Kleur van de lijst (persoonlijk)';
    if (language === 'en') return 'List color (personal)';
    return 'Couleur de la liste (personnelle)';
  };

  // --- Cartes de fidélité & Wallet ---

  const cardModalStoreId = walletTarget ? walletTarget.storeId : activeList?.storeId;
  const cardModalIsShared = walletTarget ? walletTarget.isSharedList : isSharedList;
  const cardModalListId = walletTarget ? walletTarget.listId : activeListId;
  const cardModalStore = getStoreById(cardModalStoreId);
  const cardModalCustomMeta = {
    customName: walletTarget?.customName || '',
    customColor: walletTarget?.customColor || null,
  };

  const cardModalCanEdit = useMemo(() => {
    if (!cardModalIsShared) return true;
    const targetList = lists.find((l) => l.id === cardModalListId);
    if (!targetList || !user?.uid) return false;
    return (
      targetList.ownerUid === user.uid ||
      (targetList.adminUids || []).includes(user.uid)
    );
  }, [cardModalIsShared, cardModalListId, lists, user?.uid]);

  const activePersonalCard = useMemo(
    () =>
      cardModalStoreId
        ? resolvePersonalLoyaltyCard(personalLoyaltyCards, cardModalStoreId)
            ?.card || null
        : null,
    [cardModalStoreId, personalLoyaltyCards]
  );

  const activeLoyaltyCard = useMemo(() => {
    if (!cardModalStoreId) return null;
    if (cardModalIsShared) {
      const targetList = lists.find((l) => l.id === cardModalListId);
      return targetList?.loyaltyCard || null;
    }
    return activePersonalCard;
  }, [cardModalStoreId, cardModalIsShared, cardModalListId, lists, activePersonalCard]);

  const cardModalStoreName =
    cardModalStore?.name ||
    walletTarget?.customName ||
    activeLoyaltyCard?.customName ||
    activeLoyaltyCard?.customStoreName ||
    '';

  const currentListHasCard = Boolean(
    activeList?.storeId &&
      (isSharedList
        ? activeList?.loyaltyCard?.number
        : resolvePersonalLoyaltyCard(personalLoyaltyCards, activeList.storeId)
            ?.card?.number)
  );

  const activeStoreAllowsWallet = Boolean(
    activeList?.storeId &&
      getStoreById(activeList.storeId)?.showInWallet !== false
  );

  const showCardButton = Boolean(
    activeList?.storeId &&
      (!activeIsBofrost || debugActive) &&
      (currentListHasCard ||
        (activeStoreAllowsWallet && (!isSharedList || isListAdmin)))
  );

  const totalSavedCardsCount = useMemo(() => {
    let count = countUniquePersonalLoyaltyCards(personalLoyaltyCards);
    const seenSharedKeys = new Set();
    (lists || []).forEach((l) => {
      if ((l.memberUids?.length || 1) > 1 && l.storeId && l.loyaltyCard?.number) {
        const sharedNum = String(l.loyaltyCard.number).trim();
        const personalResolved = resolvePersonalLoyaltyCard(
          personalLoyaltyCards,
          l.storeId
        )?.card;
        if (String(personalResolved?.number || '').trim() === sharedNum) {
          return;
        }
        const canonicalId = resolveLoyaltyCardKey(l.storeId) || l.storeId;
        const dedupKey = `${canonicalId}::${sharedNum}`;
        if (seenSharedKeys.has(dedupKey)) return;
        seenSharedKeys.add(dedupKey);
        count += 1;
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

  const openActiveListCardModal = () => {
    if (isSharedList && !hasFeature(FEATURES.SHARED_LOYALTY_CARDS)) {
      onRequireProFeature?.(t(language, 'proBenefitSharedCards'));
      return;
    }
    setWalletTarget(null);
    setScannedCardDraft(null);
    setLoyaltyModalVisible(true);
  };

  const handleSelectWalletCard = (entry) => {
    if (entry.isSharedList && !hasFeature(FEATURES.SHARED_LOYALTY_CARDS)) {
      onRequireProFeature?.(t(language, 'proBenefitSharedCards'));
      return;
    }
    setWalletTarget({
      storeId: entry.storeId,
      isSharedList: entry.isSharedList,
      listId: entry.listId,
    });
    setScannedCardDraft(null);
    setLoyaltyModalVisible(true);
  };

  const handleAddNewWalletCard = (storeId, customMeta = null) => {
    // Vérification existence en amont (pas de blocage de quota sur les cartes personnelles / "Autre")
    const canonicalStoreId = resolveLoyaltyCardKey(storeId) || storeId;
    const existingResolved = resolvePersonalLoyaltyCard(
      personalLoyaltyCards,
      canonicalStoreId
    );
    const existingCustomName =
      existingResolved?.card?.customName ||
      existingResolved?.card?.customStoreName ||
      '';

    setWalletTarget({
      storeId: canonicalStoreId,
      isSharedList: false,
      listId: null,
      ...(customMeta?.customName || existingCustomName
        ? {
            customName: String(
              customMeta?.customName || existingCustomName
            ).trim(),
          }
        : {}),
      ...(customMeta?.customColor || existingResolved?.card?.customColor
        ? {
            customColor:
              customMeta?.customColor || existingResolved?.card?.customColor,
          }
        : {}),
    });
    setScannedCardDraft(null);
    setLoyaltyModalVisible(true);
  };

  const updateCardModalCustomMeta = (meta) => {
    if (!meta) return;
    setWalletTarget((prev) =>
      prev
        ? {
            ...prev,
            ...(meta.customName !== undefined ? { customName: meta.customName } : {}),
            ...(meta.customColor !== undefined ? { customColor: meta.customColor } : {}),
          }
        : prev
    );
  };

  const closeWalletScreen = () => {
    setWalletTarget(null);
    setLoyaltyModalVisible(false);
    setWalletScreenVisible(false);
  };

  const closeLoyaltyModal = () => {
    setScannedCardDraft(null);
    setWalletTarget(null);
    setLoyaltyModalVisible(false);
  };

  // --- Création, édition, suppression & partage des listes ---

  const openNewListModalWithGate = () => {
    if (!hasFeature(FEATURES.UNLIMITED_LISTS) && lists.length >= FREE_LIMITS.maxLists) {
      onRequireProFeature?.(t(language, 'proBenefitUnlimitedLists'));
      return;
    }
    setNewListName('');
    setNewListStore(null);
    setNewListPrimaryType(null);
    setNewListSecondaryTypes([]);
    setNewListTags([]);
    setNewListModalVisible(true);
  };

  const closeNewListModal = () => {
    setNewListName('');
    setNewListStore(null);
    setNewListPrimaryType(null);
    setNewListSecondaryTypes([]);
    setNewListTags([]);
    setNewListModalVisible(false);
  };

  const handleCreateList = async () => {
    const name = newListName.trim();
    if (!name || !user?.uid) return;

    if (!hasFeature(FEATURES.UNLIMITED_LISTS) && lists.length >= FREE_LIMITS.maxLists) {
      setNewListModalVisible(false);
      onRequireProFeature?.(t(language, 'proBenefitUnlimitedLists'));
      return;
    }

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
    if (isBofrostStoreId(finalStoreId) && !hasFeature(FEATURES.BOFROST_MODE)) {
      setNewListModalVisible(false);
      onRequireProFeature?.(t(language, 'proBenefitBofrost'));
      return;
    }

    const cleanedTags = dedupeTags(newListTags);
    const newId = await createListDoc({
      uid: user.uid,
      name,
      storeId: finalStoreId,
      tags: cleanedTags,
      sitePresetId: DEFAULT_BOFROST_PRESET,
      primaryType: finalStoreId ? null : newListPrimaryType,
      secondaryTypes: newListSecondaryTypes,
    });
    setActiveListId(newId);
    closeNewListModal();
  };

  const openManageListFor = (targetList) => {
    if (!targetList) return;
    const domains = resolveListDomains(targetList);
    setRenameListInput(targetList.name);
    setEditListStore(targetList.storeId || null);
    setEditListPrimaryType(domains.primaryType || null);
    setEditListSecondaryTypes(domains.secondaryTypes || []);
    setEditListSitePresetId(targetList.sitePresetId || DEFAULT_BOFROST_PRESET);
    setEditListShowTagSort(Boolean(targetList.showTagSort));
    setEditListTags(dedupeTags(targetList.tags || []));
    setEditListColor(listColors[targetList.id] || null);
    setManageListModalVisible(true);
  };

  const handleSaveManagedList = async () => {
    if (!activeListId) return;
    try {
      if (isListAdmin) {
        const trimmed = renameListInput.trim();
        if (!trimmed) return;

        if (isBofrostStoreId(editListStore) && !hasFeature(FEATURES.BOFROST_MODE)) {
          setManageListModalVisible(false);
          onRequireProFeature?.(t(language, 'proBenefitBofrost'));
          return;
        }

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
          primaryType: editListStore ? null : editListPrimaryType,
          secondaryTypes: editListSecondaryTypes,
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
        Alert.alert(
          t(language, 'actionImpossibleTitle'),
          t(
            language,
            err?.lockReason === 'carrefour_country'
              ? 'carrefourCountryLockedMsg'
              : 'bofrostListTypeLockedMsg'
          )
        );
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

  return {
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

    // Wallet & cartes de fidélité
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

    // Partage
    shareModalVisible,
    setShareModalVisible,
    shareEmail,
    setShareEmail,
    sharedMembers,
    loadingMembers,
    handleShareList,
    handleToggleAdmin,
    handleRemoveMember,

    // Nouvelle liste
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

    // Édition liste active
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
  };
}