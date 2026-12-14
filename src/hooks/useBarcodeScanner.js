import { useState } from 'react';
import { Alert } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import {
  collection,
  addDoc,
  doc,
  getDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { getUnitConfig, roundQuantity } from '../constants/units';
import { lookupBarcode } from '../services/productService';
import { extractOpenFoodFactsNetWeight } from '../services/unitConversionService';
import {
  normalizeTagKey,
  resolveCategoryWithMemoryDoc,
} from '../services/listService';
import { t } from '../i18n/translations';

export default function useBarcodeScanner({
  activeListId,
  items = [],
  categories = [],
  selectedTag = '',
  newItemNoteInput = '',
  language = 'fr',
  debugActive = false,
  ensureTagInActiveList,
  onClearNewItemNote,
  onLoyaltyCardScanned,
  onProductScanned,
}) {
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannerMode, setScannerMode] = useState('product');
  const [scanned, setScanned] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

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
    if (scanned || (!activeListId && scannerMode !== 'loyaltyCard')) return;
    setScanned(true);

    if (scannerMode === 'loyaltyCard') {
      setScannerVisible(false);
      onLoyaltyCardScanned?.({ number: String(data), format: type });
      return;
    }

    setLoadingProduct(true);
    const trimmedNote = String(newItemNoteInput || '').trim();

    try {
      let listBarcodePref = null;
      try {
        const barcodePrefSnap = await getDoc(
          doc(db, 'lists', activeListId, 'preferences', `barcode_${data}`)
        );
        if (barcodePrefSnap.exists()) {
          listBarcodePref = barcodePrefSnap.data();
        }
      } catch {
        // Préférence absente ou inaccessible
      }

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
        const canonicalTag = ensureTagInActiveList
          ? await ensureTagInActiveList(selectedTag)
          : String(selectedTag || '').trim();

        const existing = items.find(
          (i) =>
            !i.checked &&
            normalizeTagKey(i.tag) === normalizeTagKey(canonicalTag) &&
            !trimmedNote &&
            (i.barcode === data || i.name.toLowerCase() === productName.toLowerCase())
        );

        let scannedResultInfo = null;

        if (existing) {
          const uCfg = getUnitConfig(existing.unit || 'p');
          const nextQty = roundQuantity((existing.quantity || uCfg.min) + uCfg.step);
          await updateDoc(doc(db, 'lists', activeListId, 'items', existing.id), {
            quantity: nextQty,
          });
          scannedResultInfo = {
            id: existing.id,
            name: existing.name,
            quantity: nextQty,
            unit: existing.unit || 'p',
          };
        } else {
          const netWeight = found?.rawProduct
            ? extractOpenFoodFactsNetWeight(found.rawProduct)
            : null;

          const createdRef = await addDoc(collection(db, 'lists', activeListId, 'items'), {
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
          scannedResultInfo = {
            id: createdRef.id,
            name: productName,
            quantity: 1,
            unit: 'p',
          };
        }
        onClearNewItemNote?.();
        if (scannedResultInfo) {
          onProductScanned?.(scannedResultInfo);
        }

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

  return {
    scannerVisible,
    setScannerVisible,
    scannerMode,
    scanned,
    loadingProduct,
    handleOpenScanner,
    handleBarCodeScanned,
  };
}