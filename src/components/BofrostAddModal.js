import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getBofrostPreset,
  searchBofrostAutocomplete,
  fetchBofrostProductsByCodes,
} from '../services/bofrostService';
import { formatEuroPrice } from '../utils/bofrostTotals';
import { t } from '../i18n/translations';

const MIN_QUERY_LENGTH = 3;
const DEFAULT_DEBOUNCE_MS = 350;

const MANUAL_CATEGORY_KEYS = [
  'bofrostCatHolidays',
  'bofrostCatStarters',
  'bofrostCatReadyMeals',
  'bofrostCatMeatPoultry',
  'bofrostCatFishSeafood',
  'bofrostCatVegetables',
  'bofrostCatIceCreamDesserts',
  'bofrostCatBakery',
  'bofrostCatOther',
];

function parseManualPrefill(rawQuery) {
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) return { code: '', name: '' };

  if (/^\d{3,6}$/.test(trimmed)) {
    return { code: trimmed, name: '' };
  }

  const leadingCodeMatch = /^(\d{3,6})\s+(.+)$/.exec(trimmed);
  if (leadingCodeMatch) {
    return {
      code: leadingCodeMatch[1],
      name: leadingCodeMatch[2].trim(),
    };
  }

  return { code: '', name: trimmed };
}

