import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Brightness from 'expo-brightness';
import QRCode from 'react-native-qrcode-svg';
import Barcode from '@kichiyaki/react-native-barcode-generator';
import {
  getStoreById,
  getLoyaltyNetworkForStore,
  getLoyaltyNetworkPartners,
} from '../constants/stores';
import { getContrastTextColor } from '../constants/colors';
import StoreLogo from './StoreLogo';
import { getStoreSvgColor } from './StoreStickerWatermark';
import { t } from '../i18n/translations';

const CUSTOM_CARD_COLORS = [
  '#113127',
  '#059669',
  '#0284C7',
  '#1D4ED8',
  '#4338CA',
  '#7C3AED',
  '#DC2626',
  '#EA580C',
  '#CA8A04',
  '#DB2777',
  '#475569',
];

function normalizeBarcodeFormat(rawType, rawData = '') {
  const numStr = String(rawData ?? '').trim();

  if (rawType !== undefined && rawType !== null) {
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

  if (/^\d{13}$/.test(numStr)) return 'EAN13';
  if (/^\d{12}$/.test(numStr)) return 'EAN13';
  if (/^\d{8}$/.test(numStr)) return 'EAN8';

  return 'CODE128';
}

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
  initialCustomName = '',
  initialCustomColor = null,
  isSharedList,
  canEdit = true,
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
  const [customNameInput, setCustomNameInput] = useState('');
  const [selectedCardColor, setSelectedCardColor] = useState('#113127');
  const [renderFailed, setRenderFailed] = useState(false);
  const previousBrightnessRef = useRef(null);

  const knownStore = getStoreById(storeId);
  const isCustomStore = Boolean(storeId && !knownStore);
  const loyaltyNetwork = getLoyaltyNetworkForStore(storeId);
  const networkPartnersLabel = loyaltyNetwork
    ? getLoyaltyNetworkPartners(loyaltyNetwork.id)
        .map((p) => p.name)
        .join(' · ')
    : '';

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
    if (isCustomStore) {
      setCustomNameInput(
        initialCustomName ||
          activeCard?.customName ||
          activeCard?.customStoreName ||
          ''
      );
      setSelectedCardColor(
        initialCustomColor || activeCard?.customColor || '#113127'
      );
    }

    if (canEdit && scannedDraft?.number !== undefined && scannedDraft?.number !== null) {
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
      setEditMode(canEdit);
    }
  }, [
    visible,
    activeCard,
    scannedDraft,
    canEdit,
    isCustomStore,
    initialCustomName,
    initialCustomColor,
  ]);

  if (!storeId) return null;

  const canonicalNetworkStore = loyaltyNetwork
    ? getStoreById(loyaltyNetwork.canonicalCardStoreId)
    : null;

  const baseKnownStore = canonicalNetworkStore
    ? {
        ...canonicalNetworkStore,
        loyaltyProgram:
          knownStore && knownStore.id !== canonicalNetworkStore.id
            ? knownStore.name
            : canonicalNetworkStore.loyaltyProgram,
      }
    : knownStore;

  const store = baseKnownStore
    ? {
        ...baseKnownStore,
        color: baseKnownStore.color || getStoreSvgColor(baseKnownStore.id),
      }
    : {
        id: storeId,
        name:
          customNameInput.trim() ||
          activeCard?.customName ||
          activeCard?.customStoreName ||
          initialCustomName ||
          t(language, 'customCardDefaultName'),
        color:
          selectedCardColor ||
          activeCard?.customColor ||
          initialCustomColor ||
          '#113127',
        secondaryColor: '#1E293B',
        loyaltyProgram: '',
      };

  const handleSave = () => {
    if (!canEdit) return;
    if (isCustomStore && !customNameInput.trim()) {
      Alert.alert(
        t(language, 'missingCardNameTitle'),
        t(language, 'missingCardNameMsg')
      );
      return;
    }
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
      ...(isCustomStore
        ? {
            customName: customNameInput.trim(),
            customStoreName: customNameInput.trim(),
            customColor: selectedCardColor || '#113127',
          }
        : {}),
    });
    if (onClearScannedDraft) onClearScannedDraft();
    setEditMode(false);
  };

  const handleDelete = () => {
    if (!canEdit) return;
    const confirmMessage =
      loyaltyNetwork && !isSharedList
        ? t(language, 'deleteNetworkCardConfirm', {
            network: loyaltyNetwork.name,
          })
        : t(language, 'deleteCardConfirm', {
            store: store.name,
            scope: isSharedList
              ? t(language, 'scopeSharedList')
              : t(language, 'scopeAccount'),
          });

    Alert.alert(t(language, 'deleteCardTitle'), confirmMessage, [
      { text: t(language, 'cancel'), style: 'cancel' },
      {
        text: t(language, 'delete'),
        style: 'destructive',
        onPress: () => {
          onDeleteCard();
          if (onClearScannedDraft) onClearScannedDraft();
        },
      },
    ]);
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

          {(!editMode || !canEdit) && safeCardNumber ? (
            <View style={styles.barcodeDisplayBox}>
              <Text style={styles.brightnessHint}>
                <Ionicons name="sunny-outline" size={13} color="#10B981" />{' '}
                {t(language, 'brightnessHint')}
              </Text>

              <View
                style={[
                  styles.physicalCard,
                  { backgroundColor: store.color },
                ]}
              >
                <View
                  style={[
                    styles.cardAccentStripe,
                    { backgroundColor: accentColor },
                  ]}
                />

                <View style={styles.physicalCardHeader}>
                  <View style={styles.physicalCardBrand}>
                    <StoreLogo
                      storeId={store.id}
                      fallbackName={store.name}
                      fallbackColor={store.color}
                      size={34}
                    />
                    <View style={styles.physicalCardTitleCol}>
                      <Text
                        style={[styles.physicalStoreName, { color: cardTextColor }]}
                        numberOfLines={2}
                      >
                        {store.name}
                      </Text>
                      {!!store.loyaltyProgram && (
                        <Text
                          style={[styles.programLabel, { color: cardTextColor }]}
                          numberOfLines={2}
                        >
                          {store.loyaltyProgram}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>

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

              {loyaltyNetwork && (
                <View style={styles.networkInfoBox}>
                  <View style={styles.networkInfoHeader}>
                    <Ionicons name="link-outline" size={14} color="#0369A1" />
                    <Text style={styles.networkInfoTitle}>
                      {t(language, 'loyaltyNetworkBadge', {
                        network: loyaltyNetwork.name,
                      })}
                    </Text>
                  </View>
                  <Text style={styles.networkInfoPartners}>
                    {t(language, 'loyaltyNetworkPartnersInfo', {
                      partners: networkPartnersLabel,
                    })}
                  </Text>
                </View>
              )}

              {canEdit && (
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
              )}
            </View>
          ) : !canEdit ? (
            <View style={styles.readOnlyEmptyBox}>
              <Ionicons name="lock-closed-outline" size={38} color="#94A3B8" />
              <Text style={styles.readOnlyEmptyText}>
                {t(language, 'loyaltyReadOnlyEmptyMsg')}
              </Text>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.editBox}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.editStoreHeader}>
                <StoreLogo
                  storeId={store.id}
                  fallbackName={store.name}
                  fallbackColor={store.color}
                  size={32}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.editStoreTitle} numberOfLines={1}>
                    {store.name}
                  </Text>
                  {!!store.loyaltyProgram && (
                    <Text style={styles.editStoreSub}>{store.loyaltyProgram}</Text>
                  )}
                </View>
              </View>

              {isCustomStore && (
                <>
                  <Text style={styles.inputLabel}>
                    {t(language, 'customCardNameLabel')}
                  </Text>
                  <TextInput
                    style={styles.numberInput}
                    placeholder={t(language, 'customCardNamePlaceholder')}
                    placeholderTextColor="#94A3B8"
                    value={customNameInput}
                    onChangeText={setCustomNameInput}
                    autoCapitalize="words"
                  />

                  <Text style={styles.inputLabel}>
                    {t(language, 'customCardColorLabel')}
                  </Text>
                  <View style={styles.colorSwatchesRow}>
                    {CUSTOM_CARD_COLORS.map((hex) => {
                      const active = selectedCardColor === hex;
                      return (
                        <TouchableOpacity
                          key={hex}
                          style={[
                            styles.colorSwatch,
                            { backgroundColor: hex },
                            active && styles.colorSwatchActive,
                          ]}
                          onPress={() => setSelectedCardColor(hex)}
                        >
                          {active && (
                            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              {loyaltyNetwork && (
                <View style={styles.networkEditHintBox}>
                  <Ionicons name="link-outline" size={15} color="#0369A1" />
                  <Text style={styles.networkEditHintText}>
                    {t(language, 'loyaltyNetworkSyncHint', {
                      network: loyaltyNetwork.name,
                    })}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.scanBigBtn}
                onPress={() =>
                  onRequestScanCard?.(
                    isCustomStore
                      ? {
                          customName: customNameInput.trim(),
                          customColor: selectedCardColor,
                        }
                      : null
                  )
                }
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
            </ScrollView>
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
    maxHeight: '90%',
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
    marginBottom: 16,
  },
  physicalCardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  physicalCardTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  physicalStoreName: {
    fontSize: 17,
    fontWeight: 'bold',
    lineHeight: 21,
  },
  programLabel: {
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.9,
    marginTop: 1,
    lineHeight: 16,
  },
  readOnlyEmptyBox: {
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  readOnlyEmptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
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
  networkInfoBox: {
    width: '100%',
    marginTop: 12,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  networkInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  networkInfoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  networkInfoPartners: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 16,
  },
  networkEditHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 12,
  },
  networkEditHintText: {
    flex: 1,
    fontSize: 12,
    color: '#0369A1',
    fontWeight: '600',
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
  colorSwatchesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchActive: {
    borderColor: '#10D38A',
    transform: [{ scale: 1.08 }],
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