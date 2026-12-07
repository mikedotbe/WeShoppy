import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { detectStoreFromListName } from '../constants/stores';
import { t } from '../i18n/translations';
import StoreDropdownPicker from './StoreDropdownPicker';

export default function NewListModal({
  visible,
  language = 'en',
  newListName,
  onChangeNewListName,
  newListStore,
  onSelectStore,
  onClose,
  onCreateList,
}) {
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