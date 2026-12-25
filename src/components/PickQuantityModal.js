import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import {
  UNIT_OPTIONS,
  getUnitConfig,
  getUnitShortLabel,
  getUnitFullLabel,
  roundQuantity,
} from '../constants/units';
import {
  convertCompatibleUnits,
  estimateUnitConversion,
} from '../services/unitConversionService';
import { t } from '../i18n/translations';

const COUNT_UNITS = ['p', 't', 'pk', 'bte'];
const INDIVIDUAL_UNITS = ['p', 't'];
const CONTAINER_UNITS = ['pk', 'bte'];
const MASS_UNITS = ['g', 'kg'];
const VOLUME_UNITS = ['ml', 'cl', 'L'];
const LENGTH_UNITS = ['cm', 'm'];

const QUICK_PRESETS_BY_UNIT = {
  g: [100, 200, 250, 500],
  ml: [100, 200, 250, 500],
  cl: [25, 33, 50, 75],
  L: [0.5, 1, 1.5, 2],
  m: [0.5, 1, 2, 5],
  cm: [10, 25, 50, 100],
  t: [1, 2, 3, 4, 5, 6, 8, 10],
};

const BEVERAGE_REGEX =
  /\b(eau|eaux|water|cola|coca|pepsi|fanta|sprite|icetea|ice\s*tea|jus|sap|juice|lait|melk|milk|bieres?|bier|beers?|sodas?|limonades?|spa|chaudfontaine|bru|valvert|villers|spadel|sourcy|bar[\s-]*le[\s-]*duc|evian|contrex|vittel|volvic|cristaline|badoit|hepar|courmayeur|salvetat|quezac|rozana|vichy|celestins|(?:saint|st)[\s-]*yorre|wattwiller|montcalm|perrier|san\s*pellegrino|pellegrino|acqua\s*panna|gerolsteiner|jupiler|leffe|stella|maes|cristal|oasis|schweppes)\b/;

const EGG_REGEX = /\b(oeufs?|eieren|ei|eggs?)\b/;

function normalizeForMatch(text = '') {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .trim();
}

function inferObviousCountConversion(productName = '', qty, fromUnit, toUnit) {
  const cleanName = normalizeForMatch(productName);
  if (!cleanName) return null;

  // Boissons : 6 pièces <-> 1 pack (ou taille explicite dans le nom, ex. x8, x12, x24)
  if (BEVERAGE_REGEX.test(cleanName)) {
    const explicitPackMatch = cleanName.match(
      /(?:\bx\s*|\bpack\s*(?:de\s*)?)(\d{1,2})\b/
    );
    const packSize = explicitPackMatch ? parseInt(explicitPackMatch[1], 10) : 6;

    if (INDIVIDUAL_UNITS.includes(fromUnit) && toUnit === 'pk') {
      if (qty >= packSize && qty % packSize === 0) {
        return roundQuantity(qty / packSize);
      }
      return null;
    }
    if (fromUnit === 'pk' && INDIVIDUAL_UNITS.includes(toUnit)) {
      return roundQuantity(qty * packSize);
    }
  }

  // Œufs : base 6 par défaut (6 p <-> 1 bte/pk, 12 p <-> 2 bte/pk), ou taille explicite (x10, x12)
  if (EGG_REGEX.test(cleanName)) {
    const explicitBoxMatch = cleanName.match(
      /(?:\bx\s*|\bboite\s*(?:de\s*)?|\b)(\d{1,2})\b/
    );
    const explicitSize = explicitBoxMatch
      ? parseInt(explicitBoxMatch[1], 10)
      : null;
    const boxSize = explicitSize === 10 || explicitSize === 12 ? explicitSize : 6;

    if (fromUnit === 'p' && CONTAINER_UNITS.includes(toUnit)) {
      if (qty >= boxSize && qty % boxSize === 0) {
        return roundQuantity(qty / boxSize);
      }
      if (boxSize === 6 && qty === 10) return 1;
      return null;
    }
    if (CONTAINER_UNITS.includes(fromUnit) && toUnit === 'p') {
      return roundQuantity(qty * boxSize);
    }
  }

  return null;
}

function toBaseGramsOrMl(val, unitId) {
  if (unitId === 'kg' || unitId === 'L') return val * 1000;
  if (unitId === 'cl') return val * 10;
  return val;
}

function fromBaseGramsOrMl(baseVal, unitId) {
  if (unitId === 'kg' || unitId === 'L') return baseVal / 1000;
  if (unitId === 'cl') return baseVal / 10;
  return baseVal;
}

