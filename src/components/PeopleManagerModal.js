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

export default function PeopleManagerModal({
  visible,
  savedRecipients,
  recipientColors,
  items,
  onClose,
  onAddPerson,
  onRenamePerson,
  onChangePersonColor,
  onDeletePerson,
  onSelectPerson,
}) {
  const [newPersonInput, setNewPersonInput] = useState('');
  const [newPersonColor, setNewPersonColor] = useState(PERSON_COLOR_OPTIONS[1].hex);
  const [editingOldName, setEditingOldName] = useState(null);
  const [editingNewName, setEditingNewName] = useState('');

  // État de la liste déroulante de couleur : null | '__NEW__' | '__SELF__' | nomPersonne
  const [colorDropdownTarget, setColorDropdownTarget] = useState(null);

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
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Gestion des personnes</Text>
            <Text style={styles.sub}>Noms et couleurs enregistrés dans Firebase</Text>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              setEditingOldName(null);
              onClose();
            }}
          >
            <Ionicons name="close" size={24} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* Formulaire d'ajout avec liste déroulante de couleur */}
        <View style={styles.addSection}>
          <TextInput
            style={styles.input}
            placeholder="Nouveau nom (ex: Mme Dupont)..."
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
                {getColorLabel(newPersonColor)}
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
                Ajouter
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          data={savedRecipients}
          keyExtractor={(person) => person}
          contentContainerStyle={{ padding: 16 }}
          ListHeaderComponent={
            /* Carte fixe pour "Moi" permettant de choisir sa couleur */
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
                    <Text style={styles.personName}>Moi (mes articles)</Text>
                    <Text style={styles.personMeta}>
                      {selfCount} article(s) dans la liste active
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
                  Couleur : {getColorLabel(selfColor)}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#64748B" />
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item: person }) => {
            const isEditing = editingOldName === person;
            const count = items.filter((i) => i.recipient === person).length;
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
                            {count} article(s) dans la liste active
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

                    {/* Liste déroulante compacte de couleur */}
                    <TouchableOpacity
                      style={styles.cardDropdownTrigger}
                      onPress={() => setColorDropdownTarget(person)}
                    >
                      <View style={[styles.swatchBox, { backgroundColor: personColor }]} />
                      <Text style={styles.dropdownText}>
                        Couleur : {getColorLabel(personColor)}
                      </Text>
                      <Ionicons name="chevron-down" size={16} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />

        {/* Menu déroulant modal des couleurs */}
        <Modal visible={!!colorDropdownTarget} transparent animationType="fade">
          <TouchableOpacity
            style={styles.dropdownBackdrop}
            activeOpacity={1}
            onPress={() => setColorDropdownTarget(null)}
          >
            <View style={styles.dropdownMenuCard}>
              <Text style={styles.dropdownMenuTitle}>Choisir une couleur</Text>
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
                    <Text style={styles.dropdownOptionLabel}>{item.label}</Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          </TouchableOpacity>
        </Modal>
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
  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 28,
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