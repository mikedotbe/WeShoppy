import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LIST_COLORS, getContrastTextColor } from '../constants/colors';
import { detectStoreFromListName } from '../constants/stores';
import { t } from '../i18n/translations';
import StoreDropdownPicker from './StoreDropdownPicker';

const normalizeTagKey = (name) => String(name || '').trim().toLowerCase();

export default function ManageListModal({
  visible,
  language = 'en',
  isListAdmin = false,
  isListOwner = false,
  activeListId,
  orderedLists = [],
  renameListInput,
  onChangeRenameListInput,
  editListStore,
  onSelectStore,
  availableTags = [],
  selectedTags = [],
  onChangeSelectedTags,
  tagColors = {},
  editListColor,
  onSelectColor,
  listColorLabel,
  onMoveList,
  onClose,
  onSave,
  onDeleteList,
  onLeaveList,
}) {
  const [newTagText, setNewTagText] = useState('');

  const activeIdx = orderedLists.findIndex((l) => l.id === activeListId);
  const canMoveLeft = activeIdx > 0;
  const canMoveRight = activeIdx >= 0 && activeIdx < orderedLists.length - 1;

  const handleToggleTag = (tagName) => {
    if (!onChangeSelectedTags) return;
    const key = normalizeTagKey(tagName);
    const exists = selectedTags.some((tName) => normalizeTagKey(tName) === key);
    if (exists) {
      onChangeSelectedTags(
        selectedTags.filter((tName) => normalizeTagKey(tName) !== key)
      );
    } else {
      onChangeSelectedTags([...selectedTags, tagName]);
    }
  };

  const handleAddCustomTag = () => {
    const clean = newTagText.trim();
    if (!clean || !onChangeSelectedTags) return;
    const key = normalizeTagKey(clean);
    const exists = selectedTags.some((tName) => normalizeTagKey(tName) === key);
    if (!exists) {
      onChangeSelectedTags([...selectedTags, clean]);
    }
    setNewTagText('');
  };

  const mergedTagOptions = Array.from(
    new Map(
      [...availableTags, ...selectedTags].map((raw) => [
        normalizeTagKey(raw),
        String(raw || '').trim(),
      ])
    ).values()
  ).filter(Boolean);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{t(language, 'manageListTitle')}</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {isListAdmin ? (
              <>
                <TextInput
                  style={styles.authInput}
                  placeholder={t(language, 'listNamePlaceholder')}
                  placeholderTextColor="#94A3B8"
                  value={renameListInput}
                  onChangeText={(txt) => {
                    onChangeRenameListInput(txt);
                    const detected = detectStoreFromListName(txt);
                    if (detected) onSelectStore(detected);
                  }}
                />

                <StoreDropdownPicker
                  selectedStoreId={editListStore}
                  onSelectStore={onSelectStore}
                  currentListName={renameListInput}
                  language={language}
                  onAutoFillName={onChangeRenameListInput}
                />

                <Text style={styles.tagsSectionLabel}>{t(language, 'listTagsLabel')}</Text>
                <View style={styles.newTagRow}>
                  <TextInput
                    style={styles.newTagInput}
                    placeholder={t(language, 'newListTagPlaceholder')}
                    placeholderTextColor="#94A3B8"
                    value={newTagText}
                    onChangeText={setNewTagText}
                    onSubmitEditing={handleAddCustomTag}
                  />
                  <TouchableOpacity style={styles.addTagBtn} onPress={handleAddCustomTag}>
                    <Ionicons name="add" size={18} color="#FFFFFF" />
                    <Text style={styles.addTagBtnText}>{t(language, 'addTagBtn')}</Text>
                  </TouchableOpacity>
                </View>

                {mergedTagOptions.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.tagsScroll}
                    contentContainerStyle={styles.tagsScrollContent}
                  >
                    {mergedTagOptions.map((tagName) => {
                      const isSelected = selectedTags.some(
                        (tName) => normalizeTagKey(tName) === normalizeTagKey(tagName)
                      );
                      const tColor = tagColors?.[tagName] || '#4338CA';
                      return (
                        <TouchableOpacity
                          key={normalizeTagKey(tagName)}
                          style={[
                            styles.tagChip,
                            isSelected
                              ? { backgroundColor: tColor, borderColor: tColor }
                              : { borderColor: tColor },
                          ]}
                          onPress={() => handleToggleTag(tagName)}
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
                  </ScrollView>
                )}
              </>
            ) : (
              <Text style={styles.modalSub}>{t(language, 'memberManageHint')}</Text>
            )}

            {orderedLists.length > 1 && activeListId && (
              <View style={styles.reorderListRow}>
                <TouchableOpacity
                  style={[styles.reorderListBtn, !canMoveLeft && styles.reorderListBtnDisabled]}
                  disabled={!canMoveLeft}
                  onPress={() => onMoveList(activeListId, -1)}
                >
                  <Ionicons
                    name="arrow-back"
                    size={16}
                    color={canMoveLeft ? '#0F172A' : '#94A3B8'}
                  />
                  <Text style={[styles.reorderListText, !canMoveLeft && { color: '#94A3B8' }]}>
                    Gauche
                  </Text>
                </TouchableOpacity>

                <Text style={styles.reorderPositionText}>
                  {activeIdx + 1} / {orderedLists.length}
                </Text>

                <TouchableOpacity
                  style={[styles.reorderListBtn, !canMoveRight && styles.reorderListBtnDisabled]}
                  disabled={!canMoveRight}
                  onPress={() => onMoveList(activeListId, 1)}
                >
                  <Text style={[styles.reorderListText, !canMoveRight && { color: '#94A3B8' }]}>
                    Droite
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={canMoveRight ? '#0F172A' : '#94A3B8'}
                  />
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.colorPickerLabel}>{listColorLabel}</Text>
            <View style={styles.colorSwatchesGrid}>
              {[LIST_COLORS.slice(0, 8), LIST_COLORS.slice(8, 16)].map(
                (rowColors, rowIndex) => (
                  <View key={rowIndex} style={styles.colorSwatchesRow}>
                    {rowColors.map((hex) => {
                      const currentSelected = editListColor || '#0F172A';
                      const isSelected =
                        currentSelected.toLowerCase() === hex.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={hex}
                          style={[
                            styles.colorSwatch,
                            { backgroundColor: hex },
                            isSelected && styles.colorSwatchSelected,
                          ]}
                          onPress={() => onSelectColor(hex === '#0F172A' ? null : hex)}
                        >
                          {isSelected && (
                            <Ionicons
                              name="checkmark"
                              size={15}
                              color={getContrastTextColor(hex)}
                            />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )
              )}
            </View>
          </ScrollView>

          <View style={styles.modalBtnsRight}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmBtn} onPress={onSave}>
              <Text style={styles.confirmBtnText}>{t(language, 'save')}</Text>
            </TouchableOpacity>
          </View>

          {isListOwner ? (
            <TouchableOpacity style={styles.deleteListFullBtn} onPress={onDeleteList}>
              <Ionicons name="trash-outline" size={17} color="#EF4444" />
              <Text style={styles.deleteListBtnText}>
                {t(language, 'deleteThisList')}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.deleteListFullBtn} onPress={onLeaveList}>
              <Ionicons name="exit-outline" size={17} color="#EF4444" />
              <Text style={styles.deleteListBtnText}>
                {t(language, 'leaveThisList')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, maxHeight: '88%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0F172A', marginBottom: 10 },
  modalSub: { fontSize: 13, color: '#64748B', marginBottom: 10 },
  authInput: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  tagsSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 10,
    marginBottom: 6,
  },
  newTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  newTagInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    fontSize: 14,
    color: '#0F172A',
  },
  addTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    gap: 4,
  },
  addTagBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  tagsScroll: {
    marginBottom: 8,
  },
  tagsScrollContent: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  tagChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  reorderListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 12,
    gap: 8,
  },
  reorderListBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  reorderListBtnDisabled: { opacity: 0.45 },
  reorderListText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  reorderPositionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    minWidth: 36,
    textAlign: 'center',
  },
  colorPickerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 6,
    marginBottom: 8,
  },
  colorSwatchesGrid: { gap: 8, marginBottom: 12 },
  colorSwatchesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorSwatchSelected: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
  },
  modalBtnsRight: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelBtnText: { color: '#64748B', fontWeight: '600' },
  confirmBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  confirmBtnText: { color: '#FFFFFF', fontWeight: 'bold' },
  deleteListFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  deleteListBtnText: { color: '#EF4444', fontWeight: '600', fontSize: 14 },
});