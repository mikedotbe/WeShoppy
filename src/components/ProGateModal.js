import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { t } from '../i18n/translations';

export function ProBadge({ label = 'PRO' }) {
  return (
    <View style={styles.badge}>
      <Ionicons name="sparkles" size={10} color="#4338CA" />
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

export default function ProGateModal({
  visible,
  featureTitle,
  isGuest = false,
  language = 'fr',
  onClose,
  onLinkAccount,
}) {
  if (!visible) return null;

  const benefits = [
    t(language, 'proBenefitUnlimitedLists'),
    t(language, 'proBenefitSharedCards'),
 //   t(language, 'proBenefitSmartUnits'),
    t(language, 'proBenefitBofrost'),
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.iconBox}>
              <Ionicons name="sparkles" size={20} color="#4338CA" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t(language, 'proModalTitle')}</Text>
              {!!featureTitle && (
                <Text style={styles.subtitle} numberOfLines={2}>
                  {featureTitle}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.benefitsBox}>
            {benefits.map((line, index) => (
              <View key={index} style={styles.benefitRow}>
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                <Text style={styles.benefitText}>{line}</Text>
              </View>
            ))}
          </View>

          {isGuest && (
            <View style={styles.guestHintBox}>
              <Ionicons name="information-circle-outline" size={18} color="#4338CA" />
              <Text style={styles.guestHintText}>
                {t(language, 'proGuestAccountHint')}
              </Text>
            </View>
          )}

          <View style={styles.footerBtns}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeBtnText}>{t(language, 'close')}</Text>
            </TouchableOpacity>

            {isGuest && onLinkAccount && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  onClose();
                  onLinkAccount();
                }}
              >
                <Text style={styles.primaryBtnText}>
                  {t(language, 'saveAccountTitle')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4338CA',
  },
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  benefitsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    marginBottom: 12,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  benefitText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  guestHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EEF2FF',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  guestHintText: {
    flex: 1,
    fontSize: 12,
    color: '#3730A3',
  },
  footerBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
  },
  closeBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  closeBtnText: {
    color: '#64748B',
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
});