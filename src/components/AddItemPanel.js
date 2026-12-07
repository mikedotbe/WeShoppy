import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UNIT_OPTIONS } from '../constants/units';
import { getContrastTextColor } from '../constants/colors';
import { t } from '../i18n/translations';

const normalizeRecipientKey = (name) =>
  String(name || '').trim().toLowerCase();

export default function AddItemPanel({
  language = 'en',
  textInput,
  onChangeTextInput,
  selectedUnit,
  onSelectUnit,
  newItemNoteInput,
  onChangeNoteInput,
  selectedRecipient,
  onSelectRecipient,
  allRecipients = [],
  selfColor = '#0F172A',
  getColorForPerson,
  onAddManualItem,
  onOpenScanner,
  onOpenPeopleManager,
  onClose,
}) {
  return (
    <View style={styles.inputSection}>
      <View style={styles.inputSectionHeader}>
        <Text style={styles.inputSectionTitle}>{t(language, 'addItemTitle')}</Text>
        <TouchableOpacity style={styles.closeAddPanelBtn} onPress={onClose}>
          <Ionicons name="close" size={18} color="#065F46" />
          <Text style={styles.closeAddPanelText}>{t(language, 'close')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={
            selectedRecipient
              ? `${t(language, 'inputPlaceholder')} (${selectedRecipient})`
              : t(language, 'inputPlaceholder')
          }
          placeholderTextColor="#94A3B8"
          value={textInput}
          onChangeText={onChangeTextInput}
          onSubmitEditing={onAddManualItem}
          autoFocus
        />
        <TouchableOpacity style={styles.addBtn} onPress={onAddManualItem}>
          <Ionicons name="add" size={26} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.scanInlineBtn} onPress={onOpenScanner}>
          <Ionicons name="barcode-outline" size={22} color="#FFFFFF" />
          <Text style={styles.scanInlineBtnText}>Scan</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.unitBarContent}
      >
        <Text style={styles.recipientBarLabel}>{t(language, 'unit')}</Text>
        {UNIT_OPTIONS.map((u) => {
          const isSelected = selectedUnit === u.id;
          return (
            <TouchableOpacity
              key={u.id}
              style={[styles.unitChip, isSelected && styles.unitChipActive]}
              onPress={() => onSelectUnit(u.id)}
            >
              <Text
                style={[
                  styles.unitChipText,
                  isSelected && styles.unitChipTextActive,
                ]}
              >
                {u.id}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.noteInputRow}>
        <Ionicons name="chatbubble-ellipses-outline" size={16} color="#94A3B8" />
        <TextInput
          style={styles.noteInputInline}
          placeholder={t(language, 'notePlaceholder')}
          placeholderTextColor="#94A3B8"
          value={newItemNoteInput}
          onChangeText={onChangeNoteInput}
          onSubmitEditing={onAddManualItem}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.recipientBarContent}
      >
        <Text style={styles.recipientBarLabel}>{t(language, 'forWho')}</Text>
        <TouchableOpacity
          style={[
            styles.personChip,
            selectedRecipient === ''
              ? { backgroundColor: selfColor }
              : { borderWidth: 1.5, borderColor: selfColor },
          ]}
          onPress={() => onSelectRecipient('')}
        >
          <Text
            style={[
              styles.personChipText,
              selectedRecipient === '' && {
                color: getContrastTextColor(selfColor),
                fontWeight: 'bold',
              },
            ]}
          >
            {t(language, 'me')}
          </Text>
        </TouchableOpacity>

        {allRecipients.map((person) => {
          const pColor = getColorForPerson(person);
          const isSelected =
            normalizeRecipientKey(selectedRecipient) ===
            normalizeRecipientKey(person);
          return (
            <TouchableOpacity
              key={normalizeRecipientKey(person)}
              style={[
                styles.personChip,
                isSelected
                  ? { backgroundColor: pColor }
                  : { borderWidth: 1.5, borderColor: pColor },
              ]}
              onPress={() => onSelectRecipient(person)}
            >
              <Text
                style={[
                  styles.personChipText,
                  isSelected && {
                    color: getContrastTextColor(pColor),
                    fontWeight: 'bold',
                  },
                ]}
              >
                {person}
              </Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={styles.addPersonChip}
          onPress={onOpenPeopleManager}
        >
          <Ionicons name="settings-outline" size={13} color="#4338CA" />
          <Text style={styles.addPersonChipText}>{t(language, 'manage')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  inputSection: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
    paddingTop: 12,
    paddingBottom: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#10B981',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  inputSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 8,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  inputSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#065F46',
  },
  closeAddPanelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 3,
  },
  closeAddPanelText: { fontSize: 12, fontWeight: '600', color: '#065F46' },
  inputRow: { flexDirection: 'row', paddingHorizontal: 14, gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 15,
    color: '#0F172A',
  },
  addBtn: {
    backgroundColor: '#0F172A',
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanInlineBtn: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    gap: 4,
  },
  scanInlineBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  unitBarContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
    alignItems: 'center',
    gap: 6,
  },
  unitChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unitChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  unitChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  unitChipTextActive: {
    color: '#FFFFFF',
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginHorizontal: 14,
    marginTop: 8,
    paddingHorizontal: 12,
    height: 38,
    gap: 8,
  },
  noteInputInline: { flex: 1, fontSize: 13, color: '#0F172A' },
  recipientBarContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    alignItems: 'center',
    gap: 6,
  },
  recipientBarLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 2,
  },
  personChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  personChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  addPersonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    gap: 4,
  },
  addPersonChipText: { fontSize: 12, fontWeight: '600', color: '#4338CA' },
});