import { useState, useEffect, useMemo } from 'react';
import { Alert } from 'react-native';
import {
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteField,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import {
  getUnitConfig,
  roundQuantity,
  parseQuickQuantityAndUnit,
} from '../constants/units';
import { FEATURES } from '../constants/features';
import { fetchGenericProductImage } from '../services/productService';
import { DEFAULT_BOFROST_PRESET } from '../services/bofrostService';
import { ensureNotificationPermission } from '../services/notificationService';
import {
  mergeAliases,
  resolveCatalogEntryPrimaryType,
} from '../services/catalogService';
import {
  normalizeTagKey,
  clearCheckedItemsDoc,
  resolveCategoryWithMemoryDoc,
  saveEditedItemDoc,
  changeItemQuantityDoc,
  toggleItemCheckedDoc,
  updateItemPickedProgressDoc,
  deleteItemDoc,
  moveItemToListDoc,
} from '../services/listService';
import { t } from '../i18n/translations';

export default function useItemActions({
  user,
  activeListId,
  activeStoreId = null,
  activePrimaryType = null,
  activeIsBofrost = false,
  activeBofrostPresetId = DEFAULT_BOFROST_PRESET,
  isListAdmin = false,
  items = [],
  filteredItems = [],
  categories = [],
  tagFilter = null,
  selectedTag = '',
  setSelectedTag,
  ensureTagInActiveList,
  hasFeature,
  onRequireProFeature,
  catalogEnabled = false,
  saveCatalogEntry = null,
  resetCatalogBarcode = null,
  language = 'fr',
}) {
  const [textInput, setTextInput] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('p');
  const [selectedQuantity, setSelectedQuantity] = useState(null);
  const [newItemNoteInput, setNewItemNoteInput] = useState('');
  const [addPanelOpen, setAddPanelOpen] = useState(false);

  const [bofrostAddVisible, setBofrostAddVisible] = useState(false);
  const [bofrostDetailItem, setBofrostDetailItem] = useState(null);
  const [bofrostDateModalVisible, setBofrostDateModalVisible] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [itemToMove, setItemToMove] = useState(null);
  const [movingItem, setMovingItem] = useState(false);
  const [pickProgressItem, setPickProgressItem] = useState(null);

  useEffect(() => {
    setItemToMove(null);
    setBofrostDateModalVisible(false);
  }, [activeListId]);

  const handleChangeTextInput = (nextText) => {
    setTextInput(nextText);
    if (!nextText || !nextText.trim()) {
      setSelectedQuantity(null);
      return;
    }
    const parsed = parseQuickQuantityAndUnit(nextText, selectedUnit);
    if (parsed.hasExplicitQuantity) {
      setSelectedQuantity(null);
    }
  };

  const handleSelectUnit = (unitId) => {
    setSelectedUnit(unitId);
    setSelectedQuantity(null);
  };

  const remainingCount = useMemo(
    () => filteredItems.filter((i) => !i.checked).length,
    [filteredItems]
  );

  const checkedCount = useMemo(
    () => filteredItems.filter((i) => i.checked).length,
    [filteredItems]
  );

  const activeProgressItem = useMemo(
    () =>
      pickProgressItem
        ? items.find((i) => i.id === pickProgressItem.id) || pickProgressItem
        : null,
    [pickProgressItem, items]
  );

  /**
   * Enregistre les modifications issues d'EditItemModal (ou BofrostEditItemModal)
   * et répercute proprement les changements ou le Reset dans la Mémoire Pro.
   */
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

    const nextAliases = !activeIsBofrost
      ? mergeAliases(
          targetItem?.aliases || [],
          targetItem?.name && targetItem.name !== cleanName ? [targetItem.name] : [],
          cleanName
        )
      : undefined;

    const resolvedSourceDefaults =
      !activeIsBofrost && payload.resetBarcodePref && payload.resetSourceDefaults
        ? payload.resetSourceDefaults
        : undefined;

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
      ...(!activeIsBofrost ? { aliases: nextAliases } : {}),
      ...(resolvedSourceDefaults ? { sourceDefaults: resolvedSourceDefaults } : {}),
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

    if (catalogEnabled && !activeIsBofrost) {
      if (
        payload.resetBarcodePref &&
        targetItem?.barcode &&
        resetCatalogBarcode &&
        payload.resetSourceDefaults
      ) {
        resetCatalogBarcode(
          targetItem.barcode,
          payload.resetSourceDefaults
        ).catch(() => {});
      } else if (saveCatalogEntry) {
        const resolvedImage = hasImageProp
          ? payload.image ?? null
          : targetItem?.image ?? null;

        saveCatalogEntry({
          name: cleanName,
          aliases: nextAliases,
          barcode: targetItem?.barcode || null,
          brand:
            resolvedSourceDefaults?.brand !== undefined
              ? resolvedSourceDefaults.brand
              : targetItem?.brand || null,
          image: resolvedImage,
          unit: newUnit,
          unitWeight: validUnitWeight,
          unitWeightType: validUnitWeight
            ? payload.unitWeightType || targetItem?.unitWeightType || 'g'
            : null,
          category: updates.category,
          primaryType: resolveCatalogEntryPrimaryType({
            explicitType: targetItem?.primaryType || activePrimaryType,
            source: targetItem?.source || (targetItem?.barcode ? 'scan' : 'manual'),
            storeId: activeStoreId,
          }),
          originStoreId: activeStoreId || null,
          source: targetItem?.source || (targetItem?.barcode ? 'scan' : 'manual'),
          ...(resolvedSourceDefaults !== undefined
            ? { sourceDefaults: resolvedSourceDefaults }
            : targetItem?.sourceDefaults !== undefined
            ? { sourceDefaults: targetItem.sourceDefaults }
            : {}),
        }).catch(() => {});
      }
    }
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

  const handleAddBofrostProduct = async (product) => {
    if (!activeListId || !product) return;

    if (!hasFeature(FEATURES.BOFROST_MODE)) {
      setBofrostAddVisible(false);
      onRequireProFeature?.(t(language, 'proBenefitBofrost'));
      return;
    }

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

  const handleSaveBofrostNextDelivery = async (nextDateIso) => {
    if (!activeListId || !isListAdmin) return;
    if (nextDateIso) {
      await ensureNotificationPermission();
    }
    await updateDoc(doc(db, 'lists', activeListId), {
      nextDeliveryDate: nextDateIso ? nextDateIso : deleteField(),
    });
  };

  const handleOpenAddModal = () => {
    if (tagFilter === '__SELF__') setSelectedTag?.('');
    else if (tagFilter) setSelectedTag?.(tagFilter);

    if (activeIsBofrost) {
      if (!hasFeature(FEATURES.BOFROST_MODE)) {
        onRequireProFeature?.(t(language, 'proBenefitBofrost'));
        return;
      }
      setBofrostAddVisible(true);
    } else {
      setAddPanelOpen(true);
    }
  };

  const addCatalogItem = async (
    entry,
    { explicitQty = null, explicitUnit = null } = {}
  ) => {
    if (!activeListId || !entry?.name) return;

    const trimmedNote = newItemNoteInput.trim();
    const finalUnit = explicitUnit || entry.unit || 'p';
    const unitCfg = getUnitConfig(finalUnit);
    const initialQty = explicitQty ?? unitCfg.min;

    setTextInput('');
    setNewItemNoteInput('');
    setSelectedUnit('p');
    setSelectedQuantity(null);

    const canonicalTag = await ensureTagInActiveList(selectedTag);

    const existing = items.find(
      (i) =>
        !i.checked &&
        (i.unit || 'p') === finalUnit &&
        normalizeTagKey(i.tag) === normalizeTagKey(canonicalTag) &&
        !trimmedNote &&
        ((entry.barcode && i.barcode && String(i.barcode) === String(entry.barcode)) ||
          i.name.toLowerCase() === entry.name.toLowerCase())
    );

    if (existing) {
      const increment = explicitQty ?? unitCfg.step;
      const nextQty = roundQuantity((existing.quantity || unitCfg.min) + increment);
      await updateDoc(doc(db, 'lists', activeListId, 'items', existing.id), {
        quantity: nextQty,
      });
    } else {
      const authorName = user?.email ? user.email.split('@')[0] : t(language, 'me');
      const itemPrimaryType = resolveCatalogEntryPrimaryType({
        explicitType: entry.primaryType || activePrimaryType,
        source: entry.source || 'catalog',
        storeId: activeStoreId,
      });
      const itemPayload = {
        name: entry.name,
        brand: entry.brand || t(language, 'addedBy', { name: authorName }),
        image: entry.image || null,
        barcode: entry.barcode || null,
        source: entry.source || 'catalog',
        sourceDefaults: entry.sourceDefaults ?? null,
        aliases: Array.isArray(entry.aliases) ? entry.aliases : [],
        primaryType: itemPrimaryType,
        originStoreIds: activeStoreId ? [activeStoreId] : [],
        quantity: initialQty,
        unit: finalUnit,
        unitWeight: entry.unitWeight ?? null,
        unitWeightType: entry.unitWeightType || null,
        pickedQuantity: 0,
        category: entry.category || 'Autres',
        tag: canonicalTag,
        note: trimmedNote,
        checked: false,
        createdAtMs: Date.now(),
      };

      await addDoc(collection(db, 'lists', activeListId, 'items'), itemPayload);
    }

    if (catalogEnabled && saveCatalogEntry && !activeIsBofrost) {
      const resolvedPrimaryType = resolveCatalogEntryPrimaryType({
        explicitType: entry.primaryType || activePrimaryType,
        source: entry.source || (entry.barcode ? 'scan' : 'manual'),
        storeId: activeStoreId,
      });
      const isOnlineSearchResult = Boolean(entry._isOnlineResult);

      if (entry.id && !isOnlineSearchResult) {
        saveCatalogEntry({
          id: entry.id,
          name: entry.name,
          barcode: entry.barcode || null,
          primaryType: resolvedPrimaryType,
          originStoreId: activeStoreId || null,
          incrementUse: true,
        }).catch(() => {});
      } else if (entry.barcode || isOnlineSearchResult) {
        saveCatalogEntry({
          barcode: entry.barcode || null,
          name: entry.name,
          aliases: Array.isArray(entry.aliases) ? entry.aliases : [],
          brand: entry.brand || null,
          image: entry.image || null,
          unit: finalUnit,
          unitWeight: entry.unitWeight ?? null,
          unitWeightType: entry.unitWeightType || null,
          category: entry.category || 'Autres',
          primaryType: resolvedPrimaryType,
          originStoreId: activeStoreId || null,
          source: entry.source || (entry.barcode ? 'scan' : 'manual'),
          sourceDefaults: entry.sourceDefaults ?? null,
          incrementUse: true,
        }).catch(() => {});
      }
    }
  };

  const insertOrIncrementManualEntry = async ({
    rawText,
    fallbackUnit,
    explicitQty = null,
    noteText = '',
    canonicalTag = '',
    workingItems = items,
  }) => {
    const parsed = parseQuickQuantityAndUnit(rawText, fallbackUnit);
    const finalName = parsed.name;
    if (!finalName) return null;

    const finalUnit = parsed.hasExplicitUnit ? parsed.unit : fallbackUnit;
    const unitCfg = getUnitConfig(finalUnit);
    const initialQty = explicitQty ?? parsed.quantity ?? unitCfg.min;

    const existing = workingItems.find(
      (i) =>
        !i.checked &&
        i.name.toLowerCase() === finalName.toLowerCase() &&
        (i.unit || 'p') === finalUnit &&
        normalizeTagKey(i.tag) === normalizeTagKey(canonicalTag) &&
        !noteText
    );

    if (existing) {
      const increment = explicitQty ?? parsed.quantity ?? unitCfg.step;
      const nextQty = roundQuantity((existing.quantity || unitCfg.min) + increment);
      await updateDoc(doc(db, 'lists', activeListId, 'items', existing.id), {
        quantity: nextQty,
      });
      existing.quantity = nextQty;
      return existing;
    }

    const autoCategory = await resolveCategoryWithMemoryDoc(
      activeListId,
      finalName,
      categories
    );
    const authorName = user?.email ? user.email.split('@')[0] : t(language, 'me');
    const newItemData = {
      name: finalName,
      brand: t(language, 'addedBy', { name: authorName }),
      image: null,
      primaryType: activePrimaryType || null,
      originStoreIds: activeStoreId ? [activeStoreId] : [],
      quantity: initialQty,
      unit: finalUnit,
      pickedQuantity: 0,
      category: autoCategory,
      tag: canonicalTag,
      note: noteText,
      checked: false,
      createdAtMs: Date.now(),
    };
    const docRef = await addDoc(
      collection(db, 'lists', activeListId, 'items'),
      newItemData
    );

    fetchGenericProductImage(finalName, language).then((foundImage) => {
      if (foundImage) {
        updateDoc(docRef, { image: foundImage }).catch(() => {});
      }
    });

    const createdItem = { id: docRef.id, ...newItemData };
    workingItems.push(createdItem);
    return createdItem;
  };

  const addManualItem = async () => {
    const trimmedRaw = textInput.trim();
    const trimmedNote = newItemNoteInput.trim();
    if (!trimmedRaw || !activeListId) return;

    const unitSnapshot = selectedUnit;
    const qtySnapshot = selectedQuantity;

    setTextInput('');
    setNewItemNoteInput('');
    setSelectedUnit('p');
    setSelectedQuantity(null);

    const canonicalTag = await ensureTagInActiveList(selectedTag);
    const workingItems = items.map((i) => ({ ...i }));

    await insertOrIncrementManualEntry({
      rawText: trimmedRaw,
      fallbackUnit: unitSnapshot,
      explicitQty: qtySnapshot,
      noteText: trimmedNote,
      canonicalTag,
      workingItems,
    });
  };

  const addMultipleManualItems = async (rawEntries = []) => {
    if (!activeListId || !Array.isArray(rawEntries) || rawEntries.length === 0) {
      return;
    }

    const trimmedNote = newItemNoteInput.trim();

    setTextInput('');
    setNewItemNoteInput('');
    setSelectedUnit('p');
    setSelectedQuantity(null);

    const canonicalTag = await ensureTagInActiveList(selectedTag);
    const workingItems = items.map((i) => ({ ...i }));

    for (const rawEntry of rawEntries) {
      const clean = String(rawEntry || '').trim();
      if (!clean) continue;
      await insertOrIncrementManualEntry({
        rawText: clean,
        fallbackUnit: 'p',
        explicitQty: null,
        noteText: trimmedNote,
        canonicalTag,
        workingItems,
      });
    }
  };

  const handleToggleItemChecked = (item) => {
    if (!activeListId || !item) return;
    return toggleItemCheckedDoc(activeListId, item);
  };

  const handleChangeItemQuantity = (item, dir) => {
    if (!activeListId || !item) return;
    return changeItemQuantityDoc(activeListId, item, dir);
  };

  const handleDeleteItem = (itemOrId) => {
    const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
    if (!activeListId || !id) return;
    return deleteItemDoc(activeListId, id);
  };

  const handleConfirmPickedProgress = async (
    item,
    newPicked,
    newTotalQty,
    newUnit
  ) => {
    if (!activeListId || !item) return;
    await updateItemPickedProgressDoc(
      activeListId,
      item,
      newPicked,
      newTotalQty,
      newUnit
    );
    setPickProgressItem(null);
  };

  return {
    textInput,
    setTextInput,
    handleChangeTextInput,
    selectedUnit,
    setSelectedUnit,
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
  };
}