import React, { useState, useEffect } from 'react';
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
import * as ImageManipulator from 'expo-image-manipulator';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getCategoryLabel } from '../constants/categories';
import { getContrastTextColor } from '../constants/colors';
import {
  detectCategory,
  getGenericImageUrl,
  lookupBarcode,
} from '../services/productService';
import { t } from '../i18n/translations';

const normalizeKey = (val) => String(val || '').trim().toLowerCase();

export default function EditItemModal({
  item,
  categories,
  allRecipients,
  recipientColors = {},
  language = 'en',
  debugMode = false,
  onClose,
  onSave,
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Autres');
  const [orderedCategories, setOrderedCategories] = useState([]);
  const [recipient, setRecipient] = useState('');
  const [note, setNote] = useState('');
  const [imageUri, setImageUri] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [wasReset, setWasReset] = useState(false);

  useEffect(() => {
    if (item) {
      const initialCategory = item.category || 'Autres';
      setName(item.name || '');
      setCategory(initialCategory);
      setRecipient(item.recipient || '');
      setNote(item.note || '');
      setImageUri(item.image || null);
      setResetting(false);
      setWasReset(false);

      const baseCats = Array.isArray(categories) ? categories : [];
      const activeCat = baseCats.find((c) => c.id === initialCategory);
      const otherCats = baseCats.filter((c) => c.id !== initialCategory);
      setOrderedCategories(activeCat ? [activeCat, ...otherCats] : baseCats);
    }
  }, [item, categories]);

  if (!item) return null;

  const hasBarcode = Boolean(item.barcode);
  const selfColor = recipientColors?.['self'] || '#0F172A';

  const resizeToThumbnailBase64 = async (uri) => {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 240, height: 240 } }],
      {
        compress: 0.5,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );
    return manipulated.base64
      ? `data:image/jpeg;base64,${manipulated.base64}`
      : manipulated.uri;
  };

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
      const thumbDataUrl = await resizeToThumbnailBase64(result.assets[0].uri);
      setImageUri(thumbDataUrl);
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
      const thumbDataUrl = await resizeToThumbnailBase64(result.assets[0].uri);
      setImageUri(thumbDataUrl);
    }
  };

  const handleResetBarcode = async () => {
    if (!hasBarcode || resetting) return;
    setResetting(true);
    try {
      const found = await lookupBarcode(item.barcode, language);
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

      setName(found.name);
      setCategory(detectedCat);
      setImageUri(restoredImg);
      setWasReset(true);
    } catch (err) {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'resetNetworkErrorMsg')
      );
    } finally {
      setResetting(false);
    }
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
      recipient: recipient.trim(),
      note: note.trim(),
      image: imageUri,
      resetBarcodePref: wasReset,
    });
  };

  const previewImage = imageUri || getGenericImageUrl(name);

  const estimatedKb =
    imageUri && imageUri.startsWith('data:image')
      ? (imageUri.length / 1024).toFixed(1)
      : null;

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
              {debugMode && (
                <Text style={styles.debugIdText}>ID: {item.id}</Text>
              )}
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Photo section */}
            <View style={styles.imageSection}>
              <View style={{ alignItems: 'center' }}>
                {previewImage ? (
                  <Image source={{ uri: previewImage }} style={styles.previewImg} />
                ) : (
                  <View style={styles.placeholderImg}>
                    <Ionicons name="image-outline" size={32} color="#94A3B8" />
                  </View>
                )}

                {debugMode && estimatedKb && (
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
                    onPress={() => setImageUri(null)}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    <Text style={styles.resetImgText}>{t(language, 'removePhotoBtn')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Item name */}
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

            {/* Aisle / Category */}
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

            {/* Recipient */}
            <Text style={styles.label}>{t(language, 'recipientLabel')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
            >
              <TouchableOpacity
                style={[
                  styles.chip,
                  recipient === ''
                    ? { backgroundColor: selfColor, borderColor: selfColor }
                    : { borderWidth: 1.5, borderColor: selfColor },
                ]}
                onPress={() => setRecipient('')}
              >
                <Text
                  style={[
                    styles.chipText,
                    recipient === '' && {
                      color: getContrastTextColor(selfColor),
                      fontWeight: 'bold',
                    },
                  ]}
                >
                  {t(language, 'me')}
                </Text>
              </TouchableOpacity>

              {allRecipients.map((person) => {
                const pColor = recipientColors?.[person] || '#4338CA';
                const isSelected = normalizeKey(recipient) === normalizeKey(person);
                return (
                  <TouchableOpacity
                    key={normalizeKey(person)}
                    style={[
                      styles.chip,
                      isSelected
                        ? { backgroundColor: pColor, borderColor: pColor }
                        : { borderWidth: 1.5, borderColor: pColor },
                    ]}
                    onPress={() => setRecipient(person)}
                  >
                    <Text
                      style={[
                        styles.chipText,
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
            </ScrollView>

            {/* Note / detail */}
            <Text style={styles.label}>{t(language, 'noteLabel')}</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder={t(language, 'editNotePlaceholder')}
              placeholderTextColor="#94A3B8"
            />
          </ScrollView>

          <View style={styles.footer}>
            {hasBarcode && (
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
  debugIdText: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
    fontFamily: 'monospace',
  },
  closeBtn: { padding: 4, backgroundColor: '#F1F5F9', borderRadius: 16 },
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