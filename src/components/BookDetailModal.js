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
  Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor } from '../constants/colors';
import {
  BOOK_GENRE_OPTIONS,
  getBookGenreLabel,
  lookupBookByIsbn,
  normalizeBookGenreId,
} from '../services/bookService';
import {
  compressImageToThumbnailBase64,
  estimateDataUrlKb,
} from '../utils/imageUtils';
import { t } from '../i18n/translations';

const BOOK_FORMATS = ['Poche', 'Livre broché', 'Relié', 'Grand format', 'Album'];

const normalizeKey = (val) => String(val || '').trim().toLowerCase();

function splitTitleAndAuthor(item) {
  const rawName = String(item?.name || '').trim();
  if (item?.productName) {
    return {
      title: String(item.productName).trim(),
      author: item.brand ? String(item.brand).trim() : '',
    };
  }
  if (rawName.includes(' — ')) {
    const [titlePart, ...rest] = rawName.split(' — ');
    return {
      title: titlePart.trim(),
      author: item?.brand
        ? String(item.brand).trim()
        : rest.join(' — ').trim(),
    };
  }
  return {
    title: rawName,
    author: item?.brand ? String(item.brand).trim() : '',
  };
}

function parsePriceInput(str) {
  if (!str || !String(str).trim()) return null;
  const num = Number.parseFloat(
    String(str).replace('€', '').replace(/\s+/g, '').replace(',', '.')
  );
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : null;
}

