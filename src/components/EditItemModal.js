import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Modal,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getCategoryLabel, normalizeCategoryId } from '../constants/categories';
import { getContrastTextColor } from '../constants/colors';
import {
  detectCategory,
  getGenericImageUrl,
  lookupBarcode,
} from '../services/productService';
import {
  getCatalogCustomizationState,
  hasCatalogDeviatedFromSourceDefaults,
} from '../services/catalogService';
import {
  compressImageToThumbnailBase64,
  estimateDataUrlKb,
} from '../utils/imageUtils';
import { t } from '../i18n/translations';

const normalizeKey = (val) => String(val || '').trim().toLowerCase();

const FOOD_DOMAIN_TYPES = new Set([
  'grocery',
  'butcher',
  'picard',
  'restaurant',
]);

export default function EditItemModal({
  item,
  categories,
  activeStoreId = null,
  activePrimaryType = null,
  allTags = [],
  tagColors = {},
  language = 'en',
  debugMode = false,
  canUseCatalog = false,
  onRequestLinkBarcode = null,
  onClose,
  onSave,
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('catOther');
  const [orderedCategories, setOrderedCategories] = useState([]);
  const [tag, setTag] = useState('');
  const [note, setNote] = useState('');
  const [imageUri, setImageUri] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [wasReset, setWasReset] = useState(false);
  const [resetSourceDefaults, setResetSourceDefaults] = useState(null);

  useEffect(() => {
    if (item) {
      const baseCats = Array.isArray(categories) ? categories : [];
      const rawInitialCategory = normalizeCategoryId(item.category);
      const activeCat = baseCats.find((c) => c.id === rawInitialCategory);
      const resolvedInitialCategory = activeCat ? activeCat.id : 'catOther';

      setName(item.name || '');
      setCategory(resolvedInitialCategory);
      setTag(item.tag || '');
      setNote(item.note || '');
      setImageUri(item.image || null);
      setResetting(false);
      setWasReset(false);
      setResetSourceDefaults(null);

      // Place le rayon actif en première position dans la barre horizontale
      const firstCat = baseCats.find((c) => c.id === resolvedInitialCategory);
      const otherCats = baseCats.filter((c) => c.id !== resolvedInitialCategory);
      setOrderedCategories(firstCat ? [firstCat, ...otherCats] : baseCats);
    }
  }, [item, categories]);

  const hasBarcode = Boolean(item?.barcode);

  const customizationState = useMemo(() => {
    if (!item || !hasBarcode) return null;
    return getCatalogCustomizationState({
      ...item,
      name,
      image: imageUri,
      category,
    });
  }, [item, hasBarcode, name, imageUri, category]);

  /**
   * Détermine si le bouton Reset doit être affiché :
   * - Article sans code-barres : jamais affiché.
   * - Déjà réinitialisé sur la session d'édition courante : masqué.
   * - `sourceDefaults === null` : code-barres inconnu des sources externes -> pas de reset source.
   * - `sourceDefaults === undefined` : ancien article scanné avant `sourceDefaults` -> repli API possible.
   * - `sourceDefaults` présent : affiché dès qu'il y a un écart avec les valeurs de référence.
   */
  const canReset = useMemo(() => {
    if (!item || !hasBarcode || wasReset) return false;
    if (item.sourceDefaults === null) return false;
    if (item.sourceDefaults === undefined) return true;

    const deviatedFromDefaults = hasCatalogDeviatedFromSourceDefaults({
      barcode: item.barcode,
      brand: item.brand,
      name,
      image: imageUri,
      category,
      sourceDefaults: item.sourceDefaults,
    });

    return Boolean(deviatedFromDefaults || customizationState?.canResetToSource);
  }, [item, hasBarcode, wasReset, name, imageUri, category, customizationState]);

  if (!item) return null;

  const selfColor = tagColors?.['self'] || '#0F172A';
  const itemAliases = Array.isArray(item.aliases) ? item.aliases.filter(Boolean) : [];

  const pickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        t(language, 'cameraPermissionTitle'),
        t(language, 'photoPermissionMsg')
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const thumbDataUrl = await compressImageToThumbnailBase64(
        result.assets[0].uri
      );
      setImageUri(thumbDataUrl);
      if (wasReset) setWasReset(false);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        t(language, 'cameraPermissionTitle'),
        t(language, 'cameraPhotoPermissionMsg')
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const thumbDataUrl = await compressImageToThumbnailBase64(
        result.assets[0].uri
      );
      setImageUri(thumbDataUrl);
      if (wasReset) setWasReset(false);
    }
  };

  /**
   * Restaure les informations de base issues de Collect & Go ou Open*Facts.
   * Utilise d'abord `item.sourceDefaults` (instantané, hors-ligne) et n'interroge
   * le réseau que pour les anciens articles scannés avant la mise en place de `sourceDefaults`.
   */
  const handleResetBarcode = async () => {
    if (!hasBarcode || resetting) return;

    if (item.sourceDefaults?.name) {
      const baseline = item.sourceDefaults;
      setName(baseline.name);
      setCategory(normalizeCategoryId(baseline.category));
      setImageUri(
        baseline.image || getGenericImageUrl(baseline.name) || null
      );
      setResetSourceDefaults(baseline);
      setWasReset(true);
      return;
    }

    setResetting(true);
    try {
      const found = await lookupBarcode(item.barcode, language, {
        storeId: activeStoreId,
        primaryType: activePrimaryType,
      });
      if (!found || !found.name) {
        Alert.alert(
          t(language, 'resetFailedTitle'),
          t(language, 'resetFailedMsg', { barcode: item.barcode })
        );
        return;
      }

      const detectedCat = detectCategory(
        found.name,
        categories,
        found.categoriesTags || []
      );
      const restoredImg = found.image || getGenericImageUrl(found.name) || null;
      const freshDefaults = {
        name: found.name,
        brand: found.brand || null,
        image: found.image || null,
        category: detectedCat,
        source: found.source || 'scan',
      };

      setName(found.name);
      setCategory(detectedCat);
      setImageUri(restoredImg);
      setResetSourceDefaults(freshDefaults);
      setWasReset(true);
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'resetNetworkErrorMsg')
      );
    } finally {
      setResetting(false);
    }
  };

  /**
   * Lance le scanner pour associer un code-barres à cet article manuel en conservant
   * les modifications non encore enregistrées (nom saisi, photo prise, rayon choisi).
   */
  const handlePressLinkBarcode = () => {
    if (!onRequestLinkBarcode) return;
    onRequestLinkBarcode({
      ...item,
      name: name.trim() || item.name || '',
      category,
      tag: tag.trim(),
      note: note.trim(),
      image: imageUri,
    });
  };

  const handleConfirm = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      Alert.alert(
        t(language, 'nameRequiredTitle'),
        t(language, 'nameRequiredMsg')
      );
      return;
    }
    onSave(item.id, {
      name: cleanName,
      category,
      tag: tag.trim(),
      note: note.trim(),
      image: imageUri,
      resetBarcodePref: wasReset,
      resetSourceDefaults: wasReset ? resetSourceDefaults : null,
    });
  };

  const previewImage = imageUri || getGenericImageUrl(name);
  const estimatedKb = estimateDataUrlKb(imageUri);

  return (
    <Modal visible={!!item} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.title}>{t(language, 'editItemTitle')}</Text>
              <View style={styles.sourceBadgeRow}>
                <View
                  style={[
                    styles.sourceBadge,
                    hasBarcode ? styles.sourceBadgeBarcode : styles.sourceBadgeManual,
                  ]}
                >
                  <Ionicons
                    name={hasBarcode ? 'barcode-outline' : 'create-outline'}
                    size={13}
                    color={hasBarcode ? '#065F46' : '#475569'}
                  />
                  <Text
                    style={[
                      styles.sourceBadgeText,
                      hasBarcode
                        ? styles.sourceBadgeTextBarcode
                        : styles.sourceBadgeTextManual,
                    ]}
                  >
                    {hasBarcode
                      ? t(language, 'barcodeBadge', { barcode: item.barcode })
                      : t(language, 'manualEntryBadge')}
                  </Text>
                </View>
              </View>

              {itemAliases.length > 0 && (
                <Text style={styles.aliasesHint} numberOfLines={2}>
                  {t(language, 'aliasesLabel')} {itemAliases.join(', ')}
                </Text>
              )}

              {debugMode && (
                <Text style={styles.debugIdText}>ID: {item.id}</Text>
              )}
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {!hasBarcode && onRequestLinkBarcode && (
              <TouchableOpacity
                style={styles.linkBarcodeBtn}
                activeOpacity={0.8}
                onPress={handlePressLinkBarcode}
              >
                <Ionicons name="barcode-outline" size={18} color="#065F46" />
                <Text style={styles.linkBarcodeBtnText}>
                  {t(language, 'linkBarcodeBtn')}
                </Text>
                {!canUseCatalog && (
                  <View style={styles.proPill}>
                    <Text style={styles.proPillText}>PRO</Text>
                  </View>
                )}
                <Ionicons name="chevron-forward" size={16} color="#059669" />
              </TouchableOpacity>
            )}

            <View style={styles.imageSection}>
              <View style={{ alignItems: 'center' }}>
                {previewImage ? (
                  <Image source={{ uri: previewImage }} style={styles.previewImg} />
                ) : (
                  <View style={styles.placeholderImg}>
                    <Ionicons name="image-outline" size={32} color="#94A3B8" />
                  </View>
                )}

                {debugMode && estimatedKb !== null && (
                  <Text style={styles.debugSizeBadge}>{estimatedKb} KB</Text>
                )}
              </View>

              <View style={styles.imageButtons}>
                <TouchableOpacity style={styles.photoBtn} onPress={takePhoto}>
                  <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.photoBtnText}>{t(language, 'cameraBtn')}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.galleryBtn} onPress={pickFromGallery}>
                  <Ionicons name="images-outline" size={18} color="#0F172A" />
                  <Text style={styles.galleryBtnText}>{t(language, 'galleryBtn')}</Text>
                </TouchableOpacity>

                {imageUri && (
                  <TouchableOpacity
                    style={styles.resetImgBtn}
                    onPress={() => {
                      setImageUri(null);
                      if (wasReset) setWasReset(false);
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    <Text style={styles.resetImgText}>{t(language, 'removePhotoBtn')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <Text style={styles.label}>{t(language, 'itemNameLabel')}</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(txt) => {
                setName(txt);
                if (wasReset) setWasReset(false);
              }}
              placeholder={t(language, 'productNamePlaceholder')}
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.label}>{t(language, 'aisleLabel')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
            >
              {orderedCategories.map((cat) => {
                const selected = category === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.chip,
                      selected && { backgroundColor: cat.color, borderColor: cat.color },
                    ]}
                    onPress={() => {
                      setCategory(cat.id);
                      if (wasReset) setWasReset(false);
                    }}
                  >
                    {cat.iconSet === 'mci' ? (
                      <MaterialCommunityIcons
                        name={cat.icon}
                        size={15}
                        color={selected ? '#FFFFFF' : cat.color}
                      />
                    ) : (
                      <Ionicons
                        name={cat.icon}
                        size={14}
                        color={selected ? '#FFFFFF' : cat.color}
                      />
                    )}
                    <Text
                      style={[
                        styles.chipText,
                        selected && { color: '#FFFFFF', fontWeight: 'bold' },
                      ]}
                    >
                      {getCategoryLabel(cat, language)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>{t(language, 'tagLabel')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
            >
              <TouchableOpacity
                style={[
                  styles.chip,
                  tag === ''
                    ? { backgroundColor: selfColor, borderColor: selfColor }
                    : { borderWidth: 1.5, borderColor: selfColor },
                ]}
                onPress={() => setTag('')}
              >
                <Text
                  style={[
                    styles.chipText,
                    tag === '' && {
                      color: getContrastTextColor(selfColor),
                      fontWeight: 'bold',
                    },
                  ]}
                >
                  {t(language, 'me')}
                </Text>
              </TouchableOpacity>

              {allTags.map((tagName) => {
                const tColor = tagColors?.[tagName] || '#4338CA';
                const isSelected = normalizeKey(tag) === normalizeKey(tagName);
                return (
                  <TouchableOpacity
                    key={normalizeKey(tagName)}
                    style={[
                      styles.chip,
                      isSelected
                        ? { backgroundColor: tColor, borderColor: tColor }
                        : { borderWidth: 1.5, borderColor: tColor },
                    ]}
                    onPress={() => setTag(tagName)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && {
                          color: getContrastTextColor(tColor),
                          fontWeight: 'bold',
                        },
                      ]}
                    >
                      {tagName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>{t(language, 'noteLabel')}</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder={t(
                language,
                !activePrimaryType ||
                  FOOD_DOMAIN_TYPES.has(
                    String(activePrimaryType).trim().toLowerCase()
                  )
                  ? 'editNotePlaceholder'
                  : 'editNotePlaceholderGeneric'
              )}
              placeholderTextColor="#94A3B8"
            />
          </ScrollView>

          <View style={styles.footer}>
            {canReset && (
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={handleResetBarcode}
                disabled={resetting}
              >
                {resetting ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <>
                    <Ionicons name="refresh-outline" size={16} color="#DC2626" />
                    <Text style={styles.resetText}>{t(language, 'resetBtn')}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <View style={styles.footerRight}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>{t(language, 'cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleConfirm}>
                <Text style={styles.saveText}>{t(language, 'save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  title: { fontSize: 19, fontWeight: 'bold', color: '#0F172A' },
  sourceBadgeRow: {
    flexDirection: 'row',
    marginTop: 5,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 5,
  },
  sourceBadgeBarcode: {
    backgroundColor: '#D1FAE5',
  },
  sourceBadgeManual: {
    backgroundColor: '#F1F5F9',
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sourceBadgeTextBarcode: {
    color: '#065F46',
  },
  sourceBadgeTextManual: {
    color: '#475569',
  },
  aliasesHint: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 5,
    fontStyle: 'italic',
  },
  debugIdText: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
    fontFamily: 'monospace',
  },
  closeBtn: { padding: 4, backgroundColor: '#F1F5F9', borderRadius: 16 },
  linkBarcodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    gap: 8,
  },
  linkBarcodeBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  proPill: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  proPillText: {
    color: '#FACC15',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  imageSection: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
    gap: 14,
  },
  previewImg: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    resizeMode: 'contain',
  },
  placeholderImg: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  debugSizeBadge: {
    marginTop: 5,
    backgroundColor: '#FEF3C7',
    color: '#D97706',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  imageButtons: { flex: 1, gap: 6 },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  photoBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  galleryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E2E8F0',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  galleryBtnText: { color: '#0F172A', fontWeight: '600', fontSize: 13 },
  resetImgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 4,
  },
  resetImgText: { color: '#EF4444', fontSize: 12, fontWeight: '600' },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  chipsScroll: { marginBottom: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    marginRight: 6,
    gap: 5,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 5,
  },
  resetText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 14,
  },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelText: { color: '#64748B', fontWeight: '600', fontSize: 15 },
  saveBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  saveText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
});