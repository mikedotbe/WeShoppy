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
import { getContrastTextColor } from '../constants/colors';
import StoreLogo from './StoreLogo';
import { t } from '../i18n/translations';

// Decode barcode format returned by expo-camera (string OR Android ML Kit integer code)
function normalizeBarcodeFormat(rawType, rawData = '') {
  const numStr = String(rawData ?? '').trim();

  if (rawType !== undefined && rawType !== null) {
    // 1. Android ML Kit integer BarcodeFormat mapping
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

    // 2. String representation (e.g., "ean13", "org.gs1.EAN-13", "upc_a", "512")
    const normalized = String(rawType).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (numericMap[Number(normalized)]) return numericMap[Number(normalized)];
    if (normalized.includes('qr')) return 'QR';
    if (normalized.includes('ean13')) return 'EAN13';
    if (normalized.includes('ean8')) return 'EAN8';
    if (normalized.includes('upca') || normalized === 'upc') return 'UPC';
    if (normalized.includes('upce')) return 'UPCE';
    if (normalized.includes('code39')) return 'CODE39';
    if (normalized.includes('code128')) return 'CODE128';
    if (normalized.includes('itf')) return 'ITF14';
    if (normalized.includes('codabar')) return 'codabar';
  }

  // 3. Fallback deduction based on number length
  if (/^\d{13}$/.test(numStr)) return 'EAN13';
  if (/^\d{12}$/.test(numStr)) return 'EAN13'; // In Europe, 12 digits = EAN-13 with stripped leading 0
  if (/^\d{8}$/.test(numStr)) return 'EAN8';

  return 'CODE128';
}

