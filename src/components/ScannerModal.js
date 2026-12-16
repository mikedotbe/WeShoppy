import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  Modal,
} from 'react-native';
import { CameraView } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { t } from '../i18n/translations';

/**
 * Modale caméra plein écran pour le scan de codes-barres.
 * Supporte 3 modes :
 * - 'product'     : ajout rapide d'un produit scanné dans la liste active
 * - 'loyaltyCard' : scan d'une carte de fidélité
 * - 'linkBarcode' : association d'un code-barres à un article manuel existant (Pro)
 */
export default function ScannerModal({
  visible,
  scanned,
  loadingProduct,
  selectedTag = '',
  selectedRecipient = '',
  scanMode = 'product', // 'product' | 'loyaltyCard' | 'linkBarcode'
  storeName = '',
  linkItemName = '',
  language = 'en',
  onBarCodeScanned,
  onClose,
}) {
  const [torchOn, setTorchOn] = useState(false);
  const [mountError, setMountError] = useState(null);

  const isCardMode = scanMode === 'loyaltyCard';
  const isLinkMode = scanMode === 'linkBarcode';
  const activeTag = selectedTag || selectedRecipient || '';

  // Intercepte le bouton Retour matériel sur Android pour fermer proprement le scanner
  useEffect(() => {
    if (!visible) {
      setTorchOn(false);
      setMountError(null);
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;

  // Libellé du badge supérieur selon le mode actif
  const topBadgeLabel = isCardMode
    ? t(language, 'cardScanBadge', {
        store: storeName || t(language, 'loyaltyDefaultName'),
      })
    : isLinkMode
    ? t(language, 'linkBarcodeScanBadge', {
        name: linkItemName || '...',
      })
    : t(language, 'tagScanBadge', {
        tag: activeTag || t(language, 'me'),
      });

  // Texte d'aide sous le viseur selon le mode actif
  const hintLabel = isCardMode
    ? t(language, 'alignCardBarcodeHint', { store: storeName || '' }).trim()
    : isLinkMode
    ? t(language, 'alignLinkBarcodeHint', { name: linkItemName || '' }).trim()
    : t(language, 'alignProductBarcodeHint');

  return (
    <View style={styles.fullScreenContainer}>
      {mountError ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorText}>
            {t(language, 'cameraErrorPrefix')} {mountError}
          </Text>
        </View>
      ) : (
        <CameraView
          style={styles.camera}
          facing="back"
          enableTorch={torchOn}
          onMountError={(e) =>
            setMountError(e?.message || t(language, 'cameraUnavailable'))
          }
          barcodeScannerSettings={{
            barcodeTypes: [
              'ean13',
              'ean8',
              'code128',
              'code39',
              'qr',
              'upc_a',
              'upc_e',
              'pdf417',
              'aztec',
              'datamatrix',
              'itf14',
            ],
          }}
          // Désactive la lecture tant qu'un code-barres est déjà en cours de traitement
          onBarcodeScanned={
            scanned
              ? undefined
              : ({ data, type }) => onBarCodeScanned({ data, type })
          }
        />
      )}

      {/* Modal transparent indispensable sur Android pour afficher l'UI au-dessus de SurfaceView */}
      <Modal
        visible={visible}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={onClose}
      >
        <View style={styles.overlay} pointerEvents="box-none">
          {/* Barre supérieure : fermer, contexte du scan, torche */}
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.iconBtn} onPress={onClose}>
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={styles.tagBadge}>
              <Text style={styles.tagBadgeText} numberOfLines={1}>
                {topBadgeLabel}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.iconBtn, torchOn && styles.iconBtnActive]}
              onPress={() => setTorchOn((prev) => !prev)}
            >
              <Ionicons
                name={torchOn ? 'flash' : 'flash-outline'}
                size={24}
                color={torchOn ? '#0F172A' : '#FFFFFF'}
              />
            </TouchableOpacity>
          </View>

          {/* Viseur central */}
          <View style={styles.centerZone} pointerEvents="none">
            <View style={styles.viewfinder}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
              <View style={styles.laserLine} />
            </View>

            {loadingProduct ? (
              <View style={styles.statusPill}>
                <ActivityIndicator size="small" color="#10B981" />
                <Text style={styles.statusText}>
                  {t(language, 'searchingProduct')}
                </Text>
              </View>
            ) : (
              <Text style={styles.hintText}>{hintLabel}</Text>
            )}
          </View>

          {/* Bouton fermer en bas */}
          <View style={styles.bottomBar}>
            <TouchableOpacity style={styles.cancelBottomBtn} onPress={onClose}>
              <Text style={styles.cancelBottomText}>
                {t(language, 'closeScannerBtn')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreenContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    zIndex: 9999,
  },
  camera: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  errorBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 15,
    textAlign: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 52,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnActive: {
    backgroundColor: '#FACC15',
  },
  tagBadge: {
    flexShrink: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tagBadgeText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  centerZone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    width: 270,
    height: 150,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  laserLine: {
    width: '88%',
    height: 2,
    backgroundColor: '#10B981',
    opacity: 0.85,
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#10B981',
    borderWidth: 4,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 12,
  },
  hintText: {
    color: '#FFFFFF',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 20,
    textAlign: 'center',
    overflow: 'hidden',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 10,
    marginTop: 20,
  },
  statusText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  bottomBar: {
    alignItems: 'center',
  },
  cancelBottomBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  cancelBottomText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});