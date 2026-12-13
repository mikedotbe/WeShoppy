import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor } from '../constants/colors';
import { normalizeTagKey } from '../services/listService';
import { t } from '../i18n/translations';

export default function TagFilterBar({
  visible = true,
  items = [],
  allTags = [],
  tagFilter = null,
  selfColor = '#0F172A',
  getColorForTag,
  groupMode = 'category',
  language = 'fr',
  onToggleTagFilter,
  onChangeGroupMode,
}) {
  if (!visible) return null;

  const selfCount = items.filter((i) => !i.tag || !i.tag.trim()).length;

  return (
    <>
      <View style={styles.filterBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBarContent}
        >
          <Ionicons
            name="filter-outline"
            size={15}
            color="#64748B"
            style={{ marginRight: 4 }}
          />
          <TouchableOpacity
            style={[
              styles.filterChip,
              tagFilter === '__SELF__'
                ? { backgroundColor: selfColor, borderColor: selfColor }
                : { borderColor: selfColor, borderWidth: 1.5 },
            ]}
            onPress={() => onToggleTagFilter?.('__SELF__')}
          >
            <View style={styles.filterChipInner}>
              {tagFilter !== '__SELF__' && (
                <View style={[styles.filterDot, { backgroundColor: selfColor }]} />
              )}
              <Text
                style={[
                  styles.filterChipText,
                  tagFilter === '__SELF__' && {
                    color: getContrastTextColor(selfColor),
                    fontWeight: '700',
                  },
                ]}
              >
                {t(language, 'me')} ({selfCount})
              </Text>
            </View>
          </TouchableOpacity>

          {allTags.map((tagName) => {
            const tKey = normalizeTagKey(tagName);
            const count = items.filter(
              (i) => normalizeTagKey(i.tag) === tKey
            ).length;
            const isSelected =
              tagFilter &&
              tagFilter !== '__SELF__' &&
              normalizeTagKey(tagFilter) === tKey;
            const tColor = getColorForTag ? getColorForTag(tagName) : selfColor;

            return (
              <TouchableOpacity
                key={tKey}
                style={[
                  styles.filterChip,
                  isSelected
                    ? { backgroundColor: tColor, borderColor: tColor }
                    : { borderColor: tColor, borderWidth: 1.5 },
                ]}
                onPress={() => onToggleTagFilter?.(tagName)}
              >
                <View style={styles.filterChipInner}>
                  {!isSelected && (
                    <View style={[styles.filterDot, { backgroundColor: tColor }]} />
                  )}
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && {
                        color: getContrastTextColor(tColor),
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {tagName} ({count})
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.sortToggleBar}>
        <TouchableOpacity
          style={[
            styles.sortToggleBtn,
            groupMode === 'category' && styles.sortToggleBtnActive,
          ]}
          onPress={() => onChangeGroupMode?.('category')}
        >
          <Ionicons
            name="grid-outline"
            size={15}
            color={groupMode === 'category' ? '#FFFFFF' : '#475569'}
          />
          <Text
            style={[
              styles.sortToggleText,
              groupMode === 'category' && styles.sortToggleTextActive,
            ]}
          >
            {t(language, 'byCategory')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.sortToggleBtn,
            groupMode === 'tag' && styles.sortToggleBtnActiveIndigo,
          ]}
          onPress={() => onChangeGroupMode?.('tag')}
        >
          <Ionicons
            name="pricetags-outline"
            size={15}
            color={groupMode === 'tag' ? '#FFFFFF' : '#475569'}
          />
          <Text
            style={[
              styles.sortToggleText,
              groupMode === 'tag' && styles.sortToggleTextActive,
            ]}
          >
            {t(language, 'byTag')}
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  filterBarContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterBarContent: {
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 6,
  },
  filterChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  sortToggleBar: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    marginHorizontal: 14,
    marginTop: 8,
    padding: 3,
    borderRadius: 12,
    gap: 4,
  },
  sortToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 9,
    gap: 6,
  },
  sortToggleBtnActive: {
    backgroundColor: '#0F172A',
  },
  sortToggleBtnActiveIndigo: {
    backgroundColor: '#4338CA',
  },
  sortToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  sortToggleTextActive: {
    color: '#FFFFFF',
  },
});