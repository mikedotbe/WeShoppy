import { useState, useRef } from 'react';
import { Alert } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { normalizeCategoryId } from '../constants/categories';
import { detectCategory, lookupBarcode } from '../services/productService';
import { extractOpenFoodFactsNetWeight } from '../services/unitConversionService';
import { resolveCategoryWithMemoryDoc } from '../services/listService';
import {
  canonicalCatalogKey,
  mergeAliases,
} from '../services/catalogService';
import { isBase64DataImage } from '../utils/imageUtils';
import { t } from '../i18n/translations';
import {
  BOOK_STORE_IDS,
  isIsbnBarcode,
  lookupBookByIsbn,
} from '../services/bookService';

/**
 * Hook centralisant le scanner caméra :
 * - 'product'     : résout le produit via la cascade et le pré-charge dans AddItemPanelV2
 *                   (avec filet de sécurité ISBN -> BookDetectedModal si introuvable en supermarché)
 * - 'loyaltyCard' : scanne une carte de fidélité
 * - 'linkBarcode' : associe un code-barres à un article manuel existant (Pro)
 */
export default function useBarcodeScanner({
  activeListId,
  activeStoreId = null,
  activePrimaryType = null,
  categories = [],
  language = 'fr',
  debugActive = false,
  catalogEnabled = false,
  findCatalogByBarcode = null,
  linkBarcodeToCatalog = null,
  onLoyaltyCardScanned,
  onProductScanned,
  onProductScannedToPanel,
  onBookDetectedFallback,
  onLinkBarcodeCancelled,
}) {
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannerMode, setScannerMode] = useState('product');
  const [scanned, setScanned] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [linkingItemName, setLinkingItemName] = useState('');
  const [permission, requestPermission] = useCameraPermissions();

  // Ref synchrone pour éviter tout problème de closure si l'utilisateur scanne vite
  const linkTargetRef = useRef(null);

  const handleOpenScanner = async (mode = 'product', options = {}) => {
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

    if (mode === 'linkBarcode' && options?.itemDraft) {
      linkTargetRef.current = options.itemDraft;
      setLinkingItemName(String(options.itemDraft.name || '').trim());
    } else {
      linkTargetRef.current = null;
      setLinkingItemName('');
    }

    setScannerMode(mode);
    setScanned(false);
    setScannerVisible(true);
  };

  const closeScanner = () => {
    const cancelledDraft =
      scannerMode === 'linkBarcode' ? linkTargetRef.current : null;
    linkTargetRef.current = null;
    setLinkingItemName('');
    setScannerVisible(false);
    setScanned(false);
    setLoadingProduct(false);
    return cancelledDraft;
  };

  const applyLinkedBarcodeToListItem = async (targetDraft, updates) => {
    if (!activeListId || !targetDraft?.id) return;
    await updateDoc(doc(db, 'lists', activeListId, 'items', targetDraft.id), updates);

    onProductScanned?.({
      id: targetDraft.id,
      name: updates.name || targetDraft.name,
      quantity: targetDraft.quantity || 1,
      unit: updates.unit || targetDraft.unit || 'p',
    });
  };

  const handleLinkBarcodeScan = async (barcodeData) => {
    const targetDraft = linkTargetRef.current;
    if (!targetDraft?.id || !activeListId) {
      closeScanner();
      return;
    }

    const typedName = String(targetDraft.name || '').trim();
    const userCustomPhoto = isBase64DataImage(targetDraft.image)
      ? targetDraft.image
      : null;

    setLoadingProduct(true);

    try {
      // ÉTAPE 1 : Mémoire Pro locale
      const existingCatalog =
        catalogEnabled && findCatalogByBarcode
          ? findCatalogByBarcode(barcodeData)
          : null;

      if (existingCatalog) {
        linkTargetRef.current = null;
        setLinkingItemName('');
        setScannerVisible(false);

        const sameCanonicalName =
          canonicalCatalogKey(typedName) === canonicalCatalogKey(existingCatalog.name);

        const commitExistingLink = async (useCatalogName) => {
          const linkRes = linkBarcodeToCatalog
            ? await linkBarcodeToCatalog({
                barcode: barcodeData,
                typedAlias: typedName,
                primaryType: activePrimaryType,
                originStoreId: activeStoreId,
              })
            : null;
          const mergedEntry = linkRes?.entry || existingCatalog;
          const finalName = useCatalogName ? mergedEntry.name : typedName;
          const finalImage = useCatalogName
            ? mergedEntry.image || userCustomPhoto || targetDraft.image || null
            : userCustomPhoto || mergedEntry.image || targetDraft.image || null;

          await applyLinkedBarcodeToListItem(targetDraft, {
            barcode: barcodeData,
            name: finalName,
            brand: mergedEntry.brand || targetDraft.brand || null,
            image: finalImage,
            category: useCatalogName
              ? mergedEntry.category || targetDraft.category || 'Autres'
              : targetDraft.category || mergedEntry.category || 'Autres',
            unit: targetDraft.unit || mergedEntry.unit || 'p',
            unitWeight: mergedEntry.unitWeight ?? targetDraft.unitWeight ?? null,
            unitWeightType:
              mergedEntry.unitWeightType || targetDraft.unitWeightType || null,
            source: mergedEntry.source || 'catalog',
            sourceDefaults: mergedEntry.sourceDefaults ?? null,
            aliases: mergeAliases(
              mergedEntry.aliases || [],
              [typedName],
              finalName
            ),
          });
        };

        if (sameCanonicalName) {
          await commitExistingLink(true);
          return;
        }

        Alert.alert(
          t(language, 'linkBarcodeExistingTitle'),
          t(language, 'linkBarcodeExistingMsg', {
            catalogName: existingCatalog.name,
            typedName,
          }),
          [
            {
              text: t(language, 'cancel'),
              style: 'cancel',
              onPress: () => onLinkBarcodeCancelled?.(targetDraft),
            },
            {
              text: t(language, 'linkBarcodeKeepNameBtn', { name: typedName }),
              onPress: () => commitExistingLink(false),
            },
            {
              text: t(language, 'linkBarcodeUseCatalogNameBtn', {
                name: existingCatalog.name,
              }),
              onPress: () => commitExistingLink(true),
            },
          ]
        );
        return;
      }

      // ÉTAPES 2 à 4 : Supermarchés / Enseignes -> Open*Facts (sans toucher à bookService)
      const found = await lookupBarcode(barcodeData, language, {
        storeId: activeStoreId,
        primaryType: activePrimaryType,
        skipBookFallback: true,
      });

      linkTargetRef.current = null;
      setLinkingItemName('');
      setScannerVisible(false);

      if (found && found.name) {
        const officialCategory = detectCategory(
          found.name,
          categories,
          found.categoriesTags || []
        );
        const netWeight = found.rawProduct
          ? extractOpenFoodFactsNetWeight(found.rawProduct)
          : null;

        const sourceDefaults = {
          name: found.name,
          brand: found.brand || null,
          image: found.image || null,
          category: officialCategory || 'Autres',
          source: found.source || 'scan',
        };

        const officialData = {
          ...sourceDefaults,
          unitWeight: netWeight?.amount || null,
          unitWeightType: netWeight?.unit || null,
        };

        const commitNewLink = async (replaceWithOfficial) => {
          const finalName = replaceWithOfficial ? found.name : typedName;
          const finalCategory = replaceWithOfficial
            ? officialCategory
            : targetDraft.category || officialCategory;
          const finalImage = replaceWithOfficial
            ? found.image || userCustomPhoto || null
            : userCustomPhoto || found.image || targetDraft.image || null;

          const linkRes = linkBarcodeToCatalog
            ? await linkBarcodeToCatalog({
                barcode: barcodeData,
                typedAlias: typedName,
                chosenName: finalName,
                officialData,
                category: finalCategory,
                unit: targetDraft.unit || 'p',
                image: finalImage,
                primaryType: activePrimaryType,
                originStoreId: activeStoreId,
              })
            : null;

          const savedAliases =
            linkRes?.entry?.aliases ||
            mergeAliases([], [typedName, found.name], finalName);

          await applyLinkedBarcodeToListItem(targetDraft, {
            barcode: barcodeData,
            name: finalName,
            brand: found.brand || targetDraft.brand || null,
            image: finalImage,
            category: finalCategory,
            unit: targetDraft.unit || 'p',
            unitWeight: officialData.unitWeight ?? targetDraft.unitWeight ?? null,
            unitWeightType:
              officialData.unitWeightType || targetDraft.unitWeightType || null,
            source: found.source || 'scan',
            sourceDefaults,
            aliases: savedAliases,
          });
        };

        Alert.alert(
          t(language, 'linkBarcodeFoundTitle'),
          t(language, 'linkBarcodeFoundMsg', {
            officialName: found.name,
            typedName,
          }),
          [
            {
              text: t(language, 'cancel'),
              style: 'cancel',
              onPress: () => onLinkBarcodeCancelled?.(targetDraft),
            },
            {
              text: t(language, 'linkBarcodeKeepNameBtn', { name: typedName }),
              onPress: () => commitNewLink(false),
            },
            {
              text: t(language, 'linkBarcodeReplaceNameBtn', {
                name: found.name,
              }),
              onPress: () => commitNewLink(true),
            },
          ]
        );
      } else {
        Alert.alert(
          t(language, 'linkBarcodeUnknownTitle'),
          t(language, 'linkBarcodeUnknownMsg', {
            barcode: barcodeData,
            typedName,
          }),
          [
            {
              text: t(language, 'cancel'),
              style: 'cancel',
              onPress: () => onLinkBarcodeCancelled?.(targetDraft),
            },
            {
              text: t(language, 'linkBarcodeAssociateAnywayBtn'),
              onPress: async () => {
                if (linkBarcodeToCatalog) {
                  await linkBarcodeToCatalog({
                    barcode: barcodeData,
                    typedAlias: typedName,
                    chosenName: typedName,
                    officialData: null,
                    category: targetDraft.category || 'Autres',
                    unit: targetDraft.unit || 'p',
                    image: targetDraft.image || null,
                    primaryType: activePrimaryType,
                    originStoreId: activeStoreId,
                  });
                }
                await applyLinkedBarcodeToListItem(targetDraft, {
                  barcode: barcodeData,
                  name: typedName,
                  image: targetDraft.image || null,
                  category: targetDraft.category || 'Autres',
                  source: 'manual_barcode',
                  sourceDefaults: null,
                  aliases: Array.isArray(targetDraft.aliases)
                    ? targetDraft.aliases
                    : [],
                });
              },
            },
          ]
        );
      }
    } catch {
      linkTargetRef.current = null;
      setLinkingItemName('');
      setScannerVisible(false);
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg')
      );
      onLinkBarcodeCancelled?.(targetDraft);
    } finally {
      setLoadingProduct(false);
    }
  };

  const handleBarCodeScanned = async ({ data, type }) => {
    const cleanCode = String(data || '').trim();
    if (!cleanCode || scanned || (!activeListId && scannerMode !== 'loyaltyCard')) {
      return;
    }
    setScanned(true);

    // Mode 1 : carte de fidélité
    if (scannerMode === 'loyaltyCard') {
      setScannerVisible(false);
      onLoyaltyCardScanned?.({ number: cleanCode, format: type });
      return;
    }

    // Mode 2 : association d'un code-barres à un article manuel existant
    if (scannerMode === 'linkBarcode') {
      await handleLinkBarcodeScan(cleanCode);
      return;
    }

    // Mode 3 : résolution du produit et pré-chargement dans AddItemPanelV2
    setLoadingProduct(true);

    try {
      const isBookStore =
        activePrimaryType === 'library' ||
        BOOK_STORE_IDS.includes(
          String(activeStoreId || '').trim().toLowerCase()
        );

      // ÉTAPE 1 DE LA CASCADE : Mémoire Pro locale (instantanée, 0 appel réseau)
      const catalogHit =
        catalogEnabled && findCatalogByBarcode
          ? findCatalogByBarcode(cleanCode)
          : null;

      let listBarcodePref = null;
      let found = null;

      // ÉTAPES 2 à 4 : uniquement si absent de la Mémoire Pro
      if (!catalogHit) {
        try {
          const barcodePrefSnap = await getDoc(
            doc(db, 'lists', activeListId, 'preferences', `barcode_${cleanCode}`)
          );
          if (barcodePrefSnap.exists()) {
            listBarcodePref = barcodePrefSnap.data();
          }
        } catch {
          // Préférence de liste absente ou inaccessible
        }

        if (isBookStore && isIsbnBarcode(cleanCode)) {
          // Sur une liste de type livre : résolution directe via bookService
          found = await lookupBookByIsbn(cleanCode);
        } else {
          // Sur les listes classiques / spécialisées : cascade habituelle sans bookService
          found = await lookupBarcode(cleanCode, language, {
            storeId: activeStoreId,
            primaryType: activePrimaryType,
            skipBookFallback: true,
          });
        }
      }

      if (catalogHit || listBarcodePref || (found && found.name)) {
        const productName =
          catalogHit?.name || listBarcodePref?.name || found.name;

        const isBookSource =
          found?.source === 'club' ||
          found?.source === 'ol' ||
          found?.source === 'bnf';

        const bookGenre = found?.genre || 'Livre';

        const officialCategory = found?.name
          ? isBookSource
            ? bookGenre
            : detectCategory(found.name, categories, found.categoriesTags || [])
          : null;

        const isCatInActiveDomain = (rawCat) => {
          if (!rawCat) return false;
          const norm = normalizeCategoryId(rawCat);
          if (!Array.isArray(categories) || categories.length === 0) return true;
          return categories.some((c) => c.id === norm);
        };

        const validCatalogCat =
          isBookSource || isCatInActiveDomain(catalogHit?.category)
            ? catalogHit?.category
            : null;
        const validPrefCat =
          isBookSource || isCatInActiveDomain(listBarcodePref?.category)
            ? listBarcodePref?.category
            : null;

        const autoCategory =
          validCatalogCat ||
          validPrefCat ||
          (isBookSource
            ? bookGenre
            : await resolveCategoryWithMemoryDoc(
                activeListId,
                productName,
                categories,
                found?.categoriesTags || []
              ));

        const resolvedUnit = catalogHit?.unit || 'p';
        const resolvedBrand =
          catalogHit?.brand || found?.brand || t(language, 'unknownBrand');
        const resolvedImage = catalogHit
          ? catalogHit.image || null
          : found?.image || null;

        const netWeight = found?.rawProduct
          ? extractOpenFoodFactsNetWeight(found.rawProduct)
          : null;
        const resolvedUnitWeight =
          catalogHit?.unitWeight ?? netWeight?.amount ?? null;
        const resolvedUnitWeightType =
          catalogHit?.unitWeightType || netWeight?.unit || null;

        const resolvedSource = catalogHit
          ? 'catalog'
          : listBarcodePref
          ? 'preference'
          : found?.source || 'unknown';

        const resolvedSourceDefaults = catalogHit
          ? catalogHit.sourceDefaults ?? null
          : found?.name
          ? {
              name: found.name,
              brand: found.brand || null,
              image: found.image || null,
              category: officialCategory || autoCategory || 'Autres',
              source: found.source || 'scan',
            }
          : null;

        const resolvedAliases = catalogHit
          ? Array.isArray(catalogHit.aliases)
            ? catalogHit.aliases
            : []
          : found?.name &&
            canonicalCatalogKey(found.name) !== canonicalCatalogKey(productName)
          ? [found.name]
          : [];

        // Fiche normalisée pré-chargée dans AddItemPanelV2 (ajout différé après validation)
        const resolvedEntry = {
          id: catalogHit?.id || null,
          barcode: cleanCode,
          name: productName,
          productName: found?.productName || null,
          brand: resolvedBrand,
          image: resolvedImage,
          unit: resolvedUnit,
          unitWeight: resolvedUnitWeight,
          unitWeightType: resolvedUnitWeightType,
          category: autoCategory,
          genre: isBookSource ? bookGenre : null,
          bookFormat: found?.bookFormat || null,
          packaging: found?.packaging || null,
          price: found?.price ?? null,
          priceFormatted: found?.priceFormatted || null,
          publisher: found?.publisher || null,
          pages: found?.pages ?? null,
          publishedDate: found?.publishedDate || null,
          description: found?.description || null,
          productUrl: found?.productUrl || null,
          source: resolvedSource,
          sourceDefaults: resolvedSourceDefaults,
          aliases: resolvedAliases,
          _fromScan: true,
        };

        onProductScannedToPanel?.(resolvedEntry);

        if (debugActive) {
          const sourceLabel = catalogHit
            ? `Mémoire Pro (${catalogHit.source || 'catalog'})`
            : listBarcodePref
            ? `Préférence liste (API : ${found?.source || 'aucune'})`
            : found?.source || 'inconnue';
          const priceLine =
            found?.price !== null && found?.price !== undefined
              ? `\nPrix : ${found.priceFormatted || `${found.price} €`}`
              : '';
          const debugDiag = catalogHit
            ? 'Hit instantané dans la Mémoire Pro (aucun appel API externe).'
            : found?.collectAndGoDebug || found?.debug || 'N/A';

          Alert.alert(
            `Debug Scan — ${sourceLabel}`,
            `Code : ${cleanCode}\nArticle : ${productName}${priceLine}\n\nDiagnostic :\n${debugDiag}`,
            [{ text: t(language, 'ok'), onPress: () => setScannerVisible(false) }]
          );
        } else {
          setScannerVisible(false);
        }
      } else {
        // Filet de sécurité ISBN (978 / 979) : uniquement si introuvable dans le supermarché
        if (!isBookStore && isIsbnBarcode(cleanCode)) {
          const book = await lookupBookByIsbn(cleanCode);
          if (book && book.name) {
            setScannerVisible(false);
            onBookDetectedFallback?.(book);
            return;
          }
        }

        const baseUnknownMsg = t(language, 'unknownProductMsg', {
          barcode: cleanCode,
        });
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
    linkingItemName,
    handleOpenScanner,
    closeScanner,
    handleBarCodeScanned,
  };
}