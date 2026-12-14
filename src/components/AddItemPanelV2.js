import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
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
import { t } from '../i18n/translations';

const normalizeTagKey = (name) =>
  String(name || '').trim().toLowerCase();

export default function AddItemPanelV2({
  language = 'fr',
  activeListColor = '#0F172A',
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
  const [noteOpen, setNoteOpen] = useState(Boolean(newItemNoteInput?.trim()));

  const accentColor = activeListColor || '#0F172A';
  const accentTextColor = getContrastTextColor(accentColor);

  useEffect(() => {
    if (!newItemNoteInput && !textInput) {
      setNoteOpen(false);
    }
  }, [newItemNoteInput, textInput]);

  const multiPasteItems = useMemo(
    () => parseMultiItemPaste(textInput),
    [textInput]
  );

  const liveParsed = useMemo(
    () => parseQuickQuantityAndUnit(textInput, selectedUnit),
    [textInput, selectedUnit]
  );

  const effectiveUnit = liveParsed.hasExplicitUnit
    ? liveParsed.unit
    : selectedUnit;
  const effectiveUnitCfg = getUnitConfig(effectiveUnit);
  const effectiveQty =
    selectedQuantity ?? liveParsed.quantity ?? effectiveUnitCfg.min;

  const showQtyBadge =
    multiPasteItems.length < 2 &&
    (liveParsed.hasExplicitQuantity ||
      (selectedQuantity !== null && selectedQuantity !== effectiveUnitCfg.min));

  const canSubmit = Boolean(textInput && textInput.trim());
  const hasNote = Boolean(newItemNoteInput && newItemNoteInput.trim());

  const handleStepQuantity = (dir) => {
    const next = roundQuantity(
      Math.max(effectiveUnitCfg.min, effectiveQty + dir * effectiveUnitCfg.step)
    );
    onChangeQuantity?.(next);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    await onAddManualItem?.();
    setNoteOpen(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  const handleSubmitMulti = async () => {
    if (multiPasteItems.length < 2) return;
    await onAddMultipleItems?.(multiPasteItems);
    setNoteOpen(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  return (
    <View style={[styles.panel, { borderColor: accentColor }]}>
      {/* Ligne 1 : Champ pleine largeur + badge ×N + scan intégré + bouton + + croix */}
      <View style={styles.topRow}>
        <View style={styles.inputWrapper}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder={
              selectedTag
                ? `${t(language, 'inputPlaceholder')} (${selectedTag})`
                : t(language, 'inputPlaceholder')
            }
            placeholderTextColor="#94A3B8"
            value={textInput}
            onChangeText={onChangeTextInput}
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
            style={styles.scanInsideBtn}
            onPress={onOpenScanner}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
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

      {/* Ligne 2 : Sélecteur [- 1 +] + Unités (surlignage auto en temps réel) */}
      <View style={styles.unitAndQtyRow}>
        <View
          style={[
            styles.qtyStepper,
            showQtyBadge && { borderColor: accentColor },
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