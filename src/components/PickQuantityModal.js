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
  roundQuantity,
} from '../constants/units';
import {
  convertCompatibleUnits,
  estimateUnitConversion,
} from '../services/unitConversionService';
import { t } from '../i18n/translations';

const QUICK_GRAMS_ML = [100, 200, 250, 500];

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

    // 1. Instant exact mathematical conversion (kg <-> g, L <-> cl <-> ml)
    const exactCompatible = convertCompatibleUnits(prevQty, prevUnit, newUnitId);
    if (exactCompatible !== null) {
      applyNewTarget(exactCompatible);
      return;
    }

    // 2. Immediate clean default value (0 ms) so UI never blocks
    let fallbackDefault = newCfg.min;
    if (newUnitId === 'g' || newUnitId === 'ml') fallbackDefault = 250;
    else if (newUnitId === 'cl') fallbackDefault = 50;
    applyNewTarget(fallbackDefault);

    // 3. In parallel: estimate via OpenFoodFacts scanned net weight -> lookup -> AI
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
      if (knownWeight) {
        applyNewTarget(result.convertedQty);
      } else {
        setSuggestion({
          convertedQty: result.convertedQty,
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
  const unitSuffix = unit !== 'p' ? ` ${unit}` : '';
  const remaining = roundQuantity(Math.max(0, targetQty - pickedQty));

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
                    {u.id}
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
                  {suggestion.convertedQty} {suggestion.toUnit}
                </Text>
                {suggestion.unitBaseAmount
                  ? ` (${suggestion.prevQty} × ${suggestion.unitBaseAmount} ${suggestion.toUnit})`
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
              <Text style={styles.targetUnitLabel}>{unit}</Text>
            </View>

            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => adjustTargetQty(1)}
            >
              <Ionicons name="add" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>

          {/* Quick preset pills when g or ml is selected */}
          {(unit === 'g' || unit === 'ml') && (
            <View style={styles.quickPresetsRow}>
              {QUICK_GRAMS_ML.map((preset) => (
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
                  >
                    {preset} {unit}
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
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  targetInput: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F172A',
    minWidth: 50,
    textAlign: 'center',
    paddingVertical: 2,
    borderBottomWidth: 1.5,
    borderBottomColor: '#CBD5E1',
  },
  targetUnitLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  quickPresetsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  presetChip: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 5,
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