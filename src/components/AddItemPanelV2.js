import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  UNIT_OPTIONS,
  getUnitConfig,
  getUnitShortLabel,
  roundQuantity,
  parseQuickQuantityAndUnit,
  parseMultiItemPaste,
} from '../constants/units';
import { getContrastTextColor } from '../constants/colors';
import {
  detectCategory,
  getGenericImageUrl,
  searchProductsOnline,
} from '../services/productService';
import { t } from '../i18n/translations';

const normalizeTagKey = (name) =>
  String(name || '').trim().toLowerCase();

const SOURCE_BADGE_COLORS = {
  cag: { bg: '#FEF3C7', text: '#92400E' },
  cbe: { bg: '#DBEAFE', text: '#1D4ED8' },
  cfr: { bg: '#E0F2FE', text: '#0369A1' },
  del: { bg: '#FCE7F3', text: '#9D174D' },
  off: { bg: '#E2E8F0', text: '#334155' },
  club: { bg: '#EEF2FF', text: '#4338CA' },
  ol: { bg: '#EEF2FF', text: '#4338CA' },
  bnf: { bg: '#EEF2FF', text: '#4338CA' },
};

// Jeu de 20 articles fictifs (mode Debug uniquement, déclenché en tapant "test")
// pour valider le scroll et la sélection sans écrire dans Firestore
const DEBUG_MOCK_SUGGESTIONS = Array.from({ length: 20 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, '0');
  return {
    id: `debug_mock_${num}`,
    name: `Test produit ${num} (scroll)`,
    barcode: `54100000000${num}`,
    image: null,
    unit: idx % 3 === 0 ? 'kg' : 'p',
    category: 'Autres',
    _matchedAlias: `test ${idx + 1}`,
    _isDebugMock: true,
  };
});