// Restore leading zero when Android reads a 0-prefixed EAN-13 as a 12-digit UPC-A
function restoreLeadingZeroIfNeeded(rawNumber, rawType) {
  const str = String(rawNumber ?? '').trim();
  if (!str) return '';

  const normalized = String(rawType ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const isUpcA =
    rawType === 512 ||
    normalized === '512' ||
    normalized.includes('upca') ||
    normalized === 'upc';

  if ((isUpcA || normalized.includes('ean13')) && /^\d{12}$/.test(str)) {
    return `0${str}`;
  }

  return str;
}

// Group digits visually into blocks of 4 for readability (e.g., "2045 8819 3401 772")
function formatCardNumberDisplay(numStr) {
  const clean = String(numStr || '').trim();
  if (/^\d{8,}$/.test(clean)) {
    return clean.replace(/(.{4})/g, '$1 ').trim();
  }
  return clean;
}

export default function LoyaltyCardModal({
  visible,
  storeId,
  isSharedList,
  activeCard,
  personalCard,
  scannedDraft,
  language = 'en',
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
      Alert.alert(
        t(language, 'missingCardNumberTitle'),
        t(language, 'missingCardNumberMsg')
      );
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
      t(language, 'deleteCardTitle'),
      t(language, 'deleteCardConfirm', {
        store: store.name,
        scope: isSharedList
          ? t(language, 'scopeSharedList')
          : t(language, 'scopeAccount'),
      }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'delete'),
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

  const cardTextColor = getContrastTextColor(store.color);
  const accentColor = store.secondaryColor || '#1E293B';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalShell}>
          {/* Top bar */}
          <View style={styles.topModalBar}>
            <View style={styles.scopeBadge}>
              <Ionicons
                name={isSharedList ? 'people' : 'lock-closed'}
                size={12}
                color="#E2E8F0"
              />
              <Text style={styles.scopeText}>
                {isSharedList
                  ? t(language, 'sharedCardBadge')
                  : t(language, 'personalCardBadge')}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeIconBtn} onPress={onClose}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Body: Physical-style Loyalty Card OR Edit/Scan form */}
          {!editMode && safeCardNumber ? (
            <View style={styles.barcodeDisplayBox}>
              <Text style={styles.brightnessHint}>
                <Ionicons name="sunny-outline" size={13} color="#10B981" />{' '}
                {t(language, 'brightnessHint')}
              </Text>

              {/* Realistic Physical Card */}
              <View
                style={[
                  styles.physicalCard,
                  { backgroundColor: store.color },
                ]}
              >
                {/* Decorative brand accent stripe */}
                <View
                  style={[
                    styles.cardAccentStripe,
                    { backgroundColor: accentColor },
                  ]}
                />

                {/* Card Header: Logo + Store Name + Program Name */}
                <View style={styles.physicalCardHeader}>
                  <View style={styles.physicalCardBrand}>
                    <StoreLogo storeId={store.id} size={34} />
                    <Text
                      style={[styles.physicalStoreName, { color: cardTextColor }]}
                      numberOfLines={1}
                    >
                      {store.name}
                    </Text>
                  </View>
                  {store.loyaltyProgram && (
                    <Text
                      style={[styles.programLabel, { color: cardTextColor }]}
                      numberOfLines={1}
                    >
                      {store.loyaltyProgram}
                    </Text>
                  )}
                </View>

                {/* Crisp White Barcode Well */}
                <View style={styles.codeWhiteBox}>
                  {displayFormat === 'QR' ? (
                    <QRCode value={safeCardNumber} size={175} />
                  ) : (
                    <Barcode
                      value={safeCardNumber}
                      format={renderFailed ? 'CODE128' : displayFormat}
                      width={2}
                      height={88}
                      maxWidth={240}
                      lineColor="#000000"
                      background="#FFFFFF"
                      onError={() => setRenderFailed(true)}
                    />
                  )}
                </View>

                {/* Formatted Card Number & Format */}
                <Text
                  style={[styles.cardNumberText, { color: cardTextColor }]}
                  selectable
                >
                  {formatCardNumberDisplay(safeCardNumber)}
                </Text>
                <Text
                  style={[
                    styles.formatTag,
                    { color: cardTextColor, opacity: 0.75 },
                  ]}
                >
                  {t(language, 'formatLabel', { format: displayFormat })}
                </Text>
              </View>

              <View style={styles.displayActions}>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={() => setEditMode(true)}
                >
                  <Ionicons name="create-outline" size={16} color="#0F172A" />
                  <Text style={styles.secondaryActionText}>{t(language, 'edit')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryActionBtn, { backgroundColor: '#FEE2E2' }]}
                  onPress={handleDelete}
                >
                  <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  <Text style={[styles.secondaryActionText, { color: '#DC2626' }]}>
                    {t(language, 'remove')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.editBox}>
              <View style={styles.editStoreHeader}>
                <StoreLogo storeId={store.id} size={32} />
                <View>
                  <Text style={styles.editStoreTitle}>{store.name}</Text>
                  {store.loyaltyProgram && (
                    <Text style={styles.editStoreSub}>{store.loyaltyProgram}</Text>
                  )}
                </View>
              </View>

              <TouchableOpacity
                style={styles.scanBigBtn}
                onPress={onRequestScanCard}
              >
                <Ionicons name="barcode-outline" size={24} color="#FFFFFF" />
                <Text style={styles.scanBigBtnText}>
                  {t(language, 'scanCardBarcodeBtn')}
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
                    {t(language, 'usePersonalCardBtn', {
                      number: String(personalCard.number),
                    })}
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={styles.inputLabel}>
                {t(language, 'manualCardNumberLabel')}
              </Text>
              <TextInput
                style={styles.numberInput}
                placeholder={t(language, 'cardNumberPlaceholder')}
                placeholderTextColor="#94A3B8"
                value={manualNumber}
                onChangeText={setManualNumber}
                autoCapitalize="characters"
              />

              <Text style={styles.inputLabel}>
                {t(language, 'savedFormatLabel')}{' '}
                <Text style={{ color: '#0F172A' }}>{selectedFormat}</Text>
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
                    <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                  <Text style={styles.saveBtnText}>{t(language, 'saveCardBtn')}</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    justifyContent: 'center',
    padding: 18,
  },
  modalShell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
  },
  topModalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  scopeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scopeText: {
    fontSize: 12,
    color: '#E2E8F0',
    fontWeight: '600',
  },
  closeIconBtn: {
    backgroundColor: '#1E293B',
    padding: 6,
    borderRadius: 14,
  },
  barcodeDisplayBox: {
    padding: 16,
    alignItems: 'center',
  },
  brightnessHint: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
    marginBottom: 12,
  },
  physicalCard: {
    width: '100%',
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 8,
  },
  cardAccentStripe: {
    position: 'absolute',
    top: 58,
    left: 0,
    right: 0,
    height: 6,
    opacity: 0.9,
  },
  physicalCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  physicalCardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  physicalStoreName: {
    fontSize: 18,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  programLabel: {
    fontSize: 13,
    fontWeight: '700',
    opacity: 0.92,
  },
  codeWhiteBox: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    width: '100%',
  },
  cardNumberText: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: 'bold',
    letterSpacing: 1.4,
    textAlign: 'center',
  },
  formatTag: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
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
    paddingVertical: 11,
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
  editStoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  editStoreTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  editStoreSub: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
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