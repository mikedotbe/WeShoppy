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
import {
  CARREFOUR_COUNTRY_OPTIONS,
  detectStoreFromListName,
  getCarrefourCountry,
  getStoreDomainType,
  getStoreDefaultSecondaryTypes,
  isCarrefourStoreId,
  isStoreDomainLocked,
  getDomainTypeConfig,
  getListSelectableDomainTypes,
} from '../constants/stores';
import { isBofrostStoreId } from '../services/listService';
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
  newListPrimaryType = null,
  onSelectPrimaryType,
  newListSecondaryTypes = [],
  onChangeSecondaryTypes,
  availableTags = [],
  selectedTags = [],
  onChangeSelectedTags,
  tagColors = {},
  onClose,
  onCreateList,
}) {
  const [newTagText, setNewTagText] = useState('');

  const bofrostSelected = isBofrostStoreId(newListStore);
  const carrefourSelected = isCarrefourStoreId(newListStore);
  const activeCarrefourCountry = getCarrefourCountry(newListStore) || 'BE';
  const storeDomainsLocked = isStoreDomainLocked(newListStore);
  const storeDefaultSecondaries = getStoreDefaultSecondaryTypes(newListStore);
  const storePrimaryType = getStoreDomainType(newListStore);
  const effectivePrimaryType = storePrimaryType || newListPrimaryType || null;
  const primaryTypeCfg = getDomainTypeConfig(effectivePrimaryType);
  const selectableDomains = getListSelectableDomainTypes();
  const lockedSecondaryLabels = storeDefaultSecondaries
    .map((id) => getDomainTypeConfig(id))
    .filter(Boolean)
    .map((cfg) => t(language, cfg.labelKey));

  const handleToggleSecondaryType = (typeId) => {
    if (!onChangeSecondaryTypes) return;
    const exists = newListSecondaryTypes.includes(typeId);
    if (exists) {
      onChangeSecondaryTypes(newListSecondaryTypes.filter((id) => id !== typeId));
    } else {
      onChangeSecondaryTypes([...newListSecondaryTypes, typeId]);
    }
  };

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
          <ScrollView showsVerticalScrollIndicator={false}>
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

            {carrefourSelected && (
              <View style={styles.countryBox}>
                <Text style={styles.countryLabel}>
                  {t(language, 'carrefourCountryLabel')}
                </Text>
                <View style={styles.countryRow}>
                  {CARREFOUR_COUNTRY_OPTIONS.map((opt) => {
                    const isSelected = opt.id === activeCarrefourCountry;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[
                          styles.countryChip,
                          isSelected && styles.countryChipActive,
                        ]}
                        onPress={() => onSelectStore?.(opt.storeId)}
                      >
                        <Text
                          style={[
                            styles.countryChipText,
                            isSelected && styles.countryChipTextActive,
                          ]}
                        >
                          {opt.shortLabel} · {t(language, opt.labelKey)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {!bofrostSelected && (
              <View style={styles.domainSection}>
                {storePrimaryType && primaryTypeCfg ? (
                  <Text style={styles.domainAutoHint}>
                    {t(language, 'listPrimaryTypeAutoHint', {
                      type:
                        storeDomainsLocked && lockedSecondaryLabels.length > 0
                          ? `${t(language, primaryTypeCfg.labelKey)} + ${lockedSecondaryLabels.join(', ')}`
                          : t(language, primaryTypeCfg.labelKey),
                    })}
                  </Text>
                ) : (
                  <>
                    <Text style={styles.tagsSectionLabel}>
                      {t(language, 'listPrimaryTypeLabel')}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.tagsScroll}
                      contentContainerStyle={styles.tagsScrollContent}
                    >
                      <TouchableOpacity
                        style={[
                          styles.domainChip,
                          !newListPrimaryType && styles.domainChipActive,
                        ]}
                        onPress={() => onSelectPrimaryType?.(null)}
                      >
                        <Text
                          style={[
                            styles.domainChipText,
                            !newListPrimaryType && styles.domainChipTextActive,
                          ]}
                        >
                          {t(language, 'listPrimaryTypeNone')}
                        </Text>
                      </TouchableOpacity>
                      {selectableDomains.map((dom) => {
                        const active = newListPrimaryType === dom.id;
                        return (
                          <TouchableOpacity
                            key={dom.id}
                            style={[
                              styles.domainChip,
                              active && styles.domainChipActive,
                            ]}
                            onPress={() => {
                              onSelectPrimaryType?.(active ? null : dom.id);
                              if (!active && onChangeSecondaryTypes) {
                                onChangeSecondaryTypes(
                                  newListSecondaryTypes.filter((id) => id !== dom.id)
                                );
                              }
                            }}
                          >
                            <Text
                              style={[
                                styles.domainChipText,
                                active && styles.domainChipTextActive,
                              ]}
                            >
                              {t(language, dom.labelKey)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}

                {!storeDomainsLocked && (
                  <>
                    <Text style={styles.tagsSectionLabel}>
                      {t(language, 'listSecondaryTypesLabel')}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.tagsScroll}
                      contentContainerStyle={styles.tagsScrollContent}
                    >
                      {selectableDomains
                        .filter((dom) => dom.id !== effectivePrimaryType)
                        .map((dom) => {
                          const active = newListSecondaryTypes.includes(dom.id);
                          return (
                            <TouchableOpacity
                              key={dom.id}
                              style={[
                                styles.domainChip,
                                active && styles.domainSecondaryActive,
                              ]}
                              onPress={() => handleToggleSecondaryType(dom.id)}
                            >
                              <Text
                                style={[
                                  styles.domainChipText,
                                  active && styles.domainChipTextActive,
                                ]}
                              >
                                {t(language, dom.labelKey)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                    </ScrollView>
                  </>
                )}
              </View>
            )}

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
          </ScrollView>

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
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, maxHeight: '88%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0F172A', marginBottom: 10 },
  countryBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  countryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#004E9E',
    marginBottom: 8,
  },
  countryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  countryChipActive: {
    backgroundColor: '#004E9E',
    borderColor: '#004E9E',
  },
  countryChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  countryChipTextActive: {
    color: '#FFFFFF',
  },
  domainSection: { marginBottom: 4 },
  domainAutoHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F766E',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 4,
  },
  domainChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  domainChipActive: {
    backgroundColor: '#113127',
    borderColor: '#113127',
  },
  domainSecondaryActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  domainChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  domainChipTextActive: {
    color: '#FFFFFF',
  },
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