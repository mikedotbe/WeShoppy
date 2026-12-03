import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Brightness from 'expo-brightness';
import QRCode from 'react-native-qrcode-svg';
import Barcode from '@kichiyaki/react-native-barcode-generator';
import { getStoreById } from '../constants/stores';
import StoreLogo from './StoreLogo';

// Normalise le type renvoyé par expo-camera vers les formats de barcode-generator
function normalizeBarcodeFormat(rawType) {
  if (!rawType) return 'CODE128';
  const t = String(rawType).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (t.includes('qr')) return 'QR';
  if (t === 'ean13') return 'EAN13';
  if (t === 'ean8') return 'EAN8';
  if (t === 'upca') return 'UPC';
  if (t === 'upce') return 'UPCE';
  if (t === 'code39') return 'CODE39';
  if (t === 'itf14' || t === 'itf') return 'ITF14';
  if (t === 'codabar') return 'codabar';
  return 'CODE128';
}

export default function LoyaltyCardModal({
  visible,
  storeId,
  isSharedList,
  activeCard, // { number, format } ou null
  personalCard, // { number, format } ou null (mémoire perso pour cette enseigne)
  scannedDraft, // { number, format } lorsqu'on vient de scanner
  onClearScannedDraft,
  onRequestScanCard,
  onSaveCard,
  onDeleteCard,
  onClose,
}) {
  const [editMode, setEditMode] = useState(false);
  const [manualNumber, setManualNumber] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('CODE128');
  const [renderFailed, setRenderFailed] = useState(false);
  const previousBrightnessRef = useRef(null);

  const store = getStoreById(storeId);

  // Augmente la luminosité au max quand une carte est affichée
  useEffect(() => {
    let active = true;
    const boostBrightness = async () => {
      if (visible && activeCard && !editMode) {
        try {
          const current = await Brightness.getBrightnessAsync();
          if (active) {
            previousBrightnessRef.current = current;
            await Brightness.setBrightnessAsync(1);
          }
        } catch (err) {}
      } else if (previousBrightnessRef.current !== null) {
        try {
          await Brightness.setBrightnessAsync(previousBrightnessRef.current);
          previousBrightnessRef.current = null;
        } catch (err) {}
      }
    };
    boostBrightness();

    return () => {
      active = false;
      if (previousBrightnessRef.current !== null) {
        Brightness.setBrightnessAsync(previousBrightnessRef.current).catch(() => {});
        previousBrightnessRef.current = null;
      }
    };
  }, [visible, activeCard, editMode]);

  // Synchronise le formulaire quand on ouvre ou quand un scan arrive
  useEffect(() => {
    setRenderFailed(false);
    if (scannedDraft?.number) {
      setManualNumber(scannedDraft.number);
      setSelectedFormat(normalizeBarcodeFormat(scannedDraft.format));
      setEditMode(true);
    } else if (activeCard) {
      setManualNumber(activeCard.number || '');
      setSelectedFormat(normalizeBarcodeFormat(activeCard.format));
      setEditMode(false);
    } else {
      setManualNumber('');
      setSelectedFormat('CODE128');
      setEditMode(true);
    }
  }, [visible, activeCard, scannedDraft]);

  if (!store) return null;

  const handleSave = () => {
    const cleanNum = manualNumber.trim();
    if (!cleanNum) {
      Alert.alert('Numéro manquant', 'Scanne la carte ou saisis son numéro.');
      return;
    }
    onSaveCard({
      number: cleanNum,
      format: selectedFormat || 'CODE128',
    });
    if (onClearScannedDraft) onClearScannedDraft();
    setEditMode(false);
  };

  const handleDelete = () => {
    Alert.alert(
      'Supprimer la carte',
      `Retirer la carte ${store.name} ${
        isSharedList ? 'de cette liste partagée' : 'de ton compte'
      } ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            onDeleteCard();
            if (onClearScannedDraft) onClearScannedDraft();
          },
        },
      ]
    );
  };

  const displayFormat = normalizeBarcodeFormat(activeCard?.format);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.cardContainer}>
          {/* Bandeau enseigne */}
          <View style={[styles.headerBanner, { backgroundColor: store.color }]}>
            <View style={styles.headerLeft}>
              <StoreLogo storeId={store.id} size={34} />
              <View>
                <Text style={styles.storeTitle}>{store.name}</Text>
                <View style={styles.scopeBadge}>
                  <Ionicons
                    name={isSharedList ? 'people' : 'lock-closed'}
                    size={11}
                    color="#FFFFFF"
                  />
                  <Text style={styles.scopeText}>
                    {isSharedList ? 'Carte partagée avec la liste' : 'Carte personnelle'}
                  </Text>
                </View>
              </View>
            </View>
            <TouchableOpacity style={styles.closeIconBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Corps : Affichage code-barres OU édition/scan */}
          {!editMode && activeCard ? (
            <View style={styles.barcodeDisplayBox}>
              <Text style={styles.brightnessHint}>
                <Ionicons name="sunny-outline" size={13} color="#059669" /> Luminosité
                maximale activée pour la caisse
              </Text>

              <View style={styles.codeWhiteBox}>
                {displayFormat === 'QR' ? (
                  <QRCode value={activeCard.number} size={190} />
                ) : (
                  <Barcode
                    value={activeCard.number}
                    format={renderFailed ? 'CODE128' : displayFormat}
                    width={2}
                    height={95}
                    maxWidth={250}
                    lineColor="#000000"
                    background="#FFFFFF"
                    onError={() => setRenderFailed(true)}
                  />
                )}
                <Text style={styles.cardNumberText}>{activeCard.number}</Text>
                <Text style={styles.formatTag}>Format : {displayFormat}</Text>
              </View>

              <View style={styles.displayActions}>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={() => setEditMode(true)}
                >
                  <Ionicons name="create-outline" size={16} color="#0F172A" />
                  <Text style={styles.secondaryActionText}>Modifier</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryActionBtn, { backgroundColor: '#FEE2E2' }]}
                  onPress={handleDelete}
                >
                  <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  <Text style={[styles.secondaryActionText, { color: '#DC2626' }]}>
                    Retirer
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.editBox}>
              <TouchableOpacity
                style={styles.scanBigBtn}
                onPress={onRequestScanCard}
              >
                <Ionicons name="barcode-outline" size={24} color="#FFFFFF" />
                <Text style={styles.scanBigBtnText}>
                  Scanner le code-barres de la carte
                </Text>
              </TouchableOpacity>

              {/* Si liste partagée et que l'utilisateur a déjà une carte perso pour cette enseigne */}
              {isSharedList && personalCard?.number && (
                <TouchableOpacity
                  style={styles.importPersonalBtn}
                  onPress={() => {
                    onSaveCard({
                      number: personalCard.number,
                      format: normalizeBarcodeFormat(personalCard.format),
                    });
                    setEditMode(false);
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#4338CA" />
                  <Text style={styles.importPersonalText}>
                    Utiliser ma carte perso ({personalCard.number})
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={styles.inputLabel}>
                Ou saisir le numéro manuellement :
              </Text>
              <TextInput
                style={styles.numberInput}
                placeholder="Ex: 2600123456789"
                placeholderTextColor="#94A3B8"
                value={manualNumber}
                onChangeText={setManualNumber}
                autoCapitalize="characters"
              />

              <Text style={styles.inputLabel}>
                Format mémorisé : <Text style={{ color: '#0F172A' }}>{selectedFormat}</Text>
              </Text>
              <View style={styles.formatRow}>
                {['CODE128', 'EAN13', 'EAN8', 'QR'].map((fmt) => (
                  <TouchableOpacity
                    key={fmt}
                    style={[
                      styles.formatChip,
                      selectedFormat === fmt && styles.formatChipActive,
                    ]}
                    onPress={() => setSelectedFormat(fmt)}
                  >
                    <Text
                      style={[
                        styles.formatChipText,
                        selectedFormat === fmt && styles.formatChipTextActive,
                      ]}
                    >
                      {fmt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.footerBtns}>
                {activeCard && (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      if (onClearScannedDraft) onClearScannedDraft();
                      setEditMode(false);
                    }}
                  >
                    <Text style={styles.cancelBtnText}>Annuler</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                  <Text style={styles.saveBtnText}>Enregistrer la carte</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  storeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  scopeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  scopeText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
  },
  closeIconBtn: {
    backgroundColor: 'rgba(0,0,0,0.25)',
    padding: 6,
    borderRadius: 14,
  },
  barcodeDisplayBox: {
    padding: 18,
    alignItems: 'center',
  },
  brightnessHint: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
    marginBottom: 14,
  },
  codeWhiteBox: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    width: '100%',
  },
  cardNumberText: {
    marginTop: 12,
    fontSize: 17,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    color: '#0F172A',
  },
  formatTag: {
    marginTop: 4,
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  displayActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    width: '100%',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  editBox: {
    padding: 18,
  },
  scanBigBtn: {
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
    marginBottom: 12,
  },
  scanBigBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  importPersonalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
    marginBottom: 14,
  },
  importPersonalText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  numberInput: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 16,
  },
  formatChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  formatChipActive: {
    backgroundColor: '#0F172A',
  },
  formatChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  formatChipTextActive: {
    color: '#FFFFFF',
  },
  footerBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  cancelBtnText: {
    color: '#64748B',
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});