export default function AddItemPanelV2({
  language = 'fr',
  activeListColor = '#0F172A',
  activeStoreId = null,
  isBookList = false,
  categories = [],
  debugMode = false,
  catalogEnabled = false,
  searchCatalog = null,
  onSelectCatalogSuggestion = null,
  scannedProductDraft = null,
  onConsumeScannedProductDraft = null,
  textInput,
  onChangeTextInput,
  selectedUnit,
  onSelectUnit,
  selectedQuantity = null,
  onChangeQuantity,
  newItemNoteInput,
  onChangeNoteInput,
  selectedTag,
  onSelectTag,
  allTags = [],
  selfColor = '#0F172A',
  getColorForTag,
  onAddManualItem,
  onAddMultipleItems,
  onOpenScanner,
  onOpenTagsManager,
  onClose,
}) {
  const inputRef = useRef(null);
  const prevTextInputRef = useRef(textInput);
  const [noteOpen, setNoteOpen] = useState(Boolean(newItemNoteInput?.trim()));
  // Fiche (issue de la Mémoire Pro, d'un scan ou de la loupe en ligne) en attente de validation
  const [selectedCatalogEntry, setSelectedCatalogEntry] = useState(null);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [onlineResults, setOnlineResults] = useState([]);
  const [onlineEmpty, setOnlineEmpty] = useState(false);

  const accentColor = activeListColor || '#0F172A';
  const accentTextColor = getContrastTextColor(accentColor);

  // Ne détache la fiche que si un texte non vide vient d'être effacé (évite tout conflit au pré-chargement)
  useEffect(() => {
    const wasNonEmpty = Boolean(prevTextInputRef.current);
    prevTextInputRef.current = textInput;
    if (wasNonEmpty && !textInput) {
      setSelectedCatalogEntry(null);
      setOnlineResults([]);
      setOnlineEmpty(false);
      if (!newItemNoteInput) {
        setNoteOpen(false);
      }
    }
  }, [newItemNoteInput, textInput]);

  // Pré-charge un produit tout juste scanné pour ajuster sa quantité avant validation
  useEffect(() => {
    if (!scannedProductDraft) return;

    const targetUnit = isBookList ? 'p' : scannedProductDraft.unit || 'p';
    const targetUnitCfg = getUnitConfig(targetUnit);
    const targetQty = isBookList ? 1 : selectedQuantity ?? targetUnitCfg.min;

    onSelectUnit?.(targetUnit);
    onChangeTextInput?.(scannedProductDraft.name || '');
    onChangeQuantity?.(targetQty);
    setSelectedCatalogEntry(scannedProductDraft);
    setOnlineResults([]);
    setOnlineEmpty(false);
    onConsumeScannedProductDraft?.();
  }, [scannedProductDraft]);

  // Désactive le collage multi-articles lorsqu'une fiche mémoire/scannée est sélectionnée
  const multiPasteItems = useMemo(
    () => (selectedCatalogEntry ? [] : parseMultiItemPaste(textInput)),
    [selectedCatalogEntry, textInput]
  );

  // Décode quantité et unité en temps réel uniquement en saisie libre (désactivé pour les livres)
  const liveParsed = useMemo(() => {
    if (selectedCatalogEntry || isBookList) {
      return {
        name: selectedCatalogEntry ? selectedCatalogEntry.name : textInput,
        quantity: 1,
        unit: 'p',
        hasExplicitQuantity: false,
        hasExplicitUnit: false,
      };
    }
    return parseQuickQuantityAndUnit(textInput, selectedUnit);
  }, [selectedCatalogEntry, isBookList, textInput, selectedUnit]);

  const effectiveUnit = isBookList
    ? 'p'
    : liveParsed.hasExplicitUnit
    ? liveParsed.unit
    : selectedUnit;
  const effectiveUnitCfg = getUnitConfig(effectiveUnit);
  const effectiveQty = isBookList
    ? 1
    : selectedQuantity ?? liveParsed.quantity ?? effectiveUnitCfg.min;

  const showQtyBadge =
    !isBookList &&
    multiPasteItems.length < 2 &&
    (liveParsed.hasExplicitQuantity ||
      (selectedQuantity !== null && selectedQuantity !== effectiveUnitCfg.min));

  // Recherche locale instantanée dans la Mémoire Pro (masquée si des résultats en ligne sont ouverts)
  const catalogSuggestions = useMemo(() => {
    if (
      !catalogEnabled ||
      !searchCatalog ||
      selectedCatalogEntry ||
      onlineResults.length > 0 ||
      multiPasteItems.length >= 2
    ) {
      return [];
    }
    const searchTerm = (liveParsed.name || textInput || '').trim();
    if (searchTerm.length < 2) return [];

    const realResults = searchCatalog(searchTerm, { limit: 25 });

    if (debugMode && searchTerm.toLowerCase().startsWith('test')) {
      const q = searchTerm.toLowerCase();
      const mockHits = DEBUG_MOCK_SUGGESTIONS.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m._matchedAlias.toLowerCase().includes(q)
      );
      return [...realResults, ...mockHits];
    }

    return realResults;
  }, [
    catalogEnabled,
    debugMode,
    searchCatalog,
    selectedCatalogEntry,
    onlineResults.length,
    multiPasteItems.length,
    liveParsed.name,
    textInput,
  ]);

  const cleanSearchTerm = String(liveParsed.name || textInput || '').trim();
  const canSearchOnline =
    !searchingOnline &&
    !selectedCatalogEntry &&
    multiPasteItems.length < 2 &&
    cleanSearchTerm.length >= 2;

  const isScrollableList = catalogSuggestions.length > 3;
  const isScrollableOnlineList = onlineResults.length > 3;
  const canSubmit = Boolean(selectedCatalogEntry || (textInput && textInput.trim()));
  const hasNote = Boolean(newItemNoteInput && newItemNoteInput.trim());

  const basePlaceholder = isBookList
    ? t(language, 'bookInputPlaceholder')
    : t(language, 'inputPlaceholder');

  // Si l'utilisateur modifie manuellement le texte après sélection, on repasse en saisie libre
  const handleTextChange = (nextText) => {
    if (selectedCatalogEntry) {
      setSelectedCatalogEntry(null);
    }
    if (onlineResults.length > 0 || onlineEmpty) {
      setOnlineResults([]);
      setOnlineEmpty(false);
    }
    onChangeTextInput?.(nextText);
  };

  const handleStepQuantity = (dir) => {
    const next = roundQuantity(
      Math.max(effectiveUnitCfg.min, effectiveQty + dir * effectiveUnitCfg.step)
    );
    onChangeQuantity?.(next);
  };

  /**
   * Charge une fiche (Mémoire Pro ou résultat en ligne) dans le panneau avant validation.
   */
  const handlePickSuggestion = (entry) => {
    if (!entry) return;

    const detectedCat =
      entry.category && entry.category !== 'Autres'
        ? entry.category
        : detectCategory(entry.name, categories, entry.categoriesTags || []);

    const enrichedEntry = {
      ...entry,
      category: detectedCat || 'Autres',
      sourceDefaults:
        entry.sourceDefaults ??
        (entry._isOnlineResult
          ? {
              name: entry.name,
              brand: entry.brand || null,
              image: entry.image || null,
              category: detectedCat || 'Autres',
              source: entry.source || 'scan',
            }
          : null),
    };

    const targetUnit = isBookList
      ? 'p'
      : liveParsed.hasExplicitUnit
      ? liveParsed.unit
      : selectedUnit !== 'p'
      ? selectedUnit
      : enrichedEntry.unit || 'p';
    const targetUnitCfg = getUnitConfig(targetUnit);
    const targetQty = isBookList
      ? 1
      : selectedQuantity ?? liveParsed.quantity ?? targetUnitCfg.min;

    onSelectUnit?.(targetUnit);
    onChangeTextInput?.(enrichedEntry.name);
    onChangeQuantity?.(targetQty);
    setSelectedCatalogEntry(enrichedEntry);
    setOnlineResults([]);
    setOnlineEmpty(false);
  };

  /**
   * Recherche manuelle via la loupe (code-barres tapé ou mot-clé texte)
   * sur les APIs enseignes (cag + cbe + del, ou cfr si liste France).
   */
  const handleSearchOnlinePress = async () => {
    if (!canSearchOnline) return;
    setSearchingOnline(true);
    setOnlineEmpty(false);

    try {
      const results = await searchProductsOnline(cleanSearchTerm, language, {
        storeId: activeStoreId,
      });

      if (results.length === 1 && results[0]._isExactBarcode) {
        handlePickSuggestion(results[0]);
      } else if (results.length > 0) {
        setOnlineResults(results);
        setOnlineEmpty(false);
      } else {
        setOnlineResults([]);
        setOnlineEmpty(true);
      }
    } catch {
      setOnlineResults([]);
      setOnlineEmpty(true);
    } finally {
      setSearchingOnline(false);
    }
  };

  const handleDetachCatalogEntry = () => {
    setSelectedCatalogEntry(null);
    onChangeQuantity?.(null);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;

    if (selectedCatalogEntry?._isDebugMock) {
      Alert.alert(
        'Debug Scroll',
        `Article fictif validé : ${selectedCatalogEntry.name} (${effectiveQty} ${effectiveUnit}). Aucune écriture Firestore.`
      );
      setSelectedCatalogEntry(null);
      onChangeTextInput?.('');
      onChangeQuantity?.(null);
      onSelectUnit?.('p');
      setNoteOpen(false);
      return;
    }

    if (selectedCatalogEntry && onSelectCatalogSuggestion) {
      const entryToAdd = selectedCatalogEntry;
      setSelectedCatalogEntry(null);
      setOnlineResults([]);
      setOnlineEmpty(false);
      setNoteOpen(false);

      await onSelectCatalogSuggestion(entryToAdd, {
        explicitQty: effectiveQty,
        explicitUnit: effectiveUnit,
      });
    } else {
      await onAddManualItem?.();
      setOnlineResults([]);
      setOnlineEmpty(false);
      setNoteOpen(false);
    }

    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  const handleSubmitMulti = async () => {
    if (multiPasteItems.length < 2) return;
    setSelectedCatalogEntry(null);
    setOnlineResults([]);
    setOnlineEmpty(false);
    await onAddMultipleItems?.(multiPasteItems);
    setNoteOpen(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  const selectedThumbUri = selectedCatalogEntry
    ? selectedCatalogEntry.image || getGenericImageUrl(selectedCatalogEntry.name)
    : null;

  const onlineHeaderLabel =
    language === 'nl'
      ? `Online resultaten (${onlineResults.length})`
      : language === 'en'
      ? `Online results (${onlineResults.length})`
      : `Résultats en ligne (${onlineResults.length})`;

  const onlineEmptyLabel =
    language === 'nl'
      ? 'Geen product online gevonden'
      : language === 'en'
      ? 'No product found online'
      : 'Aucun produit trouvé en ligne';

  return (
    <View style={[styles.panel, { borderColor: accentColor }]}>
      {/* Ligne 1 : Champ pleine largeur + badge ×N + loupe + scan + bouton + + croix */}
      <View style={styles.topRow}>
        <View style={styles.inputWrapper}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder={
              selectedTag
                ? `${basePlaceholder} (${selectedTag})`
                : basePlaceholder
            }
            placeholderTextColor="#94A3B8"
            value={textInput}
            onChangeText={handleTextChange}
            onSubmitEditing={handleSubmit}
            submitBehavior="submit"
            returnKeyType="done"
            multiline
            autoFocus
          />

          {showQtyBadge && (
            <View style={[styles.qtyBadge, { backgroundColor: accentColor }]}>
              <Text style={[styles.qtyBadgeText, { color: accentTextColor }]}>
                ×{effectiveQty}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.searchInsideBtn}
            onPress={handleSearchOnlinePress}
            disabled={!canSearchOnline && !searchingOnline}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            {searchingOnline ? (
              <ActivityIndicator size="small" color={accentColor} />
            ) : (
              <Ionicons
                name="search"
                size={19}
                color={canSearchOnline ? accentColor : '#CBD5E1'}
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.scanInsideBtn}
            onPress={onOpenScanner}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
          >
            <Ionicons name="barcode-outline" size={22} color={accentColor} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[
            styles.addBtn,
            { backgroundColor: canSubmit ? accentColor : '#CBD5E1' },
          ]}
          disabled={!canSubmit}
          onPress={handleSubmit}
        >
          <Ionicons
            name="add"
            size={24}
            color={canSubmit ? accentTextColor : '#FFFFFF'}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.closeIconBtn}
          onPress={onClose}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
        >
          <Ionicons name="close" size={20} color="#64748B" />
        </TouchableOpacity>
      </View>

      {/* Bandeau compact lorsqu'une fiche (Mémoire Pro, Scan ou Loupe) est pré-chargée */}
      {selectedCatalogEntry && (
        <View style={styles.selectedCatalogBanner}>
          {selectedThumbUri ? (
            <Image
              source={{ uri: selectedThumbUri }}
              style={styles.selectedCatalogThumb}
            />
          ) : (
            <View style={styles.selectedCatalogThumbPlaceholder}>
              <Ionicons
                name={
                  selectedCatalogEntry.barcode ? 'barcode-outline' : 'cube-outline'
                }
                size={14}
                color="#065F46"
              />
            </View>
          )}

          <View style={styles.selectedCatalogInfo}>
            <View style={styles.selectedCatalogMetaRow}>
              {selectedCatalogEntry.source &&
                SOURCE_BADGE_COLORS[selectedCatalogEntry.source] && (
                  <View
                    style={[
                      styles.sourceCodeBadge,
                      {
                        backgroundColor:
                          SOURCE_BADGE_COLORS[selectedCatalogEntry.source].bg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourceCodeBadgeText,
                        {
                          color:
                            SOURCE_BADGE_COLORS[selectedCatalogEntry.source].text,
                        },
                      ]}
                    >
                      {selectedCatalogEntry.source}
                    </Text>
                  </View>
                )}

              {selectedCatalogEntry.priceFormatted && (
                <Text style={styles.selectedPriceText}>
                  {selectedCatalogEntry.priceFormatted}
                </Text>
              )}

              <Text style={styles.selectedCatalogText} numberOfLines={1}>
                {selectedCatalogEntry._fromScan || selectedCatalogEntry._isOnlineResult
                  ? t(language, 'scanSelectedHint')
                  : t(language, 'catalogSelectedHint')}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.selectedCatalogDetachBtn}
            onPress={handleDetachCatalogEntry}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="close-circle" size={18} color="#059669" />
          </TouchableOpacity>
        </View>
      )}

      {/* Message discret si la recherche loupe ne trouve rien */}
      {onlineEmpty && !searchingOnline && onlineResults.length === 0 && (
        <View style={styles.onlineEmptyBanner}>
          <Ionicons name="search-outline" size={14} color="#64748B" />
          <Text style={styles.onlineEmptyText}>{onlineEmptyLabel}</Text>
          <TouchableOpacity onPress={() => setOnlineEmpty(false)}>
            <Ionicons name="close" size={15} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      )}

      {/* Résultats de la recherche en ligne déclenchée par la loupe */}
      {onlineResults.length > 0 && (
        <View style={styles.suggestionsBox}>
          <View style={styles.suggestionsHeader}>
            <Ionicons name="search" size={12} color={accentColor} />
            <Text style={[styles.suggestionsHeaderText, { flex: 1 }]}>
              {onlineHeaderLabel}
            </Text>
            <TouchableOpacity
              onPress={() => setOnlineResults([])}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Ionicons name="close" size={15} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={[
              styles.suggestionsScroll,
              isScrollableOnlineList && styles.suggestionsScrollFixed,
            ]}
            contentContainerStyle={styles.suggestionsScrollContent}
            nestedScrollEnabled
            overScrollMode="always"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            persistentScrollbar
          >
            {onlineResults.map((entry) => {
              const thumbUri = entry.image || getGenericImageUrl(entry.name);
              const badgePalette = SOURCE_BADGE_COLORS[entry.source] || {
                bg: '#E2E8F0',
                text: '#334155',
              };

              return (
                <TouchableOpacity
                  key={entry.id}
                  style={styles.suggestionRow}
                  activeOpacity={0.75}
                  onPress={() => handlePickSuggestion(entry)}
                >
                  {thumbUri ? (
                    <Image
                      source={{ uri: thumbUri }}
                      style={styles.suggestionThumb}
                    />
                  ) : (
                    <View style={styles.suggestionThumbPlaceholder}>
                      <Ionicons name="cube-outline" size={16} color="#64748B" />
                    </View>
                  )}

                  <View style={styles.suggestionTextCol}>
                    <Text style={styles.suggestionName} numberOfLines={1}>
                      {entry.name}
                    </Text>

                    <View style={styles.suggestionMetaRow}>
                      <View
                        style={[
                          styles.sourceCodeBadge,
                          { backgroundColor: badgePalette.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourceCodeBadgeText,
                            { color: badgePalette.text },
                          ]}
                        >
                          {entry.source}
                        </Text>
                      </View>

                      {entry.priceFormatted && (
                        <Text style={styles.onlinePriceText}>
                          {entry.priceFormatted}
                        </Text>
                      )}

                      {entry.packaging && (
                        <Text style={styles.suggestionAliasText} numberOfLines={1}>
                          • {entry.packaging}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.suggestionSelectIcon,
                      { borderColor: accentColor },
                    ]}
                  >
                    <Ionicons name="arrow-up" size={15} color={accentColor} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Liste de choix en direct issue de la Mémoire Pro (dès 2 caractères) */}
      {catalogSuggestions.length > 0 && (
        <View style={styles.suggestionsBox}>
          <View style={styles.suggestionsHeader}>
            <Ionicons name="sparkles" size={12} color={accentColor} />
            <Text style={styles.suggestionsHeaderText}>
              {t(language, 'catalogSuggestionsHeader', {
                count: catalogSuggestions.length,
              })}
            </Text>
          </View>

          <ScrollView
            style={[
              styles.suggestionsScroll,
              isScrollableList && styles.suggestionsScrollFixed,
            ]}
            contentContainerStyle={styles.suggestionsScrollContent}
            nestedScrollEnabled
            overScrollMode="always"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            persistentScrollbar
          >
            {catalogSuggestions.map((entry) => {
              const thumbUri = entry.image || getGenericImageUrl(entry.name);
              return (
                <TouchableOpacity
                  key={entry.id}
                  style={styles.suggestionRow}
                  activeOpacity={0.75}
                  onPress={() => handlePickSuggestion(entry)}
                >
                  {thumbUri ? (
                    <Image
                      source={{ uri: thumbUri }}
                      style={styles.suggestionThumb}
                    />
                  ) : (
                    <View style={styles.suggestionThumbPlaceholder}>
                      <Ionicons
                        name={entry.barcode ? 'barcode-outline' : 'cube-outline'}
                        size={16}
                        color="#64748B"
                      />
                    </View>
                  )}

                  <View style={styles.suggestionTextCol}>
                    <Text style={styles.suggestionName} numberOfLines={1}>
                      {entry.name}
                    </Text>

                    <View style={styles.suggestionMetaRow}>
                      {entry.barcode && (
                        <View style={styles.suggestionBarcodeBadge}>
                          <Ionicons
                            name="barcode-outline"
                            size={11}
                            color="#065F46"
                          />
                          <Text style={styles.suggestionBarcodeText}>
                            {t(language, 'catalogSavedBadge')}
                          </Text>
                        </View>
                      )}

                      {entry._matchedAlias && (
                        <Text style={styles.suggestionAliasText} numberOfLines={1}>
                          {t(language, 'catalogMatchedAlias', {
                            alias: entry._matchedAlias,
                          })}
                        </Text>
                      )}

                      {entry.unit && entry.unit !== 'p' && (
                        <Text style={styles.suggestionUnitText}>
                          • {getUnitShortLabel(entry.unit, language)}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.suggestionSelectIcon,
                      { borderColor: accentColor },
                    ]}
                  >
                    <Ionicons name="arrow-up" size={15} color={accentColor} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Bannière collage multi-articles */}
      {multiPasteItems.length >= 2 && (
        <TouchableOpacity
          style={[styles.multiPasteBanner, { backgroundColor: accentColor }]}
          activeOpacity={0.85}
          onPress={handleSubmitMulti}
        >
          <Ionicons name="layers-outline" size={16} color={accentTextColor} />
          <Text
            style={[styles.multiPasteText, { color: accentTextColor }]}
            numberOfLines={1}
          >
            {t(language, 'multiPasteAction', { count: multiPasteItems.length })}
          </Text>
          <Ionicons name="arrow-forward" size={15} color={accentTextColor} />
        </TouchableOpacity>
      )}

      {/* Ligne 2 : Sélecteur [- 1 +] + Unités (masquée sur les listes de type livre) */}
      {!isBookList && (
        <View style={styles.unitAndQtyRow}>
          <View
            style={[
              styles.qtyStepper,
              (showQtyBadge || selectedCatalogEntry) && {
                borderColor: accentColor,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.qtyStepBtn}
              disabled={effectiveQty <= effectiveUnitCfg.min}
              onPress={() => handleStepQuantity(-1)}
            >
              <Ionicons
                name="remove"
                size={14}
                color={effectiveQty <= effectiveUnitCfg.min ? '#CBD5E1' : '#0F172A'}
              />
            </TouchableOpacity>

            <Text style={styles.qtyStepValue}>{effectiveQty}</Text>

            <TouchableOpacity
              style={styles.qtyStepBtn}
              onPress={() => handleStepQuantity(1)}
            >
              <Ionicons name="add" size={14} color="#0F172A" />
            </TouchableOpacity>
          </View>

          <View style={styles.verticalDivider} />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.unitScrollContent}
          >
            {UNIT_OPTIONS.map((u) => {
              const isSelected = effectiveUnit === u.id;
              return (
                <TouchableOpacity
                  key={u.id}
                  style={[
                    styles.unitChip,
                    isSelected && {
                      backgroundColor: accentColor,
                      borderColor: accentColor,
                    },
                  ]}
                  onPress={() => onSelectUnit(u.id)}
                >
                  <Text
                    style={[
                      styles.unitChipText,
                      isSelected && { color: accentTextColor },
                    ]}
                  >
                    {getUnitShortLabel(u.id, language)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Ligne 3 : + Note dépliable + Tags + Gérer */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.tagRowContent}
      >
        <TouchableOpacity
          style={[
            styles.noteToggleChip,
            (noteOpen || hasNote) && {
              backgroundColor: accentColor,
              borderColor: accentColor,
            },
          ]}
          onPress={() => setNoteOpen((prev) => !prev)}
        >
          <Ionicons
            name={hasNote ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'}
            size={13}
            color={noteOpen || hasNote ? accentTextColor : '#475569'}
          />
          <Text
            style={[
              styles.noteToggleText,
              (noteOpen || hasNote) && { color: accentTextColor },
            ]}
          >
            {hasNote ? `${t(language, 'addNoteBtn')} ✓` : `+ ${t(language, 'addNoteBtn')}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tagChip,
            selectedTag === ''
              ? { backgroundColor: selfColor }
              : { borderWidth: 1.5, borderColor: selfColor },
          ]}
          onPress={() => onSelectTag('')}
        >
          <Text
            style={[
              styles.tagChipText,
              selectedTag === '' && {
                color: getContrastTextColor(selfColor),
                fontWeight: 'bold',
              },
            ]}
          >
            {t(language, 'me')}
          </Text>
        </TouchableOpacity>

        {allTags.map((tagName) => {
          const tColor = getColorForTag ? getColorForTag(tagName) : '#4338CA';
          const isSelected =
            normalizeTagKey(selectedTag) === normalizeTagKey(tagName);
          return (
            <TouchableOpacity
              key={normalizeTagKey(tagName)}
              style={[
                styles.tagChip,
                isSelected
                  ? { backgroundColor: tColor }
                  : { borderWidth: 1.5, borderColor: tColor },
              ]}
              onPress={() => onSelectTag(tagName)}
            >
              <Text
                style={[
                  styles.tagChipText,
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

        <TouchableOpacity
          style={styles.manageTagsIconChip}
          onPress={onOpenTagsManager}
        >
          <Ionicons name="settings-outline" size={14} color="#4338CA" />
        </TouchableOpacity>
      </ScrollView>

      {/* Champ Note affiché uniquement à la demande */}
      {noteOpen && (
        <View style={styles.noteInputRow}>
          <Ionicons name="chatbubble-ellipses-outline" size={15} color="#94A3B8" />
          <TextInput
            style={styles.noteInput}
            placeholder={t(language, 'notePlaceholder')}
            placeholderTextColor="#94A3B8"
            value={newItemNoteInput}
            onChangeText={onChangeNoteInput}
            onSubmitEditing={handleSubmit}
            submitBehavior="submit"
            returnKeyType="done"
          />
          {hasNote && (
            <TouchableOpacity onPress={() => onChangeNoteInput('')}>
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 10,
    marginTop: 6,
    marginBottom: 4,
    paddingTop: 8,
    paddingBottom: 9,
    borderRadius: 16,
    borderWidth: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
    gap: 7,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 40,
    maxHeight: 68,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
    paddingVertical: 8,
  },
  qtyBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 4,
  },
  qtyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  searchInsideBtn: {
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanInsideBtn: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIconBtn: {
    width: 32,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedCatalogBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 8,
  },
  selectedCatalogThumb: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    resizeMode: 'contain',
  },
  selectedCatalogThumbPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedCatalogInfo: {
    flex: 1,
  },
  selectedCatalogMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  selectedPriceText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  selectedCatalogText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  selectedCatalogDetachBtn: {
    padding: 2,
  },
  onlineEmptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  onlineEmptyText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  sourceCodeBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  sourceCodeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  onlinePriceText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  suggestionsBox: {
    marginHorizontal: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#F1F5F9',
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  suggestionsHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  suggestionsScroll: {
    flexGrow: 0,
    borderBottomLeftRadius: 11,
    borderBottomRightRadius: 11,
  },
  suggestionsScrollFixed: {
    height: 172,
  },
  suggestionsScrollContent: {
    paddingBottom: 4,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
  },
  suggestionThumb: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    resizeMode: 'contain',
  },
  suggestionThumbPlaceholder: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionTextCol: {
    flex: 1,
    gap: 2,
  },
  suggestionName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  suggestionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'nowrap',
  },
  suggestionBarcodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    gap: 3,
  },
  suggestionBarcodeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#065F46',
  },
  suggestionAliasText: {
    flexShrink: 1,
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
  },
  suggestionUnitText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  suggestionSelectIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  multiPasteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 10,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 6,
  },
  multiPasteText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  unitAndQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    height: 28,
  },
  qtyStepBtn: {
    width: 26,
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyStepValue: {
    minWidth: 22,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  verticalDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 8,
  },
  unitScrollContent: {
    paddingRight: 10,
    alignItems: 'center',
    gap: 5,
  },
  unitChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unitChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  tagRowContent: {
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 6,
  },
  noteToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 4,
  },
  noteToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  tagChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  manageTagsIconChip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginHorizontal: 10,
    paddingHorizontal: 10,
    height: 36,
    gap: 6,
  },
  noteInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
});