export default function BookDetailModal({
  item,
  allTags = [],
  tagColors = {},
  language = 'fr',
  debugMode = false,
  onClose,
  onSave,
}) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [genre, setGenre] = useState('livre');
  const [bookFormat, setBookFormat] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [publisher, setPublisher] = useState('');
  const [pages, setPages] = useState(null);
  const [publishedDate, setPublishedDate] = useState(null);
  const [description, setDescription] = useState('');
  const [productUrl, setProductUrl] = useState(null);
  const [tag, setTag] = useState('');
  const [note, setNote] = useState('');
  const [imageUri, setImageUri] = useState(null);
  const [descExpanded, setDescExpanded] = useState(false);
  const [refreshingIsbn, setRefreshingIsbn] = useState(false);

  useEffect(() => {
    if (!item) return;
    const parsed = splitTitleAndAuthor(item);
    setTitle(parsed.title);
    setAuthor(parsed.author);
    setGenre(normalizeBookGenreId(item.genre || item.category));
    setBookFormat(item.bookFormat || item.packaging || '');
    setPriceInput(
      typeof item.price === 'number'
        ? item.price.toFixed(2).replace('.', ',')
        : ''
    );
    setPublisher(item.publisher || '');
    setPages(item.pages ?? null);
    setPublishedDate(item.publishedDate || null);
    setDescription(item.description || '');
    setProductUrl(item.productUrl || null);
    setTag(item.tag || '');
    setNote(item.note || '');
    setImageUri(item.image || null);
    setDescExpanded(false);
    setRefreshingIsbn(false);
  }, [item]);

  if (!item) return null;

  const selfColor = tagColors?.self || '#0F172A';
  const hasBarcode = Boolean(item.barcode);
  const estimatedKb = estimateDataUrlKb(imageUri);

  const sourceLabel =
    item.source === 'club'
      ? 'Librairie Club'
      : item.source === 'ol'
      ? 'Open Library'
      : item.source === 'bnf'
      ? 'BnF'
      : null;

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
      aspect: [2, 3],
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const thumbDataUrl = await compressImageToThumbnailBase64(
        result.assets[0].uri
      );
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
      aspect: [2, 3],
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const thumbDataUrl = await compressImageToThumbnailBase64(
        result.assets[0].uri
      );
      setImageUri(thumbDataUrl);
    }
  };

  const handleRefreshFromIsbn = async () => {
    if (!item.barcode || refreshingIsbn) return;
    setRefreshingIsbn(true);
    try {
      const fresh = await lookupBookByIsbn(item.barcode);
      if (!fresh) {
        Alert.alert('ISBN', t(language, 'bookIsbnNoExtraInfo'));
        return;
      }
      if (fresh.productName) setTitle(fresh.productName);
      if (fresh.brand) setAuthor(fresh.brand);
      if (fresh.genre) setGenre(normalizeBookGenreId(fresh.genre));
      if (fresh.bookFormat || fresh.packaging) {
        setBookFormat(fresh.bookFormat || fresh.packaging);
      }
      if (typeof fresh.price === 'number') {
        setPriceInput(fresh.price.toFixed(2).replace('.', ','));
      }
      if (fresh.publisher) setPublisher(fresh.publisher);
      if (fresh.pages) setPages(fresh.pages);
      if (fresh.publishedDate) setPublishedDate(fresh.publishedDate);
      if (fresh.description) setDescription(fresh.description);
      if (fresh.productUrl) setProductUrl(fresh.productUrl);
      if (fresh.image) setImageUri(fresh.image);
    } catch {
      Alert.alert(
        t(language, 'networkErrorTitle'),
        t(language, 'productReadErrorMsg')
      );
    } finally {
      setRefreshingIsbn(false);
    }
  };

  const handleConfirm = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      Alert.alert(
        t(language, 'nameRequiredTitle'),
        t(language, 'nameRequiredMsg')
      );
      return;
    }

    const cleanAuthor = author.trim();
    const parsedPrice = parsePriceInput(priceInput);
    const cleanFormat = bookFormat.trim() || null;
    const finalGenreId = normalizeBookGenreId(genre);

    onSave?.(item.id, {
      name: cleanAuthor ? `${cleanTitle} — ${cleanAuthor}` : cleanTitle,
      productName: cleanTitle,
      brand: cleanAuthor || null,
      genre: finalGenreId,
      category: finalGenreId,
      bookFormat: cleanFormat,
      packaging: cleanFormat || publisher.trim() || null,
      price: parsedPrice,
      priceFormatted:
        parsedPrice !== null
          ? `${parsedPrice.toFixed(2).replace('.', ',')} €`
          : null,
      publisher: publisher.trim() || null,
      pages: pages ?? null,
      publishedDate: publishedDate || null,
      description: description.trim() || null,
      productUrl: productUrl || null,
      tag: tag.trim(),
      note: note.trim(),
      image: imageUri || null,
    });
  };

  return (
    <Modal visible={Boolean(item)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* En-tête */}
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <View style={styles.titleRow}>
                <View style={styles.bookBadge}>
                  <Ionicons name="book-outline" size={16} color="#4338CA" />
                </View>
                <Text style={styles.headerTitle}>
                  {t(language, 'bookDetailTitle')}
                </Text>
              </View>

              <View style={styles.badgeRow}>
                {hasBarcode && (
                  <View style={styles.isbnPill}>
                    <Ionicons name="barcode-outline" size={12} color="#065F46" />
                    <Text style={styles.isbnPillText}>ISBN {item.barcode}</Text>
                  </View>
                )}
                {sourceLabel && (
                  <View style={styles.sourcePill}>
                    <Text style={styles.sourcePillText}>{sourceLabel}</Text>
                  </View>
                )}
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
            {/* Grande couverture portrait + actions rapides */}
            <View style={styles.heroSection}>
              <View style={styles.coverColumn}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.largeCover} />
                ) : (
                  <View style={styles.largeCoverPlaceholder}>
                    <Ionicons name="book-outline" size={44} color="#94A3B8" />
                  </View>
                )}
                {debugMode && estimatedKb !== null && (
                  <Text style={styles.debugSizeBadge}>{estimatedKb} KB</Text>
                )}
              </View>

              <View style={styles.heroSideCol}>
                {/* Métadonnées rapides */}
                <View style={styles.metaList}>
                  {publisher ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="business-outline" size={13} color="#64748B" />
                      <Text style={styles.metaText} numberOfLines={1}>
                        {publisher}
                      </Text>
                    </View>
                  ) : null}

                  {pages ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="document-text-outline" size={13} color="#64748B" />
                      <Text style={styles.metaText}>
                        {t(language, 'bookPagesCount', { count: pages })}
                      </Text>
                    </View>
                  ) : null}

                  {publishedDate ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="calendar-outline" size={13} color="#64748B" />
                      <Text style={styles.metaText}>{publishedDate}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Boutons photo */}
                <View style={styles.photoBtnRow}>
                  <TouchableOpacity style={styles.photoIconBtn} onPress={takePhoto}>
                    <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.photoIconBtnText} numberOfLines={1}>
                      {t(language, 'cameraBtn')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.galleryIconBtn} onPress={pickFromGallery}>
                    <Ionicons name="images-outline" size={16} color="#0F172A" />
                    <Text style={styles.galleryIconBtnText} numberOfLines={1}>
                      {t(language, 'galleryBtn')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {hasBarcode && (
                  <TouchableOpacity
                    style={styles.refreshBtn}
                    onPress={handleRefreshFromIsbn}
                    disabled={refreshingIsbn}
                  >
                    {refreshingIsbn ? (
                      <ActivityIndicator size="small" color="#4338CA" />
                    ) : (
                      <>
                        <Ionicons name="refresh-outline" size={15} color="#4338CA" />
                        <Text style={styles.refreshBtnText} numberOfLines={1}>
                          {t(language, 'bookRefreshIsbnBtn')}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {productUrl && (
                  <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => Linking.openURL(productUrl).catch(() => {})}
                  >
                    <Ionicons name="open-outline" size={14} color="#0F172A" />
                    <Text style={styles.linkBtnText} numberOfLines={1}>
                      {t(language, 'bookOnlineSheetBtn')}
                    </Text>
                  </TouchableOpacity>
                )}

                {imageUri && (
                  <TouchableOpacity
                    style={styles.removePhotoBtn}
                    onPress={() => setImageUri(null)}
                  >
                    <Ionicons name="trash-outline" size={14} color="#EF4444" />
                    <Text style={styles.removePhotoText}>
                      {t(language, 'removePhotoBtn')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Résumé */}
            {description ? (
              <TouchableOpacity
                style={styles.descriptionBox}
                activeOpacity={0.8}
                onPress={() => setDescExpanded((prev) => !prev)}
              >
                <Text style={styles.descriptionLabel}>
                  {t(language, 'bookSummaryLabel')}
                </Text>
                <Text
                  style={styles.descriptionText}
                  numberOfLines={descExpanded ? undefined : 3}
                >
                  {description}
                </Text>
                <Text style={styles.descriptionToggle}>
                  {descExpanded
                    ? t(language, 'bookSummaryCollapse')
                    : t(language, 'bookSummaryExpand')}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Titre */}
            <Text style={styles.label}>{t(language, 'bookTitleLabel')}</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder={t(language, 'bookTitlePlaceholder')}
              placeholderTextColor="#94A3B8"
            />

            {/* Auteur */}
            <Text style={styles.label}>{t(language, 'bookAuthorLabel')}</Text>
            <TextInput
              style={styles.input}
              value={author}
              onChangeText={setAuthor}
              placeholder={t(language, 'bookAuthorPlaceholder')}
              placeholderTextColor="#94A3B8"
            />

            {/* Genre (devient la catégorie de la liste, traduit FR / EN / NL) */}
            <Text style={styles.label}>{t(language, 'bookGenreLabel')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
            >
              {BOOK_GENRE_OPTIONS.map((g) => {
                const selected = normalizeBookGenreId(genre) === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[styles.chip, selected && styles.chipSelectedIndigo]}
                    onPress={() => setGenre(g.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {getBookGenreLabel(g.id, language)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Format + Prix côte à côte */}
            <View style={styles.twoColsRow}>
              <View style={{ flex: 1.3 }}>
                <Text style={styles.label}>{t(language, 'bookFormatLabel')}</Text>
                <TextInput
                  style={styles.input}
                  value={bookFormat}
                  onChangeText={setBookFormat}
                  placeholder={t(language, 'bookFormatPlaceholder')}
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={{ flex: 0.7 }}>
                <Text style={styles.label}>{t(language, 'bookPriceLabel')}</Text>
                <TextInput
                  style={styles.input}
                  value={priceInput}
                  onChangeText={setPriceInput}
                  placeholder="9,90"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Raccourcis Format */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
            >
              {BOOK_FORMATS.map((fmt) => {
                const selected = normalizeKey(bookFormat) === normalizeKey(fmt);
                return (
                  <TouchableOpacity
                    key={fmt}
                    style={[styles.chip, selected && styles.chipSelectedDark]}
                    onPress={() => setBookFormat(fmt)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {fmt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Tag */}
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

            {/* Note */}
            <Text style={styles.label}>{t(language, 'noteLabel')}</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder={t(language, 'editNotePlaceholder')}
              placeholderTextColor="#94A3B8"
            />
          </ScrollView>

          {/* Pied de modale */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>{t(language, 'cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleConfirm}>
              <Text style={styles.saveText}>{t(language, 'save')}</Text>
            </TouchableOpacity>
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
    padding: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bookBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  isbnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  isbnPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  sourcePill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  sourcePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
  },
  debugIdText: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
    fontFamily: 'monospace',
  },
  closeBtn: {
    padding: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
  },
  heroSection: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  coverColumn: {
    alignItems: 'center',
  },
  largeCover: {
    width: 132,
    height: 192,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    resizeMode: 'cover',
  },
  largeCoverPlaceholder: {
    width: 132,
    height: 192,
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
  heroSideCol: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 8,
  },
  metaList: {
    gap: 5,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 6,
  },
  photoIconBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    gap: 4,
  },
  photoIconBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  galleryIconBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    gap: 4,
  },
  galleryIconBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  linkBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  removePhotoText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  descriptionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  descriptionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338CA',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  descriptionText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#334155',
  },
  descriptionToggle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
    marginTop: 5,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 5,
    marginTop: 2,
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 44,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 10,
  },
  twoColsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  chipsScroll: {
    marginBottom: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 6,
  },
  chipSelectedIndigo: {
    backgroundColor: '#4338CA',
    borderColor: '#4338CA',
  },
  chipSelectedDark: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  chipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  cancelText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 15,
  },
  saveBtn: {
    backgroundColor: '#4338CA',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
});