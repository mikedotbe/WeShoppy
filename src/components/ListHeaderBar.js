import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor } from '../constants/colors';
import { t } from '../i18n/translations';
import StoreLogo from './StoreLogo';

export default function ListHeaderBar({
  activeList,
  activeListId,
  activeListColor = '#0F172A',
  orderedLists = [],
  listColors = {},
  currentUserUid,
  isListOwner = false,
  isListAdmin = false,
  remainingCount = 0,
  checkedCount = 0,
  activeFilterLabel = null,
  language = 'fr',
  onSelectList,
  onLongPressList,
  onOpenManageActiveList,
  onOpenGlobalMenu,
  onOpenNewList,
}) {
  const headerTextColor = getContrastTextColor(activeListColor);
  const headerSubColor =
    headerTextColor === '#FFFFFF'
      ? 'rgba(255, 255, 255, 0.75)'
      : 'rgba(15, 23, 42, 0.72)';

  const getColorForList = (listId) => (listId && listColors[listId]) || '#0F172A';

  return (
    <>
      <View style={[styles.header, { backgroundColor: activeListColor }]}>
        <TouchableOpacity
          style={styles.headerTitleBlock}
          onPress={onOpenManageActiveList}
        >
          <View style={styles.headerTitleRow}>
            <StoreLogo storeId={activeList?.storeId} size={28} />
            <Text
              style={[styles.headerTitle, { color: headerTextColor }]}
              numberOfLines={1}
            >
              {activeList?.name || 'WeShoppy'}
            </Text>
            {activeList && !isListOwner && (
              <Ionicons
                name="people"
                size={18}
                color={headerTextColor === '#FFFFFF' ? '#34D399' : '#059669'}
              />
            )}
            {isListAdmin && (
              <Ionicons name="pencil" size={16} color={headerSubColor} />
            )}
          </View>
          <Text style={[styles.headerSubtitle, { color: headerSubColor }]}>
            {remainingCount} {t(language, 'remaining')} • {checkedCount}{' '}
            {t(language, 'picked')}
            {activeFilterLabel ? ` (${activeFilterLabel})` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.iconHeaderBtn,
            { backgroundColor: 'rgba(15, 23, 42, 0.28)' },
          ]}
          onPress={onOpenGlobalMenu}
        >
          <Ionicons name="menu-outline" size={24} color={headerTextColor} />
        </TouchableOpacity>
      </View>

      <View style={styles.listsBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={orderedLists}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => {
            const isActive = item.id === activeListId;
            const isInvited = Boolean(
              item.ownerUid && item.ownerUid !== currentUserUid
            );
            const itemColor = getColorForList(item.id);
            const isCustomColor = Boolean(listColors[item.id]);
            const activeChipTextColor = getContrastTextColor(itemColor);

            return (
              <TouchableOpacity
                style={[
                  styles.listChip,
                  isActive
                    ? { backgroundColor: itemColor }
                    : isCustomColor && { borderWidth: 1.5, borderColor: itemColor },
                ]}
                onPress={() => onSelectList?.(item.id)}
                onLongPress={() => onLongPressList?.(item)}
              >
                <StoreLogo storeId={item.storeId} size={18} />
                {isInvited && (
                  <Ionicons
                    name="people"
                    size={14}
                    color={
                      isActive
                        ? activeChipTextColor === '#FFFFFF'
                          ? '#34D399'
                          : '#059669'
                        : '#059669'
                    }
                  />
                )}
                <Text
                  style={[
                    styles.listChipText,
                    isActive && {
                      color: activeChipTextColor,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {item.name}
                  {item.memberUids?.length > 1
                    ? ` (${item.memberUids.length})`
                    : ''}
                </Text>
              </TouchableOpacity>
            );
          }}
          ListFooterComponent={
            <TouchableOpacity style={styles.newListChip} onPress={onOpenNewList}>
              <Ionicons name="add" size={18} color="#0F172A" />
              <Text style={styles.newListChipText}>{t(language, 'newList')}</Text>
            </TouchableOpacity>
          }
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleBlock: {
    flex: 1,
    paddingRight: 10,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  iconHeaderBtn: {
    backgroundColor: '#1E293B',
    padding: 9,
    borderRadius: 12,
  },
  listsBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  listChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
  },
  listChipText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 13,
  },
  newListChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  newListChipText: {
    color: '#0F172A',
    fontWeight: '600',
    fontSize: 13,
  },
});