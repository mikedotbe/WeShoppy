import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDate(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const parts = isoStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addDays(baseDate, days) {
  const copy = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function getDefaultTestTime() {
  const d = new Date(Date.now() + 2 * 60 * 1000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

const LABELS = {
  fr: {
    title: 'Prochain passage bofrost*',
    subtitle: 'Visible par tous les membres de la liste',
    quickShift: 'Raccourcis tournée',
    weeks: (n) => `+${n} sem.`,
    clear: 'Effacer la date',
    cancel: 'Annuler',
    save: 'Enregistrer',
    weekdays: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
    locale: 'fr-BE',
  },
  nl: {
    title: 'Volgende bofrost*-levering',
    subtitle: 'Zichtbaar voor alle leden van de lijst',
    quickShift: 'Snelkeuze ronde',
    weeks: (n) => `+${n} w.`,
    clear: 'Datum wissen',
    cancel: 'Annuleren',
    save: 'Opslaan',
    weekdays: ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'],
    locale: 'nl-BE',
  },
  en: {
    title: 'Next bofrost* delivery',
    subtitle: 'Visible to all list members',
    quickShift: 'Route shortcuts',
    weeks: (n) => `+${n} wk`,
    clear: 'Clear date',
    cancel: 'Cancel',
    save: 'Save',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    locale: 'en-BE',
  },
};

export default function BofrostDeliveryDateModal({
  visible,
  currentDateIso = null,
  language = 'fr',
  debugMode = false,
  onTestNotification = null,
  onScheduleAtTime = null,
  onInspectScheduled = null,
  onClose,
  onSaveDate,
}) {
  const copy = LABELS[language] || LABELS.fr;
  const [selectedIso, setSelectedIso] = useState(currentDateIso);
  const [debugTimeInput, setDebugTimeInput] = useState(getDefaultTestTime);
  const [viewMonth, setViewMonth] = useState(() => {
    const initial = parseIsoDate(currentDateIso) || new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });

  useEffect(() => {
    if (visible) {
      setSelectedIso(currentDateIso || null);
      setDebugTimeInput(getDefaultTestTime());
      const base = parseIsoDate(currentDateIso) || new Date();
      setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    }
  }, [visible, currentDateIso]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Lundi = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(new Date(year, month, day));
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewMonth]);

  const todayIso = toIsoDate(new Date());

  const monthLabel = viewMonth.toLocaleDateString(copy.locale, {
    month: 'long',
    year: 'numeric',
  });

  const handleQuickWeeks = (weeksCount) => {
    const anchor = parseIsoDate(selectedIso) || new Date();
    const nextDate = addDays(anchor, weeksCount * 7);
    setSelectedIso(toIsoDate(nextDate));
    setViewMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.subtitle}>{copy.subtitle}</Text>

          {/* Navigation mois */}
          <View style={styles.monthHeader}>
            <TouchableOpacity
              style={styles.navBtn}
              onPress={() =>
                setViewMonth(
                  new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1)
                )
              }
            >
              <Ionicons name="chevron-back" size={18} color="#0F172A" />
            </TouchableOpacity>

            <Text style={styles.monthTitle}>{monthLabel}</Text>

            <TouchableOpacity
              style={styles.navBtn}
              onPress={() =>
                setViewMonth(
                  new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1)
                )
              }
            >
              <Ionicons name="chevron-forward" size={18} color="#0F172A" />
            </TouchableOpacity>
          </View>

          {/* En-tête jours */}
          <View style={styles.weekRow}>
            {copy.weekdays.map((wd) => (
              <Text key={wd} style={styles.weekdayText}>
                {wd}
              </Text>
            ))}
          </View>

          {/* Grille calendrier */}
          <View style={styles.grid}>
            {calendarCells.map((cellDate, idx) => {
              if (!cellDate) {
                return (
                  <View key={`empty-${idx}`} style={styles.daySlot}>
                    <View style={styles.dayCell} />
                  </View>
                );
              }
              const cellIso = toIsoDate(cellDate);
              const isSelected = cellIso === selectedIso;
              const isToday = cellIso === todayIso;

              return (
                <View key={cellIso} style={styles.daySlot}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    style={[
                      styles.dayCell,
                      isToday && !isSelected && styles.dayCellToday,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => setSelectedIso(cellIso)}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isToday && !isSelected && styles.dayTextToday,
                        isSelected && styles.dayTextSelected,
                      ]}
                    >
                      {cellDate.getDate()}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          {/* Raccourcis tournée (+1, +2, +3, +4 semaines) */}
          <Text style={styles.quickLabel}>{copy.quickShift}</Text>
          <View style={styles.quickRow}>
            {[1, 2, 3, 4].map((w) => (
              <TouchableOpacity
                key={w}
                style={styles.quickChip}
                onPress={() => handleQuickWeeks(w)}
              >
                <Text style={styles.quickChipText}>{copy.weeks(w)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {selectedIso && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => setSelectedIso(null)}
            >
              <Ionicons name="trash-outline" size={14} color="#DC2626" />
              <Text style={styles.clearBtnText}>{copy.clear}</Text>
            </TouchableOpacity>
          )}

          {debugMode && (onTestNotification || onScheduleAtTime || onInspectScheduled) && (
            <View style={styles.debugBox}>
              <View style={styles.debugRow}>
                {onTestNotification && (
                  <TouchableOpacity
                    style={styles.debugBtn}
                    onPress={onTestNotification}
                  >
                    <Ionicons name="notifications-outline" size={14} color="#00417A" />
                    <Text style={styles.debugBtnText}>Tester (5 s)</Text>
                  </TouchableOpacity>
                )}

                {onInspectScheduled && (
                  <TouchableOpacity
                    style={styles.debugBtn}
                    onPress={onInspectScheduled}
                  >
                    <Ionicons name="list-outline" size={14} color="#00417A" />
                    <Text style={styles.debugBtnText}>Programmées</Text>
                  </TouchableOpacity>
                )}
              </View>

              {onScheduleAtTime && (
                <View style={styles.debugTimeRow}>
                  <TextInput
                    value={debugTimeInput}
                    onChangeText={setDebugTimeInput}
                    placeholder="18:00"
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                    style={styles.debugTimeInput}
                  />
                  <TouchableOpacity
                    style={styles.debugSmallBtn}
                    onPress={() => setDebugTimeInput(getDefaultTestTime())}
                  >
                    <Text style={styles.debugSmallBtnText}>+2 min</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.debugPrimaryBtn}
                    onPress={() => onScheduleAtTime(debugTimeInput, selectedIso)}
                  >
                    <Ionicons name="alarm-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.debugPrimaryBtnText}>
                      À {debugTimeInput || '--:--'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>{copy.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={() => {
                onSaveDate?.(selectedIso || null);
                onClose();
              }}
            >
              <Text style={styles.saveBtnText}>{copy.save}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
  },
  title: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#00417A',
    textTransform: 'capitalize',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekdayText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  daySlot: {
    width: '14.28%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  dayCell: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: '#00A878',
  },
  dayCellSelected: {
    backgroundColor: '#00417A',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'center',
    includeFontPadding: false,
  },
  dayTextToday: {
    color: '#00A878',
    fontWeight: '700',
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 10,
    marginBottom: 6,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickChip: {
    flex: 1,
    backgroundColor: '#E6F4F1',
    borderWidth: 1,
    borderColor: '#00A878',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007A57',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 10,
    paddingVertical: 6,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  debugBox: {
    marginTop: 10,
    gap: 8,
  },
  debugRow: {
    flexDirection: 'row',
    gap: 8,
  },
  debugBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  debugBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00417A',
  },
  debugTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debugTimeInput: {
    width: 68,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  debugSmallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  debugSmallBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  debugPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#00417A',
  },
  debugPrimaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  cancelBtnText: {
    color: '#64748B',
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: '#00417A',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});