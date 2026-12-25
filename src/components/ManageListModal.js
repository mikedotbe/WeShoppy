import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LIST_COLORS, getContrastTextColor } from '../constants/colors';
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
import { t } from '../i18n/translations';
import {
  BOFROST_PRESET_LIST,
  getBofrostPreset,
} from '../services/bofrostService';
import {
  DEFAULT_BOFROST_PRESET,
  isBofrostStoreId,
  clearAllItemsDoc,
} from '../services/listService';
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
  editListPrimaryType = null,
  onSelectPrimaryType,
  editListSecondaryTypes = [],
  onChangeSecondaryTypes,
  itemCount = 0,
  editListSitePresetId = DEFAULT_BOFROST_PRESET,
  onSelectSitePreset,
  editListShowTagSort = false,
  onToggleShowTagSort,
  onListCleared,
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
  const [clearingItems, setClearingItems] = useState(false);

  const activeIdx = orderedLists.findIndex((l) => l.id === activeListId);
  const activePersistedList = activeIdx >= 0 ? orderedLists[activeIdx] : null;
  const canMoveLeft = activeIdx > 0;
  const canMoveRight = activeIdx >= 0 && activeIdx < orderedLists.length - 1;

  const bofrostSelected = isBofrostStoreId(editListStore);
  const isBofrostLocked = bofrostSelected && itemCount > 0;
  const carrefourSelected = isCarrefourStoreId(editListStore);
  const persistedIsCarrefour = isCarrefourStoreId(activePersistedList?.storeId);
  const isCarrefourCountryLocked =
    persistedIsCarrefour && carrefourSelected && itemCount > 0;
  const activeCarrefourCountry = getCarrefourCountry(editListStore) || 'BE';
  const activeCarrefourCountryLabel = t(
    language,
    activeCarrefourCountry === 'FR'
      ? 'carrefourCountryFr'
      : 'carrefourCountryBe'
  );
  const activePreset = getBofrostPreset(editListSitePresetId);
  const storeDomainsLocked = isStoreDomainLocked(editListStore);
  const storeDefaultSecondaries = getStoreDefaultSecondaryTypes(editListStore);
  const storePrimaryType = getStoreDomainType(editListStore);
  const effectivePrimaryType = storePrimaryType || editListPrimaryType || null;
  const primaryTypeCfg = getDomainTypeConfig(effectivePrimaryType);
  const selectableDomains = getListSelectableDomainTypes();
  const lockedSecondaryLabels = storeDefaultSecondaries
    .map((id) => getDomainTypeConfig(id))
    .filter(Boolean)
    .map((cfg) => t(language, cfg.labelKey));

  const handleToggleSecondaryType = (typeId) => {
    if (!onChangeSecondaryTypes) return;
    const exists = editListSecondaryTypes.includes(typeId);
    if (exists) {
      onChangeSecondaryTypes(editListSecondaryTypes.filter((id) => id !== typeId));
    } else {
      onChangeSecondaryTypes([...editListSecondaryTypes, typeId]);
    }
  };

  const leftLabel =
    language === 'nl' ? 'Links' : language === 'en' ? 'Left' : 'Gauche';
  const rightLabel =
    language === 'nl' ? 'Rechts' : language === 'en' ? 'Right' : 'Droite';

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

  const handleNameChange = (txt) => {
    onChangeRenameListInput?.(txt);
    if (isBofrostLocked) return;
    const detected = detectStoreFromListName(txt);
    if (detected) {
      if (isCarrefourCountryLocked && isCarrefourStoreId(detected)) {
        return;
      }
      onSelectStore?.(detected);
      if (isBofrostStoreId(detected) && !editListSitePresetId) {
        onSelectSitePreset?.(DEFAULT_BOFROST_PRESET);
      }
    }
  };

  const handleStoreChange = (nextStoreId) => {
    if (isBofrostLocked) return;
    if (isCarrefourCountryLocked && isCarrefourStoreId(nextStoreId)) {
      return;
    }
    onSelectStore?.(nextStoreId);
    if (isBofrostStoreId(nextStoreId) && !editListSitePresetId) {
      onSelectSitePreset?.(DEFAULT_BOFROST_PRESET);
    }
  };

  const handleCarrefourCountryChange = (nextStoreId) => {
    if (isCarrefourCountryLocked || clearingItems) return;
    onSelectStore?.(nextStoreId);
  };

  const handlePresetChange = (nextPresetId) => {
    if (isBofrostLocked) return;
    onSelectSitePreset?.(nextPresetId);
  };

  const handleClearList = (mode = 'bofrost') => {
    if (!activeListId || clearingItems) return;

    const confirmKey =
      mode === 'carrefour'
        ? 'carrefourClearListConfirm'
        : 'bofrostClearListConfirm';

    Alert.alert(
      t(language, 'bofrostClearListBtn'),
      t(language, confirmKey, { count: itemCount }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'bofrostClearListBtn'),
          style: 'destructive',
          onPress: async () => {
            try {
              setClearingItems(true);
              await clearAllItemsDoc(activeListId);
              onListCleared?.();
            } catch (err) {
              Alert.alert(
                t(language, 'errorTitle'),
                err?.message || t(language, 'bofrostClearListError')
              );
            } finally {
              setClearingItems(false);
            }
          },
        },
      ]
    );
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
                  onChangeText={handleNameChange}
                />

                <View pointerEvents={isBofrostLocked ? 'none' : 'auto'}>
                  <View style={isBofrostLocked && styles.lockedBlock}>
                    <StoreDropdownPicker
                      selectedStoreId={editListStore}
                      onSelectStore={handleStoreChange}
                      currentListName={renameListInput}
                      language={language}
                      onAutoFillName={onChangeRenameListInput}
                    />
                  </View>
                </View>

                {carrefourSelected && (
                  <View style={styles.bofrostBox}>
                    <Text style={styles.bofrostLabel}>
                      {t(language, 'carrefourCountryLabel')}
                    </Text>
                    <View style={styles.presetGrid}>
                      {CARREFOUR_COUNTRY_OPTIONS.map((opt) => {
                        const isSelected = opt.id === activeCarrefourCountry;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            disabled={isCarrefourCountryLocked || clearingItems}
                            style={[
                              styles.presetChip,
                              isSelected && styles.presetChipActive,
                              isCarrefourCountryLocked && styles.lockedBlock,
                            ]}
                            onPress={() => handleCarrefourCountryChange(opt.storeId)}
                          >
                            <Text
                              style={[
                                styles.presetChipText,
                                isSelected && styles.presetChipTextActive,
                              ]}
                            >
                              {opt.shortLabel} · {t(language, opt.labelKey)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {isCarrefourCountryLocked && (
                      <View style={styles.lockCard}>
                        <Text style={styles.lockTitle}>
                          {t(
                            language,
                            itemCount === 1
                              ? 'carrefourLockedTitleSingle'
                              : 'carrefourLockedTitlePlural',
                            { count: itemCount }
                          )}
                        </Text>
                        <Text style={styles.lockDesc}>
                          {t(language, 'carrefourLockedDesc', {
                            label: `${activeCarrefourCountry} · ${activeCarrefourCountryLabel}`,
                          })}
                        </Text>
                        <TouchableOpacity
                          disabled={clearingItems}
                          style={styles.clearItemsBtn}
                          onPress={() => handleClearList('carrefour')}
                        >
                          {clearingItems ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.clearItemsBtnText}>
                              {t(language, 'bofrostClearListBtn')}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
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
                              !editListPrimaryType && styles.domainChipActive,
                            ]}
                            onPress={() => onSelectPrimaryType?.(null)}
                          >
                            <Text
                              style={[
                                styles.domainChipText,
                                !editListPrimaryType && styles.domainChipTextActive,
                              ]}
                            >
                              {t(language, 'listPrimaryTypeNone')}
                            </Text>
                          </TouchableOpacity>
                          {selectableDomains.map((dom) => {
                            const active = editListPrimaryType === dom.id;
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
                                      editListSecondaryTypes.filter((id) => id !== dom.id)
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
                              const active = editListSecondaryTypes.includes(dom.id);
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

                {bofrostSelected && (
                  <View style={styles.bofrostBox}>
                    <Text style={styles.bofrostLabel}>
                      {t(language, 'bofrostSiteLangLabel')}
                    </Text>
                    <View style={styles.presetGrid}>
                      {BOFROST_PRESET_LIST.map((preset) => {
                        const isSelected = preset.id === editListSitePresetId;
                        return (
                          <TouchableOpacity
                            key={preset.id}
                            disabled={isBofrostLocked || clearingItems}
                            style={[
                              styles.presetChip,
                              isSelected && styles.presetChipActive,
                              isBofrostLocked && styles.lockedBlock,
                            ]}
                            onPress={() => handlePresetChange(preset.id)}
                          >
                            <Text
                              style={[
                                styles.presetChipText,
                                isSelected && styles.presetChipTextActive,
                              ]}
                            >
                              {preset.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={styles.tagSortOptionRow}>
                      <View style={styles.tagSortTextCol}>
                        <Text style={styles.tagSortLabel}>
                          {t(language, 'bofrostShowTagsToggleLabel')}
                        </Text>
                        <Text style={styles.tagSortSub}>
                          {t(language, 'bofrostShowTagsToggleSub')}
                        </Text>
                      </View>
                      <Switch
                        value={Boolean(editListShowTagSort)}
                        onValueChange={(val) => onToggleShowTagSort?.(val)}
                        trackColor={{ false: '#CBD5E1', true: '#00A878' }}
                        thumbColor="#FFFFFF"
                      />
                    </View>

                    {isBofrostLocked && (
                      <View style={styles.lockCard}>
                        <Text style={styles.lockTitle}>
                          {t(
                            language,
                            itemCount === 1
                              ? 'bofrostLockedTitleSingle'
                              : 'bofrostLockedTitlePlural',
                            { count: itemCount }
                          )}
                        </Text>
                        <Text style={styles.lockDesc}>
                          {t(language, 'bofrostLockedDesc', {
                            label: activePreset.label,
                          })}
                        </Text>
                        <TouchableOpacity
                          disabled={clearingItems}
                          style={styles.clearItemsBtn}
                          onPress={() => handleClearList('bofrost')}
                        >
                          {clearingItems ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.clearItemsBtnText}>
                              {t(language, 'bofrostClearListBtn')}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}

                {(!bofrostSelected || Boolean(editListShowTagSort)) && (
                  <>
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
                    {leftLabel}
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
                    {rightLabel}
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
  lockedBlock: {
    opacity: 0.45,
  },
  domainSection: {
    marginBottom: 4,
  },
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
  bofrostBox: {
    marginTop: 10,
    marginBottom: 4,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bofrostLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  presetChipActive: {
    backgroundColor: '#00417A',
    borderColor: '#00417A',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  presetChipTextActive: {
    color: '#FFFFFF',
  },
  tagSortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 10,
  },
  tagSortTextCol: {
    flex: 1,
  },
  tagSortLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  tagSortSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  lockCard: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  lockTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  lockDesc: {
    fontSize: 11,
    color: '#7F1D1D',
    marginTop: 3,
    lineHeight: 16,
  },
  clearItemsBtn: {
    marginTop: 8,
    backgroundColor: '#EF4444',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearItemsBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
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