import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getCategoryLabel } from '../constants/categories';
import { getContrastTextColor } from '../constants/colors';
import { t } from '../i18n/translations';
import { formatEuroPrice } from '../utils/bofrostTotals';

const normalizeTagKey = (name) => String(name || '').trim().toLowerCase();

function parsePriceInput(rawPrice) {
  const cleaned = String(rawPrice ?? '')
    .replace(/\s+/g, '')
    .replace(/€/g, '')
    .replace(',', '.')
    .trim();
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

export default function BofrostEditItemModal({
  item = null,
  categories = [],
  allTags = [],
  tagColors = {},
  showTagSort = true,
  language = 'fr',
  locale = null,
  onClose,
  onSave,
}) {
  const resolvedLocale =
    locale ||
    (language === 'nl' ? 'nl-BE' : language === 'en' ? 'en-BE' : 'fr-BE');

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [bofrostCode, setBofrostCode] = useState('');
  const [unitPriceInput, setUnitPriceInput] = useState('');
  const [grammage, setGrammage] = useState('');
  const [category, setCategory] = useState('Surgelés');
  const [tag, setTag] = useState('');

  useEffect(() => {
    if (!item) return;
    setName(item.name || '');
    setQuantity(String(item.quantity ?? 1));
    setBofrostCode(item.bofrostCode ? String(item.bofrostCode) : '');
    setUnitPriceInput(
      item.unitPrice !== null &&
        item.unitPrice !== undefined &&
        !Number.isNaN(Number(item.unitPrice))
        ? String(Number(item.unitPrice)).replace('.', ',')
        : ''
    );
    setGrammage(item.grammage || '');
    setCategory(item.category || 'Surgelés');
    setTag(item.tag || '');
  }, [item]);

  const categoryOptions = useMemo(() => {
    const base = Array.isArray(categories) ? [...categories] : [];
    const currentCat = String(item?.category || '').trim();
    if (
      currentCat &&
      !base.some((c) => c.id.toLowerCase() === currentCat.toLowerCase())
    ) {
      base.unshift({
        id: currentCat,
        customLabel: currentCat,
        color: '#00417A',
      });
    }
    return base;
  }, [categories, item?.category]);

  if (!item) return null;

  const parsedQty = parseInt(String(quantity || '1').replace(/[^\d]/g, ''), 10);
  const currentQtyNum = !isNaN(parsedQty) && parsedQty >= 1 ? parsedQty : 1;

  const stepQuantity = (delta) => {
    const next = Math.max(1, currentQtyNum + delta);
    setQuantity(String(next));
  };

  const parsedPrice = parsePriceInput(unitPriceInput);

  const handleConfirm = () => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return;

    const cleanCode = String(bofrostCode || '').trim() || null;
    const cleanGrammage = String(grammage || '').trim() || null;

    onSave?.(item.id, {
      name: cleanName,
      quantity: currentQtyNum,
      unit: 'p',
      bofrostCode: cleanCode,
      unitPrice: parsedPrice,
      formattedPrice:
        parsedPrice !== null
          ? formatEuroPrice(parsedPrice, resolvedLocale)
          : null,
      grammage: cleanGrammage,
      unitWeight: null,
      unitWeightType: null,
      category: category || 'Surgelés',
      tag: showTagSort ? String(tag || '').trim() : item.tag || '',
      note: '',
      comment: null,
    });
  };

  const thumbUri = item.image || item.detailImage || null;

  return (
    <Modal
      visible={Boolean(item)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>
              {t(language, 'bofrostEditModalTitle')}
            </Text>
            {bofrostCode.trim() ? (
              <Text style={styles.codeBadge}>#{bofrostCode.trim()}</Text>
            ) : null}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.previewBox}>
              {thumbUri ? (
                <Image
                  source={{ uri: thumbUri }}
                  style={styles.thumb}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.thumbPlaceholder}>
                  <Ionicons name="snow-outline" size={24} color="#64748B" />
                </View>
              )}

              <View style={styles.previewMeta}>
                <Text style={styles.previewHint}>
                  {t(language, 'bofrostLockedPhotoHint')}
                </Text>
                {grammage.trim() ? (
                  <Text style={styles.metaLine} numberOfLines={1}>
                    {grammage.trim()}
                  </Text>
                ) : null}
                {parsedPrice !== null ? (
                  <Text style={styles.priceLine}>
                    {formatEuroPrice(parsedPrice, resolvedLocale)}{' '}
                    {t(language, 'bofrostPerPieceFull')}
                  </Text>
                ) : null}
              </View>
            </View>

            <Text style={styles.label}>{t(language, 'itemNameLabel')}</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={t(language, 'productNamePlaceholder')}
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.label}>
              {t(language, 'bofrostQtyPiecesLabel')}
            </Text>
            <View style={styles.qtyRow}>
              <TouchableOpacity
                style={styles.qtyStepBtn}
                onPress={() => stepQuantity(-1)}
              >
                <Ionicons name="remove" size={20} color="#0F172A" />
              </TouchableOpacity>

              <TextInput
                style={styles.qtyInput}
                value={String(currentQtyNum)}
                onChangeText={(val) => {
                  const digits = val.replace(/[^\d]/g, '');
                  setQuantity(digits || '1');
                }}
                keyboardType="number-pad"
              />

              <TouchableOpacity
                style={styles.qtyStepBtn}
                onPress={() => stepQuantity(1)}
              >
                <Ionicons name="add" size={20} color="#0F172A" />
              </TouchableOpacity>

              <Text style={styles.unitFixedText}>
                {t(language, 'bofrostPiecesUnitSuffix')}
              </Text>
            </View>

            <View style={styles.twoColRow}>
              <View style={styles.colHalf}>
                <Text style={styles.label}>
                  {t(language, 'bofrostManualCodeLabel')}
                </Text>
                <TextInput
                  style={styles.input}
                  value={bofrostCode}
                  onChangeText={setBofrostCode}
                  placeholder={t(language, 'bofrostManualCodePlaceholder')}
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                />
              </View>

              <View style={styles.colHalf}>
                <Text style={styles.label}>
                  {t(language, 'bofrostManualPriceLabel')}
                </Text>
                <TextInput
                  style={styles.input}
                  value={unitPriceInput}
                  onChangeText={setUnitPriceInput}
                  placeholder={t(language, 'bofrostManualPricePlaceholder')}
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <Text style={styles.label}>
              {t(language, 'bofrostManualGrammageLabel')}
            </Text>
            <TextInput
              style={styles.input}
              value={grammage}
              onChangeText={setGrammage}
              placeholder={t(language, 'bofrostManualGrammagePlaceholder')}
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.label}>
              {t(language, 'bofrostCategoryLabel')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {categoryOptions.map((cat) => {
                const active = category === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.chip,
                      active && {
                        backgroundColor: cat.color || '#00417A',
                        borderColor: cat.color || '#00417A',
                      },
                    ]}
                    onPress={() => setCategory(cat.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {cat.customLabel || getCategoryLabel(cat, language)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {showTagSort && allTags.length > 0 && (
              <>
                <Text style={styles.label}>{t(language, 'tagLabel')}</Text>
                <View style={styles.tagsWrap}>
                  <TouchableOpacity
                    style={[
                      styles.chip,
                      !tag && styles.chipActiveDark,
                    ]}
                    onPress={() => setTag('')}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        !tag && styles.chipTextActive,
                      ]}
                    >
                      {t(language, 'me')}
                    </Text>
                  </TouchableOpacity>

                  {allTags.map((tName) => {
                    const isSelected =
                      normalizeTagKey(tag) === normalizeTagKey(tName);
                    const tColor = tagColors?.[tName] || '#4338CA';
                    return (
                      <TouchableOpacity
                        key={normalizeTagKey(tName)}
                        style={[
                          styles.chip,
                          { borderColor: tColor },
                          isSelected && { backgroundColor: tColor },
                        ]}
                        onPress={() =>
                          setTag(isSelected ? '' : tName)
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            isSelected && {
                              color: getContrastTextColor(tColor),
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {tName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>
                {t(language, 'cancel')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleConfirm}>
              <Text style={styles.saveText}>
                {t(language, 'save')}
              </Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: '88%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  codeBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00417A',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  scrollContent: {
    paddingBottom: 6,
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  thumbPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewMeta: {
    flex: 1,
  },
  previewHint: {
    fontSize: 11,
    fontWeight: '700',
    color: '#007A57',
  },
  metaLine: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  priceLine: {
    fontSize: 13,
    fontWeight: '700',
    color: '#00417A',
    marginTop: 2,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: '#0F172A',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  colHalf: {
    flex: 1,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyStepBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 64,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  unitFixedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#00417A',
    marginLeft: 4,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipActiveDark: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  cancelText: {
    color: '#475569',
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#00A878',
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});