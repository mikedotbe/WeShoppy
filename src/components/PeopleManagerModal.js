import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  PERSON_COLOR_OPTIONS,
  getColorLabel,
  getContrastTextColor,
} from '../constants/colors';
import { t } from '../i18n/translations';

const normalizeKey = (name) => String(name || '').trim().toLowerCase();

export default function PeopleManagerModal({
  visible,
  savedRecipients,
  recipientColors,
  recipientsScope = 'global',
  items,
  language = 'en',
  onClose,
  onAddPerson,
  onRenamePerson,
  onChangePersonColor,
  onChangeRecipientsScope,
  onDeletePerson,
  onSelectPerson,
}) {
  const [newPersonInput, setNewPersonInput] = useState('');
  const [newPersonColor, setNewPersonColor] = useState(PERSON_COLOR_OPTIONS[1].hex);
  const [editingOldName, setEditingOldName] = useState(null);
  const [editingNewName, setEditingNewName] = useState('');

  // Color dropdown state: null | '__NEW__' | 'self' | personName
  const [colorDropdownTarget, setColorDropdownTarget] = useState(null);

  const getScopeLabel = (key, fallbackFr, fallbackNl, fallbackEn) => {
    const translated = t(language, key);
    if (translated && translated !== key) return translated;
    if (language === 'nl') return fallbackNl;
    if (language === 'en') return fallbackEn;
    return fallbackFr;
  };

  const handleAdd = async () => {
    const clean = newPersonInput.trim();
    if (!clean) return;
    await onAddPerson(clean, newPersonColor);
    setNewPersonInput('');
    const currentIdx = PERSON_COLOR_OPTIONS.findIndex((c) => c.hex === newPersonColor);
    const nextIdx = (currentIdx + 1) % PERSON_COLOR_OPTIONS.length;
    setNewPersonColor(PERSON_COLOR_OPTIONS[nextIdx].hex);
  };

  const handleSaveRename = async () => {
    const clean = editingNewName.trim();
    if (!clean || !editingOldName) return;
    await onRenamePerson(editingOldName, clean);
    setEditingOldName(null);
    setEditingNewName('');
  };

  const handlePickColorFromDropdown = async (hex) => {
    if (colorDropdownTarget === '__NEW__') {
      setNewPersonColor(hex);
    } else if (colorDropdownTarget) {
      await onChangePersonColor(colorDropdownTarget, hex);
    }
    setColorDropdownTarget(null);
  };

  const selfColor = recipientColors?.['self'] || '#0F172A';
  const selfCount = items.filter((i) => !i.recipient || !i.recipient.trim()).length;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{t(language, 'peopleManagerTitle')}</Text>
            <Text style={styles.sub}>{t(language, 'peopleManagerSub')}</Text>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              setEditingOldName(null);
              setColorDropdownTarget(null);
              onClose();
            }}
          >
            <Ionicons name="close" size={24} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* Scope toggle: Global vs Per list */}
        <View style={styles.scopeSection}>
          <Text style={styles.scopeLabel}>
            {getScopeLabel(
              'recipientsScopeLabel',
              'Destinataires',
              'Ontvangers',
              'Recipients'
            )}
          </Text>
          <View style={styles.scopeChipsRow}>
            {[
              {
                code: 'global',
                label: getScopeLabel(
                  'recipientsScopeGlobal',
                  'Toutes les listes',
                  'Alle lijsten',
                  'All lists'
                ),
              },
              {
                code: 'list',
                label: getScopeLabel(
                  'recipientsScopeList',
                  'Par liste',
                  'Per lijst',
                  'Per list'
                ),
              },
            ].map((opt) => {
              const isActive = recipientsScope === opt.code;
              return (
                <TouchableOpacity
                  key={opt.code}
                  style={[styles.scopeChip, isActive && styles.scopeChipActive]}
                  onPress={() => onChangeRecipientsScope?.(opt.code)}
                >
                  <Text
                    style={[
                      styles.scopeChipText,
                      isActive && styles.scopeChipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Add person form with color dropdown */}
        <View style={styles.addSection}>
          <TextInput
            style={styles.input}
            placeholder={t(language, 'newPersonPlaceholder')}
            placeholderTextColor="#94A3B8"
            value={newPersonInput}
            onChangeText={setNewPersonInput}
            onSubmitEditing={handleAdd}
          />

          <View style={styles.addControlsRow}>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setColorDropdownTarget('__NEW__')}
            >
              <View style={[styles.swatchBox, { backgroundColor: newPersonColor }]} />
              <Text style={styles.dropdownText} numberOfLines={1}>
                {getColorLabel(newPersonColor, language)}
              </Text>
              <Ionicons name="chevron-down" size={16} color="#64748B" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: newPersonColor }]}
              onPress={handleAdd}
            >
              <Ionicons
                name="person-add"
                size={18}
                color={getContrastTextColor(newPersonColor)}
              />
              <Text
                style={[
                  styles.confirmText,
                  { color: getContrastTextColor(newPersonColor) },
                ]}
              >
                {t(language, 'add')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          data={savedRecipients}
          keyExtractor={(person) => normalizeKey(person)}
          contentContainerStyle={{ padding: 16 }}
          ListHeaderComponent={
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <TouchableOpacity
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
                  onPress={() => {
                    onSelectPerson('');
                    onClose();
                  }}
                >
                  <View style={[styles.avatar, { backgroundColor: selfColor }]}>
                    <Ionicons
                      name="home"
                      size={20}
                      color={getContrastTextColor(selfColor)}
                    />
                  </View>
                  <View>
                    <Text style={styles.personName}>{t(language, 'myItems')}</Text>
                    <Text style={styles.personMeta}>
                      {t(language, 'itemsCountInList', { count: selfCount })}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.cardDropdownTrigger}
                onPress={() => setColorDropdownTarget('self')}
              >
                <View style={[styles.swatchBox, { backgroundColor: selfColor }]} />
                <Text style={styles.dropdownText}>
                  {t(language, 'colorLabel', { color: getColorLabel(selfColor, language) })}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#64748B" />
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item: person }) => {
            const isEditing = editingOldName === person;
            const personKey = normalizeKey(person);
            const count = items.filter((i) => normalizeKey(i.recipient) === personKey).length;
            const personColor = recipientColors?.[person] || '#4338CA';
            const contrastText = getContrastTextColor(personColor);

            return (
              <View style={styles.card}>
                {isEditing ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, height: 42, marginBottom: 0 }]}
                      value={editingNewName}
                      onChangeText={setEditingNewName}
                      autoFocus
                    />
                    <TouchableOpacity style={styles.saveSmallBtn} onPress={handleSaveRename}>
                      <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.cancelSmallBtn}
                      onPress={() => setEditingOldName(null)}
                    >
                      <Ionicons name="close" size={20} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    <View style={styles.cardTopRow}>
                      <TouchableOpacity
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
                        onPress={() => {
                          onSelectPerson(person);
                          onClose();
                        }}
                      >
                        <View style={[styles.avatar, { backgroundColor: personColor }]}>
                          <Ionicons name="person" size={20} color={contrastText} />
                        </View>
                        <View>
                          <Text style={styles.personName}>{person}</Text>
                          <Text style={styles.personMeta}>
                            {t(language, 'itemsCountInList', { count })}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          style={styles.actionIcon}
                          onPress={() => {
                            setEditingOldName(person);
                            setEditingNewName(person);
                          }}
                        >
                          <Ionicons name="pencil-outline" size={19} color="#0F172A" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionIcon}
                          onPress={() => onDeletePerson(person)}
                        >
                          <Ionicons name="trash-outline" size={19} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.cardDropdownTrigger}
                      onPress={() => setColorDropdownTarget(person)}
                    >
                      <View style={[styles.swatchBox, { backgroundColor: personColor }]} />
                      <Text style={styles.dropdownText}>
                        {t(language, 'colorLabel', { color: getColorLabel(personColor, language) })}
                      </Text>
                      <Ionicons name="chevron-down" size={16} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />

        {/* Inline color picker overlay (avoids nested Modal issues) */}
        {Boolean(colorDropdownTarget) && (
          <View style={styles.dropdownOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setColorDropdownTarget(null)}
            />
            <View style={styles.dropdownMenuCard}>
              <Text style={styles.dropdownMenuTitle}>
                {t(language, 'chooseColorTitle')}
              </Text>
              <FlatList
                data={PERSON_COLOR_OPTIONS}
                keyExtractor={(item) => item.hex}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.dropdownOption}
                    onPress={() => handlePickColorFromDropdown(item.hex)}
                  >
                    <View
                      style={[styles.optionColorPreview, { backgroundColor: item.hex }]}
                    >
                      <Text
                        style={{
                          color: getContrastTextColor(item.hex),
                          fontSize: 11,
                          fontWeight: 'bold',
                        }}
                      >
                        Aa
                      </Text>
                    </View>
                    <Text style={styles.dropdownOptionLabel}>
                      {item.labels?.[language] || item.labels?.en}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: 'bold', color: '#0F172A' },
  sub: { fontSize: 13, color: '#64748B', marginTop: 2 },
  closeBtn: { backgroundColor: '#F1F5F9', padding: 8, borderRadius: 20 },
  scopeSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  scopeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  scopeChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scopeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  scopeChipActive: {
    backgroundColor: '#0F172A',
  },
  scopeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  scopeChipTextActive: {
    color: '#FFFFFF',
  },
  addSection: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 10,
  },
  addControlsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dropdownTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  swatchBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  dropdownText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    gap: 6,
  },
  confirmText: { fontWeight: 'bold', fontSize: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  personName: { fontSize: 16, fontWeight: 'bold', color: '#0F172A' },
  personMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  actionIcon: { backgroundColor: '#F1F5F9', padding: 9, borderRadius: 10 },
  cardDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
    gap: 8,
  },
  saveSmallBtn: {
    backgroundColor: '#10B981',
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelSmallBtn: {
    backgroundColor: '#F1F5F9',
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dropdownOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 28,
    zIndex: 50,
  },
  dropdownMenuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    maxHeight: '70%',
  },
  dropdownMenuTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#0F172A',
    marginBottom: 10,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  optionColorPreview: {
    width: 32,
    height: 26,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dropdownOptionLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1E293B',
  },
});