import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isClassicList } from '../services/listService';
import StoreLogo from './StoreLogo';

export default function MoveItemModal({
  visible,
  item,
  lists = [],
  activeListId,
  listColors = {},
  moving = false,
  language = 'fr',
  onSelectTargetList,
  onClose,
}) {
  const targetLists = lists.filter(
    (l) => l.id !== activeListId && isClassicList(l)
  );

  const titleText =
    language === 'nl'
      ? 'Verplaats naar lijst'
      : language === 'en'
      ? 'Move to list'
      : 'Déplacer vers une liste';

  const cancelText =
    language === 'nl' ? 'Annuleren' : language === 'en' ? 'Cancel' : 'Annuler';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={moving ? undefined : onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.card}
          onPress={() => {}}
        >
          <View style={styles.header}>
            <Ionicons name="swap-horizontal" size={20} color="#2563EB" />
            <Text style={styles.title}>{titleText}</Text>
          </View>

          {!!item?.name && (
            <Text style={styles.itemSubtitle} numberOfLines={1}>
              {item.name}
            </Text>
          )}

          {moving ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color="#2563EB" />
            </View>
          ) : (
            <ScrollView style={styles.listContainer}>
              {targetLists.map((list) => {
                const dotColor = listColors?.[list.id] || '#2563EB';
                return (
                  <TouchableOpacity
                    key={list.id}
                    style={styles.listRow}
                    activeOpacity={0.7}
                    onPress={() => onSelectTargetList(list.id)}
                  >
                    <View style={[styles.colorDot, { backgroundColor: dotColor }]} />
                    {Boolean(list.storeId) && (
                      <StoreLogo storeId={list.storeId} size={22} />
                    )}
                    <Text style={styles.listName} numberOfLines={1}>
                      {list.name}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <TouchableOpacity
            style={styles.cancelBtn}
            disabled={moving}
            onPress={onClose}
          >
            <Text style={styles.cancelText}>{cancelText}</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 12,
  },
  loadingBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  listContainer: {
    maxHeight: 260,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    marginBottom: 8,
    gap: 10,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  listName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  cancelBtn: {
    marginTop: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
});