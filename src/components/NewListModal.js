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
import { getContrastTextColor } from '../constants/colors';
import { detectStoreFromListName } from '../constants/stores';
import { t } from '../i18n/translations';
import StoreDropdownPicker from './StoreDropdownPicker';

const normalizeTagKey = (name) => String(name || '').trim().toLowerCase();

export default function NewListModal({
  visible,
  language = 'en',
  newListName,
  onChangeNewListName,
  newListStore,
  onSelectStore,
  availableTags = [],
  selectedTags = [],
  onChangeSelectedTags,
  tagColors = {},
  onClose,
  onCreateList,
}) {
  const [newTagText, setNewTagText] = useState('');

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
          <Text style={styles.modalTitle}>{t(language, 'newListTitle')}</Text>
          <TextInput
            style={styles.authInput}
            placeholder={t(language, 'newListPlaceholder')}
            placeholderTextColor="#94A3B8"
            value={newListName}
            onChangeText={(txt) => {
              onChangeNewListName(txt);
              const detected = detectStoreFromListName(txt);
              if (detected) onSelectStore(detected);
            }}
          />

          <StoreDropdownPicker
            selectedStoreId={newListStore}
            onSelectStore={onSelectStore}
            currentListName={newListName}
            language={language}
            onAutoFillName={onChangeNewListName}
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

          <View style={styles.modalBtnsRight}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmBtn} onPress={onCreateList}>
              <Text style={styles.confirmBtnText}>{t(language, 'create')}</Text>
            </TouchableOpacity>
          </View>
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
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0F172A', marginBottom: 10 },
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
});