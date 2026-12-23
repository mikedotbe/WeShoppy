import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getListSelectableStores, getStoreById } from '../constants/stores';
import StoreLogo from './StoreLogo';
import { t } from '../i18n/translations';

export default function StoreDropdownPicker({
  selectedStoreId,
  onSelectStore,
  currentListName = '',
  language = 'en',
  onAutoFillName,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Alphabetical sort A -> Z (locale-aware, case/accent-insensitive), excluding wallet-only entries (Xtra, DATS 24)
  const sortedStores = useMemo(() => {
    return [...getListSelectableStores()].sort((a, b) =>
      a.name.localeCompare(b.name, language, { sensitivity: 'base' })
    );
  }, [language]);

  // Multi-word partial & accent-insensitive search (e.g., "heijn" -> "Albert Heijn")
  const filteredStores = useMemo(() => {
    const normalize = (str) =>
      (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    const q = normalize(searchQuery);
    if (!q) return sortedStores;

    const terms = q.split(/\s+/);
    return sortedStores.filter((s) => {
      const searchable = normalize(
        `${s.name} ${(s.keywords || []).join(' ')} ${s.domain || ''}`
      );
      return terms.every((term) => searchable.includes(term));
    });
  }, [sortedStores, searchQuery]);

  const selectedStore = getStoreById(selectedStoreId);

  const handleChoose = (store) => {
    onSelectStore(store ? store.id : null);
    if (store && !currentListName.trim() && onAutoFillName) {
      onAutoFillName(store.name);
    }
    setDropdownOpen(false);
    setSearchQuery('');
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{t(language, 'storeOptionalLabel')}</Text>

      {/* Main dropdown trigger button */}
      <TouchableOpacity
        style={[
          styles.triggerBtn,
          selectedStore && { borderColor: selectedStore.color },
        ]}
        activeOpacity={0.75}
        onPress={() => setDropdownOpen((prev) => !prev)}
      >
        <View style={styles.triggerLeft}>
          {selectedStore ? (
            <>
              <StoreLogo storeId={selectedStore.id} size={22} />
              <Text style={styles.triggerTextSelected}>{selectedStore.name}</Text>
            </>
          ) : (
            <>
              <Ionicons name="storefront-outline" size={20} color="#64748B" />
              <Text style={styles.triggerTextPlaceholder}>
                {t(language, 'chooseStoreTrigger')}
              </Text>
            </>
          )}
        </View>

        <View style={styles.triggerRight}>
          {selectedStore && (
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => handleChoose(null)}
              style={styles.clearIconBtn}
            >
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
          <Ionicons
            name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
            size={20}
            color="#475569"
          />
        </View>
      </TouchableOpacity>

      {/* Vertical dropdown menu sorted A -> Z */}
      {dropdownOpen && (
        <View style={styles.dropdownBox}>
          <View style={styles.searchRow}>
            <Ionicons name="search-outline" size={16} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder={t(language, 'filterStoresPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            style={styles.listScroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {/* No store option */}
            <TouchableOpacity
              style={[
                styles.optionRow,
                !selectedStoreId && styles.optionRowSelected,
              ]}
              onPress={() => handleChoose(null)}
            >
              <View style={styles.optionLeft}>
                <Ionicons name="ban-outline" size={18} color="#64748B" />
                <Text style={styles.optionTextMuted}>
                  {t(language, 'noStoreOption')}
                </Text>
              </View>
              {!selectedStoreId && (
                <Ionicons name="checkmark" size={18} color="#10B981" />
              )}
            </TouchableOpacity>

            {filteredStores.map((store) => {
              const isSelected = selectedStoreId === store.id;
              return (
                <TouchableOpacity
                  key={store.id}
                  style={[
                    styles.optionRow,
                    isSelected && styles.optionRowSelected,
                  ]}
                  onPress={() => handleChoose(store)}
                >
                  <View style={styles.optionLeft}>
                    <StoreLogo storeId={store.id} size={22} />
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {store.name}
                    </Text>
                  </View>
                  {isSelected && (
                    <Ionicons name="checkmark" size={18} color="#10B981" />
                  )}
                </TouchableOpacity>
              );
            })}

            {filteredStores.length === 0 && (
              <Text style={styles.emptySearchText}>
                {t(language, 'noStoreFoundFor', { query: searchQuery })}
              </Text>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  triggerTextPlaceholder: {
    fontSize: 14,
    color: '#64748B',
  },
  triggerTextSelected: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  triggerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clearIconBtn: {
    padding: 2,
  },
  dropdownBox: {
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    overflow: 'hidden',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    height: 38,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  listScroll: {
    maxHeight: 200,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  optionRowSelected: {
    backgroundColor: '#ECFDF5',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionText: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '500',
  },
  optionTextSelected: {
    fontWeight: '700',
    color: '#065F46',
  },
  optionTextMuted: {
    fontSize: 14,
    color: '#64748B',
    fontStyle: 'italic',
  },
  emptySearchText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 13,
    paddingVertical: 14,
  },
});