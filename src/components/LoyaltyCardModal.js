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

// Décode le type renvoyé par expo-camera (chaîne OU code numérique Android ML Kit)
function normalizeBarcodeFormat(rawType, rawData = '') {
  const numStr = String(rawData ?? '').trim();

  if (rawType !== undefined && rawType !== null) {
    // 1. Cas où Android ML Kit renvoie un entier (BarcodeFormat)
    const numericMap = {
      1: 'CODE128',
      2: 'CODE39',
      8: 'codabar',
      32: 'EAN13',
      64: 'EAN8',
      128: 'ITF14',
      256: 'QR',
      512: 'UPC',
      1024: 'UPCE',
    };
    if (typeof rawType === 'number' && numericMap[rawType]) {
      return numericMap[rawType];
    }

    // 2. Cas où expo-camera renvoie une chaîne (ex: "ean13", "org.gs1.EAN-13", "upc_a", "512")
    const t = String(rawType).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (numericMap[Number(t)]) return numericMap[Number(t)];
    if (t.includes('qr')) return 'QR';
    if (t.includes('ean13')) return 'EAN13';
    if (t.includes('ean8')) return 'EAN8';
    if (t.includes('upca') || t === 'upc') return 'UPC';
    if (t.includes('upce')) return 'UPCE';
    if (t.includes('code39')) return 'CODE39';
    if (t.includes('code128')) return 'CODE128';
    if (t.includes('itf')) return 'ITF14';
    if (t.includes('codabar')) return 'codabar';
  }

  // 3. Déduction de secours selon la structure du numéro
  if (/^\d{13}$/.test(numStr)) return 'EAN13';
  if (/^\d{12}$/.test(numStr)) return 'EAN13'; // En Europe, 12 chiffres scannés = EAN-13 avec 0 tronqué
  if (/^\d{8}$/.test(numStr)) return 'EAN8';

  return 'CODE128';
}

// Restaure le 0 initial lorsqu'Android lit un EAN-13 commençant par 0 comme un UPC-A (12 chiffres)
function restoreLeadingZeroIfNeeded(rawNumber, rawType) {
  const str = String(rawNumber ?? '').trim();
  if (!str) return '';

  const t = String(rawType ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const isUpcA =
    rawType === 512 ||
    t === '512' ||
    t.includes('upca') ||
    t === 'upc';

  // Un UPC-A à 12 chiffres en Europe est un EAN-13 dont le premier chiffre est 0
  if ((isUpcA || t.includes('ean13')) && /^\d{12}$/.test(str)) {
    return `0${str}`;
  }

  return str;
}

export default function LoyaltyCardModal({
  visible,
  storeId,
  isSharedList,
  activeCard,
  personalCard,
  scannedDraft,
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

  useEffect(() => {
    setRenderFailed(false);
    if (scannedDraft?.number !== undefined && scannedDraft?.number !== null) {
      const restoredNum = restoreLeadingZeroIfNeeded(
        scannedDraft.number,
        scannedDraft.format
      );
      const detectedFmt = normalizeBarcodeFormat(
        scannedDraft.format,
        restoredNum
      );
      // Si on a restauré le 0 sur un UPC-A, le vrai format européen est EAN13
      const finalFmt =
        detectedFmt === 'UPC' && restoredNum.length === 13
          ? 'EAN13'
          : detectedFmt;

      setManualNumber(restoredNum);
      setSelectedFormat(finalFmt);
      setEditMode(true);
    } else if (activeCard?.number !== undefined && activeCard?.number !== null) {
      const num = String(activeCard.number);
      setManualNumber(num);
      setSelectedFormat(normalizeBarcodeFormat(activeCard.format, num));
      setEditMode(false);
    } else {
      setManualNumber('');
      setSelectedFormat('CODE128');
      setEditMode(true);
    }
  }, [visible, activeCard, scannedDraft]);

  if (!store) return null;

  const handleSave = () => {
    const cleanNum = String(manualNumber ?? '').trim();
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

  const safeCardNumber =
    activeCard?.number !== undefined && activeCard?.number !== null
      ? String(activeCard.number)
      : '';
  const displayFormat = normalizeBarcodeFormat(
    activeCard?.format,
    safeCardNumber
  );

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
          {!editMode && safeCardNumber ? (
            <View style={styles.barcodeDisplayBox}>
              <Text style={styles.brightnessHint}>
                <Ionicons name="sunny-outline" size={13} color="#059669" /> Luminosité
                maximale activée pour la caisse
              </Text>

              <View style={styles.codeWhiteBox}>
                {displayFormat === 'QR' ? (
                  <QRCode value={safeCardNumber} size={190} />
                ) : (
                  <Barcode
                    value={safeCardNumber}
                    format={renderFailed ? 'CODE128' : displayFormat}
                    width={2}
                    height={95}
                    maxWidth={250}
                    lineColor="#000000"
                    background="#FFFFFF"
                    onError={() => setRenderFailed(true)}
                  />
                )}
                <Text style={styles.cardNumberText}>{safeCardNumber}</Text>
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

              {isSharedList && personalCard?.number && (
                <TouchableOpacity
                  style={styles.importPersonalBtn}
                  onPress={() => {
                    onSaveCard({
                      number: String(personalCard.number),
                      format: normalizeBarcodeFormat(
                        personalCard.format,
                        personalCard.number
                      ),
                    });
                    setEditMode(false);
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#4338CA" />
                  <Text style={styles.importPersonalText}>
                    Utiliser ma carte perso ({String(personalCard.number)})
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={styles.inputLabel}>
                Ou saisir le numéro manuellement :
              </Text>
              <TextInput
                style={styles.numberInput}
                placeholder="Ex: 0260012345678"
                placeholderTextColor="#94A3B8"
                value={manualNumber}
                onChangeText={setManualNumber}
                autoCapitalize="characters"
              />

              <Text style={styles.inputLabel}>
                Format mémorisé : <Text style={{ color: '#0F172A' }}>{selectedFormat}</Text>
              </Text>
              <View style={styles.formatRow}>
                {['EAN13', 'CODE128', 'EAN8', 'QR'].map((fmt) => (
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
                {safeCardNumber ? (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      if (onClearScannedDraft) onClearScannedDraft();
                      setEditMode(false);
                    }}
                  >
                    <Text style={styles.cancelBtnText}>Annuler</Text>
                  </TouchableOpacity>
                ) : null}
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