export default function PickQuantityModal({
  item,
  language = 'en',
  onClose,
  onConfirm,
}) {
  const [unit, setUnit] = useState('p');
  const [targetQty, setTargetQty] = useState(1);
  const [qtyText, setQtyText] = useState('1');
  const [pickedQty, setPickedQty] = useState(0);

  const [suggestion, setSuggestion] = useState(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(false);

  useEffect(() => {
    if (item) {
      const initialUnit = item.unit || 'p';
      const cfg = getUnitConfig(initialUnit);
      const initialTarget = roundQuantity(item.quantity || cfg.min);
      const initialPicked = roundQuantity(
        item.pickedQuantity ?? (item.checked ? initialTarget : 0)
      );

      setUnit(initialUnit);
      setTargetQty(initialTarget);
      setQtyText(String(initialTarget));
      setPickedQty(Math.min(initialTarget, Math.max(0, initialPicked)));
      setSuggestion(null);
      setLoadingSuggestion(false);
    }
  }, [item]);

  if (!item) return null;

  const unitCfg = getUnitConfig(unit);
  const step = unitCfg.step;

  const applyNewTarget = (newVal) => {
    const clean = roundQuantity(newVal);
    setTargetQty(clean);
    setQtyText(String(clean));
    setPickedQty((prev) => roundQuantity(Math.min(prev, clean)));
  };

  const handleSelectUnit = async (newUnitId) => {
    if (newUnitId === unit) return;

    const prevUnit = unit;
    const prevQty = targetQty;
    const newCfg = getUnitConfig(newUnitId);

    setUnit(newUnitId);
    setSuggestion(null);

    const isSameSubFamily =
      (INDIVIDUAL_UNITS.includes(prevUnit) && INDIVIDUAL_UNITS.includes(newUnitId)) ||
      (CONTAINER_UNITS.includes(prevUnit) && CONTAINER_UNITS.includes(newUnitId));

    // 1. Conserver la quantité uniquement dans la même sous-famille (p <-> t, pk <-> bte)
    if (isSameSubFamily) {
      applyNewTarget(Math.max(newCfg.min, prevQty));
      return;
    }

    // 2. Conversions évidentes (ex. 6 pièces de boisson -> 1 pack, 12 œufs -> 2 boîtes ou 2 packs)
    const obviousCount = inferObviousCountConversion(
      item.name,
      prevQty,
      prevUnit,
      newUnitId
    );
    if (obviousCount !== null) {
      applyNewTarget(obviousCount);
      return;
    }

    // 3. Conversion mathématique exacte uniquement entre unités de mesure (kg <-> g, L <-> cl <-> ml, m <-> cm)
    const isSameMeasureFamily =
      (MASS_UNITS.includes(prevUnit) && MASS_UNITS.includes(newUnitId)) ||
      (VOLUME_UNITS.includes(prevUnit) && VOLUME_UNITS.includes(newUnitId)) ||
      (LENGTH_UNITS.includes(prevUnit) && LENGTH_UNITS.includes(newUnitId));

    if (isSameMeasureFamily) {
      const exactCompatible = convertCompatibleUnits(prevQty, prevUnit, newUnitId);
      if (exactCompatible !== null) {
        applyNewTarget(exactCompatible);
        return;
      }
    }

    // 4. Valeur immédiate cohérente (0 ms) : reset à 1 pour p/t <-> pk/bte
    const isCountSwap =
      COUNT_UNITS.includes(prevUnit) && COUNT_UNITS.includes(newUnitId);
    const isMassVolumeSwap =
      (MASS_UNITS.includes(prevUnit) && VOLUME_UNITS.includes(newUnitId)) ||
      (VOLUME_UNITS.includes(prevUnit) && MASS_UNITS.includes(newUnitId));

    let immediateTarget = newCfg.min;
    if (isMassVolumeSwap) {
      const approx = roundQuantity(
        fromBaseGramsOrMl(toBaseGramsOrMl(prevQty, prevUnit), newUnitId)
      );
      immediateTarget = approx > 0 ? approx : newCfg.min;
    } else if (newUnitId === 'g' || newUnitId === 'ml') {
      immediateTarget = 500;
    } else if (newUnitId === 'cl') {
      immediateTarget = 50;
    } else if (newUnitId === 'm') {
      immediateTarget = 1;
    } else if (newUnitId === 'cm') {
      immediateTarget = 50;
    }

    applyNewTarget(immediateTarget);

    // 5. En parallèle : estimation OpenFoodFacts / IA (proposition non bloquante)
    const knownWeight =
      item.unitWeight && item.unitWeightType
        ? { amount: item.unitWeight, unit: item.unitWeightType }
        : null;

    setLoadingSuggestion(true);
    const result = await estimateUnitConversion({
      productName: item.name,
      currentQty: prevQty,
      fromUnit: prevUnit,
      toUnit: newUnitId,
      knownUnitWeight: knownWeight,
    });
    setLoadingSuggestion(false);

    if (result && result.convertedQty > 0) {
      const suggestedClean = roundQuantity(result.convertedQty);
      if (knownWeight && !isCountSwap && !isMassVolumeSwap) {
        applyNewTarget(suggestedClean);
      } else if (suggestedClean !== roundQuantity(immediateTarget)) {
        setSuggestion({
          convertedQty: suggestedClean,
          unitBaseAmount: result.unitBaseAmount,
          prevQty,
          prevUnit,
          toUnit: newUnitId,
          source: result.source,
        });
      }
    }
  };

  const adjustTargetQty = (direction) => {
    const next = roundQuantity(targetQty + direction * step);
    if (next >= unitCfg.min) {
      applyNewTarget(next);
    }
  };

  const handleManualTargetInput = (text) => {
    setQtyText(text);
    const parsed = parseFloat(text.replace(',', '.'));
    if (!isNaN(parsed) && parsed > 0) {
      applyNewTarget(parsed);
    }
  };

  const isAll = pickedQty >= targetQty;
  const isNone = pickedQty === 0;
  const shortUnit = getUnitShortLabel(unit, language);
  const unitSuffix = unit !== 'p' ? ` ${shortUnit}` : '';
  const remaining = roundQuantity(Math.max(0, targetQty - pickedQty));

  const parsedLiveQty = parseFloat(String(qtyText || '').replace(',', '.'));
  const displayQtyForLabel =
    !isNaN(parsedLiveQty) && parsedLiveQty > 0 ? parsedLiveQty : targetQty;

  const quickPresets = QUICK_PRESETS_BY_UNIT[unit] || null;

  return (
    <Modal visible={!!item} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{item.name}</Text>

          {/* 1. Unit selection */}
          <Text style={styles.sectionLabel}>{t(language, 'unitSectionLabel')}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.unitsRow}
          >
            {UNIT_OPTIONS.map((u) => {
              const selected = unit === u.id;
              return (
                <TouchableOpacity
                  key={u.id}
                  style={[styles.unitChip, selected && styles.unitChipActive]}
                  onPress={() => handleSelectUnit(u.id)}
                >
                  <Text
                    style={[
                      styles.unitChipText,
                      selected && styles.unitChipTextActive,
                    ]}
                  >
                    {getUnitShortLabel(u.id, language)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Non-blocking OpenFoodFacts / AI packaging suggestion pill */}
          {loadingSuggestion && (
            <View style={styles.suggestionLoadingRow}>
              <ActivityIndicator size="small" color="#4338CA" />
              <Text style={styles.suggestionLoadingText}>
                {t(language, 'estimatingPackaging')}
              </Text>
            </View>
          )}

          {suggestion && !loadingSuggestion && (
            <TouchableOpacity
              style={styles.suggestionPill}
              activeOpacity={0.75}
              onPress={() => {
                applyNewTarget(suggestion.convertedQty);
                setSuggestion(null);
              }}
            >
              <Ionicons name="sparkles" size={15} color="#4338CA" />
              <Text style={styles.suggestionText} numberOfLines={1}>
                {t(language, 'applySuggestion')}{' '}
                <Text style={{ fontWeight: 'bold' }}>
                  {suggestion.convertedQty}{' '}
                  {getUnitShortLabel(suggestion.toUnit, language)}
                </Text>
                {suggestion.unitBaseAmount
                  ? ` (${suggestion.prevQty} × ${suggestion.unitBaseAmount} ${getUnitShortLabel(
                      suggestion.toUnit,
                      language
                    )})`
                  : ''}{' '}
                • {suggestion.source}
              </Text>
            </TouchableOpacity>
          )}

          {/* 2. Requested quantity */}
          <Text style={styles.sectionLabel}>{t(language, 'requestedQtyLabel')}</Text>
          <View style={styles.targetQtyRow}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => adjustTargetQty(-1)}
            >
              <Ionicons name="remove" size={20} color="#0F172A" />
            </TouchableOpacity>

            <View style={styles.targetInputWrapper}>
              <TextInput
                style={styles.targetInput}
                keyboardType="decimal-pad"
                value={qtyText}
                onChangeText={handleManualTargetInput}
                selectTextOnFocus
              />
              <Text style={styles.targetUnitLabel} numberOfLines={1}>
                {getUnitFullLabel(unit, displayQtyForLabel, language)}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => adjustTargetQty(1)}
            >
              <Ionicons name="add" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>

          {/* Contextual quick preset pills */}
          {quickPresets && (
            <View style={styles.quickPresetsRow}>
              {quickPresets.map((preset) => (
                <TouchableOpacity
                  key={preset}
                  style={[
                    styles.presetChip,
                    targetQty === preset && styles.presetChipActive,
                  ]}
                  onPress={() => applyNewTarget(preset)}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      targetQty === preset && styles.presetChipTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {preset} {shortUnit}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* 3. Picked quantity in cart (Slider) */}
          <Text style={styles.sectionLabel}>{t(language, 'pickedQtyLabel')}</Text>
          <View style={styles.counterBox}>
            <Text
              style={[
                styles.counterBig,
                isAll && { color: '#10B981' },
                !isAll && !isNone && { color: '#D97706' },
              ]}
            >
              {pickedQty}{' '}
              <Text style={styles.counterTotal}>
                / {targetQty}
                {unitSuffix}
              </Text>
            </Text>
            <Text style={styles.counterStatus}>
              {isNone
                ? t(language, 'nothingPickedYet')
                : isAll
                ? t(language, 'allPickedStatus')
                : t(language, 'remainingToPick', {
                    remaining,
                    unit: unitSuffix,
                  })}
            </Text>
          </View>

          <View style={styles.sliderWrapper}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={targetQty}
              step={step}
              value={pickedQty}
              onValueChange={(val) => setPickedQty(roundQuantity(val))}
              minimumTrackTintColor={isAll ? '#10B981' : '#F59E0B'}
              maximumTrackTintColor="#E2E8F0"
              thumbTintColor={isAll ? '#059669' : '#0F172A'}
            />
            <View style={styles.sliderLabels}>
              <Text style={styles.sliderBoundText}>0{unitSuffix}</Text>
              <Text style={styles.sliderBoundText}>
                {targetQty}
                {unitSuffix}
              </Text>
            </View>
          </View>

          {/* One-tap quick shortcuts */}
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickBtnSecondary}
              onPress={() => onConfirm(item, 0, targetQty, unit)}
            >
              <Text style={styles.quickBtnSecondaryText}>
                {t(language, 'noneQuickBtn')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickBtnAll}
              onPress={() => onConfirm(item, targetQty, targetQty, unit)}
            >
              <Text style={styles.quickBtnAllText}>
                {t(language, 'allQuickBtn', {
                  picked: targetQty,
                  total: targetQty,
                  unit: unitSuffix,
                })}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerBtns}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => onConfirm(item, pickedQty, targetQty, unit)}
            >
              <Text style={styles.confirmBtnText}>{t(language, 'confirm')}</Text>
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
    padding: 18,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F172A',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
    marginTop: 4,
  },
  unitsRow: {
    gap: 6,
    paddingBottom: 6,
  },
  unitChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unitChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  unitChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  unitChipTextActive: {
    color: '#FFFFFF',
  },
  suggestionLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  suggestionLoadingText: {
    fontSize: 12,
    color: '#4338CA',
    fontStyle: 'italic',
  },
  suggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 4,
    marginBottom: 4,
    gap: 6,
  },
  suggestionText: {
    flex: 1,
    fontSize: 12,
    color: '#3730A3',
  },
  targetQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 5,
    marginBottom: 8,
  },
  stepBtn: {
    width: 40,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 1,
  },
  targetInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  targetInput: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F172A',
    minWidth: 46,
    textAlign: 'center',
    paddingVertical: 2,
    borderBottomWidth: 1.5,
    borderBottomColor: '#CBD5E1',
  },
  targetUnitLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    flexShrink: 1,
  },
  quickPresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  presetChip: {
    flexGrow: 1,
    flexBasis: '22%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  presetChipTextActive: {
    color: '#FFFFFF',
  },
  counterBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 6,
  },
  counterBig: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  counterTotal: {
    fontSize: 17,
    fontWeight: '600',
    color: '#94A3B8',
  },
  counterStatus: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  sliderWrapper: {
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: -4,
  },
  sliderBoundText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  quickBtnSecondary: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  quickBtnSecondaryText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 13,
  },
  quickBtnAll: {
    flex: 1,
    backgroundColor: '#DCFCE7',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  quickBtnAllText: {
    color: '#166534',
    fontWeight: '700',
    fontSize: 13,
  },
  footerBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  cancelBtnText: {
    color: '#64748B',
    fontWeight: '600',
  },
  confirmBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});