function parsePriceInput(rawPrice) {
  const cleaned = String(rawPrice || '')
    .replace(/\s+/g, '')
    .replace(/€/g, '')
    .replace(',', '.')
    .trim();
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

export default function BofrostAddModal({
  visible,
  onClose,
  sitePresetId = 'be-fr',
  language = 'fr',
  locale = null,
  onAddProduct,
  onInspectProduct = null,
}) {
  const resolvedLocale =
    locale ||
    (language === 'nl' ? 'nl-BE' : language === 'en' ? 'en-BE' : 'fr-BE');

  const categorySuggestions = useMemo(
    () => MANUAL_CATEGORY_KEYS.map((key) => t(language, key)),
    [language]
  );

  const defaultHolidayCategory = t(language, 'bofrostCatHolidays');

  const [mode, setMode] = useState('search'); // 'search' | 'manual'
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingCode, setAddingCode] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Champs du formulaire manuel (articles folder)
  const [manualName, setManualName] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [manualGrammage, setManualGrammage] = useState('');
  const [manualCategory, setManualCategory] = useState(defaultHolidayCategory);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [manualSuccessBanner, setManualSuccessBanner] = useState(null);

  const requestIdRef = useRef(0);
  const preset = getBofrostPreset(sitePresetId);

  // Réinitialise à la fermeture
  useEffect(() => {
    if (!visible) {
      requestIdRef.current += 1;
      setMode('search');
      setQueryText('');
      setResults([]);
      setLoading(false);
      setAddingCode(null);
      setErrorMsg(null);
      setManualName('');
      setManualCode('');
      setManualPrice('');
      setManualGrammage('');
      setManualCategory(defaultHolidayCategory);
      setSubmittingManual(false);
      setManualSuccessBanner(null);
    }
  }, [visible, defaultHolidayCategory]);

  // Recherche avec seuil 3 caractères + fallback lookup direct par code Econda
  useEffect(() => {
    if (!visible || mode !== 'search') return;
    const trimmed = queryText.trim();

    if (trimmed.length < MIN_QUERY_LENGTH) {
      requestIdRef.current += 1;
      setResults([]);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    setErrorMsg(null);

    const timer = setTimeout(async () => {
      try {
        const autoItems = await searchBofrostAutocomplete(trimmed, sitePresetId);
        let merged = Array.isArray(autoItems) ? [...autoItems] : [];

        // Si saisie purement numérique et absente de l'autocomplétion, tente un lookup direct Econda
        if (/^\d{3,6}$/.test(trimmed) && merged.length === 0) {
          const candidates =
            trimmed.length === 4 ? [trimmed, `0${trimmed}`] : [trimmed];
          const directMap = await fetchBofrostProductsByCodes(
            candidates,
            sitePresetId
          ).catch(() => ({}));
          const directItems = Object.values(directMap || {}).filter(
            (p) => p && p.name
          );
          if (directItems.length > 0) {
            merged = directItems;
          }
        }

        if (requestIdRef.current !== currentRequestId) return;
        setResults(merged);
      } catch (err) {
        if (requestIdRef.current !== currentRequestId) return;
        setResults([]);
        setErrorMsg(err?.message || t(language, 'bofrostSearchError'));
      } finally {
        if (requestIdRef.current === currentRequestId) {
          setLoading(false);
        }
      }
    }, DEFAULT_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [visible, mode, queryText, sitePresetId, language]);

  const openManualFormFromQuery = (prefillSource = queryText) => {
    const parsed = parseManualPrefill(prefillSource);
    if (parsed.name) setManualName(parsed.name);
    if (parsed.code) setManualCode(parsed.code);
    if (!manualCategory.trim()) {
      setManualCategory(defaultHolidayCategory);
    }
    setManualSuccessBanner(null);
    setMode('manual');
  };

  const handleAdd = async (product) => {
    const code = product?.bofrostCode ? String(product.bofrostCode).trim() : null;
    if (addingCode) return;

    try {
      setAddingCode(code || product.name);
      let enriched = product;

      if (code) {
        const map = await fetchBofrostProductsByCodes(code, sitePresetId).catch(
          () => ({})
        );
        if (map?.[code]) {
          enriched = {
            ...product,
            ...map[code],
            image: map[code].image || product.image || null,
            detailImage:
              map[code].detailImage || map[code].image || product.image || null,
          };
        }
      }

      await onAddProduct?.({
        ...enriched,
        bofrostCode: code,
        unit: 'p',
        quantity: 1,
        sitePresetId,
        source: 'bofrost',
      });
    } finally {
      setAddingCode(null);
    }
  };

  const handleAddManualSubmit = async () => {
    const cleanName = manualName.trim();
    if (!cleanName || submittingManual) return;

    const cleanCode = manualCode.trim() || null;
    const parsedPrice = parsePriceInput(manualPrice);
    const cleanGrammage = manualGrammage.trim() || null;
    const cleanCategory = manualCategory.trim() || defaultHolidayCategory;

    try {
      setSubmittingManual(true);
      await onAddProduct?.({
        bofrostCode: cleanCode,
        name: cleanName,
        unitPrice: parsedPrice,
        formattedPrice:
          parsedPrice !== null
            ? formatEuroPrice(parsedPrice, resolvedLocale)
            : null,
        grammage: cleanGrammage,
        basePriceText: null,
        category: cleanCategory,
        categoryPath: cleanCategory,
        image: null,
        detailImage: null,
        productUrl: null,
        unit: 'p',
        quantity: 1,
        sitePresetId,
        source: 'bofrost',
      });

      setManualName('');
      setManualCode('');
      setManualPrice('');
      setManualGrammage('');
      setManualSuccessBanner(
        t(language, 'bofrostManualAddedBanner', { name: cleanName })
      );
    } finally {
      setSubmittingManual(false);
    }
  };

  const trimmedQuery = queryText.trim();
  const trimmedLength = trimmedQuery.length;
  const remainingChars = MIN_QUERY_LENGTH - trimmedLength;
  const canSubmitManual = manualName.trim().length > 0 && !submittingManual;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.title} numberOfLines={1}>
                {t(language, 'bofrostAddModalTitle')}
              </Text>
              <Text style={styles.presetBadge}>{preset.label}</Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel={t(language, 'close')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <View style={styles.modeSwitchBar}>
            <TouchableOpacity
              style={[
                styles.modeTab,
                mode === 'search' && styles.modeTabActive,
              ]}
              onPress={() => setMode('search')}
            >
              <Ionicons
                name="search-outline"
                size={15}
                color={mode === 'search' ? '#FFFFFF' : '#475569'}
              />
              <Text
                style={[
                  styles.modeTabText,
                  mode === 'search' && styles.modeTabTextActive,
                ]}
              >
                {t(language, 'bofrostOnlineCatalogTab')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeTab,
                mode === 'manual' && styles.modeTabActiveTeal,
              ]}
              onPress={() => openManualFormFromQuery(queryText)}
            >
              <Ionicons
                name="create-outline"
                size={15}
                color={mode === 'manual' ? '#FFFFFF' : '#475569'}
              />
              <Text
                style={[
                  styles.modeTabText,
                  mode === 'manual' && styles.modeTabTextActive,
                ]}
              >
                {t(language, 'bofrostManualEntryTab')}
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'search' ? (
            <>
              <View style={styles.searchBox}>
                <TextInput
                  value={queryText}
                  onChangeText={setQueryText}
                  placeholder={t(language, 'bofrostSearchPlaceholder')}
                  placeholderTextColor="#94A3B8"
                  autoFocus
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  style={styles.input}
                />

                {loading ? (
                  <ActivityIndicator size="small" color="#00417A" />
                ) : queryText.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => setQueryText('')}
                    style={styles.clearBtn}
                  >
                    <Ionicons name="close-circle" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                ) : null}
              </View>

              {trimmedLength < MIN_QUERY_LENGTH ? (
                <View style={styles.helperContainer}>
                  <Text style={styles.helperText}>
                    {trimmedLength === 0
                      ? t(language, 'bofrostSearchMinCharsHint')
                      : t(
                          language,
                          remainingChars === 1
                            ? 'bofrostSearchMoreCharsSingle'
                            : 'bofrostSearchMoreCharsPlural',
                          { count: remainingChars }
                        )}
                  </Text>
                </View>
              ) : errorMsg ? (
                <View style={styles.helperContainer}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                  <TouchableOpacity
                    style={styles.fallbackManualBtn}
                    onPress={() => openManualFormFromQuery(trimmedQuery)}
                  >
                    <Ionicons
                      name="add-circle-outline"
                      size={17}
                      color="#FFFFFF"
                    />
                    <Text style={styles.fallbackManualBtnText}>
                      {t(language, 'bofrostAddManuallyQueryBtn', {
                        query: trimmedQuery,
                      })}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : !loading && results.length === 0 ? (
                <View style={styles.helperContainer}>
                  <Text style={styles.helperText}>
                    {t(language, 'bofrostNoOnlineResult', {
                      query: trimmedQuery,
                    })}
                  </Text>
                  <Text style={styles.helperSubText}>
                    {t(language, 'bofrostFolderFallbackHint')}
                  </Text>
                  <TouchableOpacity
                    style={styles.fallbackManualBtn}
                    onPress={() => openManualFormFromQuery(trimmedQuery)}
                  >
                    <Ionicons
                      name="add-circle-outline"
                      size={17}
                      color="#FFFFFF"
                    />
                    <Text style={styles.fallbackManualBtnText}>
                      {t(language, 'bofrostAddManuallyQueryBtn', {
                        query: trimmedQuery,
                      })}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <ScrollView
                  style={styles.list}
                  contentContainerStyle={styles.listContent}
                  keyboardShouldPersistTaps="handled"
                >
                  {results.map((item, idx) => {
                    const key = `${item.bofrostCode || item.name}-${idx}`;
                    const isThisAdding =
                      addingCode !== null &&
                      addingCode === (item.bofrostCode || item.name);

                    return (
                      <View key={key} style={styles.resultRow}>
                        <TouchableOpacity
                          activeOpacity={0.75}
                          onPress={() =>
                            onInspectProduct
                              ? onInspectProduct(item)
                              : handleAdd(item)
                          }
                          style={styles.resultMain}
                        >
                          {item.image ? (
                            <Image
                              source={{ uri: item.image }}
                              style={styles.thumb}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.thumbPlaceholder}>
                              <Text style={styles.thumbPlaceholderText}>—</Text>
                            </View>
                          )}

                          <View style={styles.meta}>
                            <Text style={styles.name} numberOfLines={2}>
                              {item.name}
                            </Text>

                            <View style={styles.subLine}>
                              {item.bofrostCode ? (
                                <Text style={styles.codeTag}>
                                  #{item.bofrostCode}
                                </Text>
                              ) : null}
                              {item.grammage ? (
                                <Text style={styles.grammage} numberOfLines={1}>
                                  {item.grammage}
                                </Text>
                              ) : null}
                              {item.unitPrice !== null &&
                              item.unitPrice !== undefined ? (
                                <Text style={styles.price}>
                                  {formatEuroPrice(
                                    item.unitPrice,
                                    resolvedLocale
                                  )}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                          disabled={addingCode !== null}
                          onPress={() => handleAdd(item)}
                          style={styles.addBtn}
                        >
                          {isThisAdding ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.addBtnText}>
                              {t(language, 'bofrostAddOnePieceBtn')}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </ScrollView>
              )}
            </>
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.manualFormContent}
              keyboardShouldPersistTaps="handled"
            >
              {manualSuccessBanner && (
                <View style={styles.successBanner}>
                  <Ionicons name="checkmark-circle" size={16} color="#007A57" />
                  <Text style={styles.successBannerText}>
                    {manualSuccessBanner}
                  </Text>
                </View>
              )}

              <Text style={styles.fieldLabel}>
                {t(language, 'bofrostManualNameLabel')}
              </Text>
              <TextInput
                value={manualName}
                onChangeText={(txt) => {
                  setManualName(txt);
                  if (manualSuccessBanner) setManualSuccessBanner(null);
                }}
                placeholder={t(language, 'bofrostManualNamePlaceholder')}
                placeholderTextColor="#94A3B8"
                autoFocus
                style={styles.formInput}
              />

              <View style={styles.twoColRow}>
                <View style={styles.colHalf}>
                  <Text style={styles.fieldLabel}>
                    {t(language, 'bofrostManualCodeLabel')}
                  </Text>
                  <TextInput
                    value={manualCode}
                    onChangeText={setManualCode}
                    placeholder={t(language, 'bofrostManualCodePlaceholder')}
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    style={styles.formInput}
                  />
                </View>

                <View style={styles.colHalf}>
                  <Text style={styles.fieldLabel}>
                    {t(language, 'bofrostManualPriceLabel')}
                  </Text>
                  <TextInput
                    value={manualPrice}
                    onChangeText={setManualPrice}
                    placeholder={t(language, 'bofrostManualPricePlaceholder')}
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>
                {t(language, 'bofrostManualGrammageLabel')}
              </Text>
              <TextInput
                value={manualGrammage}
                onChangeText={setManualGrammage}
                placeholder={t(language, 'bofrostManualGrammagePlaceholder')}
                placeholderTextColor="#94A3B8"
                style={styles.formInput}
              />

              <Text style={styles.fieldLabel}>
                {t(language, 'bofrostCategoryLabel')}
              </Text>
              <TextInput
                value={manualCategory}
                onChangeText={setManualCategory}
                placeholder={t(language, 'bofrostManualCategoryPlaceholder')}
                placeholderTextColor="#94A3B8"
                style={styles.formInput}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catChipsRow}
              >
                {categorySuggestions.map((cat) => {
                  const isSelected =
                    manualCategory.trim().toLowerCase() === cat.toLowerCase();
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.catChip,
                        isSelected && styles.catChipActive,
                      ]}
                      onPress={() => setManualCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          isSelected && styles.catChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                disabled={!canSubmitManual}
                onPress={handleAddManualSubmit}
                style={[
                  styles.submitManualBtn,
                  !canSubmitManual && styles.submitManualBtnDisabled,
                ]}
              >
                {submittingManual ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                    <Text style={styles.submitManualBtnText}>
                      {t(language, 'bofrostSubmitManualBtn')}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    height: '85%',
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  presetBadge: {
    backgroundColor: '#E6F4F1',
    color: '#007A57',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitchBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    marginHorizontal: 12,
    marginTop: 10,
    padding: 3,
    borderRadius: 10,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  modeTabActive: {
    backgroundColor: '#00417A',
  },
  modeTabActiveTeal: {
    backgroundColor: '#00A878',
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  modeTabTextActive: {
    color: '#FFFFFF',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  input: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: '#0F172A',
  },
  clearBtn: {
    padding: 6,
  },
  helperContainer: {
    padding: 24,
    alignItems: 'center',
  },
  helperText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
  },
  helperSubText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    textAlign: 'center',
  },
  fallbackManualBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00A878',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  fallbackManualBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  resultMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  thumbPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '700',
  },
  meta: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  subLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  codeTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00417A',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  grammage: {
    fontSize: 11,
    color: '#64748B',
    flexShrink: 1,
  },
  price: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00A878',
  },
  addBtn: {
    backgroundColor: '#00417A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 56,
    alignItems: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  manualFormContent: {
    padding: 14,
    paddingBottom: 28,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E6F4F1',
    borderWidth: 1,
    borderColor: '#00A878',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  successBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007A57',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 5,
    marginTop: 8,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 14,
    color: '#0F172A',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  colHalf: {
    flex: 1,
  },
  catChipsRow: {
    gap: 6,
    paddingVertical: 8,
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  catChipActive: {
    backgroundColor: '#00417A',
    borderColor: '#00417A',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },
  submitManualBtn: {
    marginTop: 14,
    backgroundColor: '#00A878',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  submitManualBtnDisabled: {
    opacity: 0.45,
  },
  submitManualBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});