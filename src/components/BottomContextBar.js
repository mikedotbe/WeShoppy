import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor } from '../constants/colors';
import { t } from '../i18n/translations';

export default function BottomContextBar({
  activeListColor = '#0F172A',
  addPanelOpen = false,
  showCardButton = false,
  currentListHasCard = false,
  isSharedList = false,
  memberCount = 1,
  language = 'fr',
  onOpenAdd,
  onOpenCard,
  onOpenShare,
  onOpenManageList,
}) {
  const fabTextColor = getContrastTextColor(activeListColor);

  return (
    <>
      {!addPanelOpen && (
        <TouchableOpacity
          style={[styles.fabAddButton, { backgroundColor: activeListColor }]}
          activeOpacity={0.85}
          onPress={onOpenAdd}
        >
          <Ionicons name="add" size={22} color={fabTextColor} />
          <Text style={[styles.fabAddText, { color: fabTextColor }]}>
            {t(language, 'add')}
          </Text>
        </TouchableOpacity>
      )}

      <View style={[styles.bottomContextBar, { backgroundColor: activeListColor }]}>
        {showCardButton && (
          <TouchableOpacity
            style={[
              styles.bottomActionBtn,
              currentListHasCard && styles.bottomActionBtnCardActive,
            ]}
            onPress={onOpenCard}
          >
            <Ionicons
              name="barcode-outline"
              size={20}
              color={currentListHasCard ? '#FFFFFF' : '#34D399'}
            />
            <Text
              style={[
                styles.bottomActionText,
                currentListHasCard && { color: '#FFFFFF', fontWeight: 'bold' },
              ]}
            >
              {currentListHasCard ? t(language, 'card') : t(language, 'addCard')}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.bottomActionBtn} onPress={onOpenShare}>
          <Ionicons name="person-add-outline" size={20} color="#E2E8F0" />
          <Text style={styles.bottomActionText}>
            {t(language, 'share')}
            {isSharedList ? ` (${memberCount})` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.bottomIconOnlyBtn}
          onPress={onOpenManageList}
        >
          <Ionicons name="settings-outline" size={20} color="#E2E8F0" />
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fabAddButton: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 5,
    elevation: 6,
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  fabAddText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  bottomContextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 8,
  },
  bottomActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 6,
  },
  bottomIconOnlyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  bottomActionBtnCardActive: {
    backgroundColor: '#10B981',
  },
  bottomActionText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
});