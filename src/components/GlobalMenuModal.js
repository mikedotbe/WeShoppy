import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SUPPORTED_LANGUAGES, t } from '../i18n/translations';
import { ProBadge } from './ProGateModal';

export default function GlobalMenuModal({
  visible,
  user,
  language = 'en',
  plan = 'free',
  isPro = false,
  canDebug = false,
  debugMode = false,
  debugProOverride = null,
  rememberLastList = true,
  totalSavedCardsCount = 0,
  appVersion = '',
  onClose,
  onOpenLinkingGuest,
  onOpenWallet,
  onOpenTagsManager,
  onOpenPeopleManager,
  onChangeLanguage,
  onToggleRememberLastList,
  onToggleDebugMode,
  onChangeDebugProOverride,
  onLogout,
}) {
  const handleOpenTags = () => {
    onClose();
    if (onOpenTagsManager) {
      onOpenTagsManager();
    } else if (onOpenPeopleManager) {
      onOpenPeopleManager();
    }
  };

  const rememberLabel =
    language === 'nl'
      ? 'Laatste lijst onthouden'
      : language === 'en'
      ? 'Remember last list'
      : 'Mémoriser la dernière liste';

  const rememberSub =
    language === 'nl'
      ? rememberLastList
        ? 'Opent opnieuw de laatst gebruikte lijst'
        : 'Opent de eerste lijst in de volgorde'
      : language === 'en'
      ? rememberLastList
        ? 'Reopens the last used list on launch'
        : 'Opens the first list in order on launch'
      : rememberLastList
      ? 'Rouvre la dernière liste utilisée au lancement'
      : 'Ouvre la première liste selon l’ordre défini';

  const rawProBadge = t(language, 'planProBadge');
  const proBadgeLabel =
    rawProBadge && rawProBadge !== 'planProBadge' ? rawProBadge : 'PRO';

  const rawFreeBadge = t(language, 'planFreeBadge');
  const freeBadgeLabel =
    rawFreeBadge && rawFreeBadge !== 'planFreeBadge'
      ? rawFreeBadge
      : language === 'nl'
      ? 'Gratis'
      : language === 'en'
      ? 'Free'
      : 'Gratuit';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.menuBackdrop}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.globalMenuCard}>
          <View style={styles.globalMenuHeader}>
            <View style={styles.globalMenuHeaderTop}>
              <Text style={styles.globalMenuTitle}>{t(language, 'menuTitle')}</Text>
              {isPro ? (
                <ProBadge label={proBadgeLabel} />
              ) : (
                <View style={styles.freePlanBadge}>
                  <Text style={styles.freePlanBadgeText}>{freeBadgeLabel}</Text>
                </View>
              )}
            </View>
            <Text style={styles.globalMenuEmail} numberOfLines={1}>
              {user?.isAnonymous ? t(language, 'guestModeStatus') : user?.email}
            </Text>
            {canDebug && debugMode && debugProOverride !== null && (
              <Text style={styles.debugOverrideCaption}>
                Debug : {debugProOverride ? 'Pro' : 'Free'}
              </Text>
            )}
          </View>

          {(user?.isAnonymous || (canDebug && debugMode)) && (
            <>
              <TouchableOpacity
                style={styles.globalMenuItem}
                onPress={() => {
                  onClose();
                  onOpenLinkingGuest();
                }}
              >
                <View style={[styles.menuIconCircle, { backgroundColor: '#DCFCE7' }]}>
                  <Ionicons name="shield-checkmark-outline" size={20} color="#16A34A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.globalMenuItemTitle, { color: '#16A34A' }]}>
                    {user?.isAnonymous
                      ? t(language, 'saveAccountTitle')
                      : 'Lier un mot de passe (Debug)'}
                  </Text>
                  <Text style={styles.globalMenuItemSub}>
                    {user?.isAnonymous
                      ? t(language, 'saveAccountSub')
                      : `Ajouter une connexion email à ${user?.email || ''}`}
                  </Text>
                </View>
              </TouchableOpacity>
              <View style={styles.menuDivider} />
            </>
          )}

          <TouchableOpacity
            style={styles.globalMenuItem}
            onPress={() => {
              onClose();
              onOpenWallet();
            }}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: '#ECFDF5' }]}>
              <Ionicons name="wallet-outline" size={20} color="#059669" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.globalMenuItemTitle}>
                {t(language, 'walletTitle')}
              </Text>
              <Text style={styles.globalMenuItemSub}>
                {totalSavedCardsCount} {t(language, 'walletSub')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.globalMenuItem}
            onPress={handleOpenTags}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <Ionicons name="pricetag-outline" size={20} color="#4338CA" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.globalMenuItemTitle}>
                {t(language, 'tagsTitle')}
              </Text>
              <Text style={styles.globalMenuItemSub}>
                {t(language, 'tagsSub')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>

          {onToggleRememberLastList && (
            <TouchableOpacity
              style={styles.globalMenuItem}
              onPress={onToggleRememberLastList}
            >
              <View
                style={[
                  styles.menuIconCircle,
                  { backgroundColor: rememberLastList ? '#E0F2FE' : '#F1F5F9' },
                ]}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={20}
                  color={rememberLastList ? '#0284C7' : '#64748B'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.globalMenuItemTitle}>{rememberLabel}</Text>
                <Text style={styles.globalMenuItemSub}>{rememberSub}</Text>
              </View>
              <Ionicons
                name={rememberLastList ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={rememberLastList ? '#10B981' : '#CBD5E1'}
              />
            </TouchableOpacity>
          )}

          <View style={styles.menuDivider} />

          <View style={styles.languageMenuBox}>
            <Text style={styles.languageMenuLabel}>
              {t(language, 'languageLabel')}
            </Text>
            <View style={styles.languageChipsRow}>
              {SUPPORTED_LANGUAGES.map((item) => {
                const isActive = language === item.code;
                return (
                  <TouchableOpacity
                    key={item.code}
                    style={[
                      styles.langChip,
                      isActive && styles.langChipActive,
                    ]}
                    onPress={() => onChangeLanguage(item.code)}
                  >
                    <Text
                      style={[
                        styles.langChipText,
                        isActive && styles.langChipTextActive,
                      ]}
                    >
                      {item.code.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.menuDivider} />

          {canDebug && (
            <>
              <TouchableOpacity
                style={styles.globalMenuItem}
                onPress={onToggleDebugMode}
              >
                <View
                  style={[
                    styles.menuIconCircle,
                    { backgroundColor: debugMode ? '#FEF3C7' : '#F1F5F9' },
                  ]}
                >
                  <Ionicons
                    name="bug-outline"
                    size={20}
                    color={debugMode ? '#D97706' : '#64748B'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.globalMenuItemTitle}>
                    {t(language, 'debugModeTitle')}
                  </Text>
                  <Text style={styles.globalMenuItemSub}>
                    {debugMode
                      ? t(language, 'debugModeOn')
                      : t(language, 'debugModeOff')}
                  </Text>
                </View>
                <Ionicons
                  name={debugMode ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={debugMode ? '#10B981' : '#CBD5E1'}
                />
              </TouchableOpacity>

              {debugMode && onChangeDebugProOverride && (
                <View style={styles.debugPlanWrapper}>
                  <View style={styles.debugPlanRow}>
                    {[
                      { label: 'Auto', value: null },
                      { label: 'Free', value: false },
                      { label: 'Pro', value: true },
                    ].map((opt) => {
                      const active = debugProOverride === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.label}
                          style={[
                            styles.debugPlanBtn,
                            active && styles.debugPlanBtnActive,
                          ]}
                          onPress={() => onChangeDebugProOverride(opt.value)}
                        >
                          <Text
                            style={[
                              styles.debugPlanBtnText,
                              active && styles.debugPlanBtnTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <View style={styles.menuDivider} />
            </>
          )}

          <TouchableOpacity
            style={styles.globalMenuItem}
            onPress={() => {
              onClose();
              if (user?.isAnonymous) {
                Alert.alert(
                  t(language, 'guestLogoutWarningTitle'),
                  t(language, 'guestLogoutWarningMsg'),
                  [
                    { text: t(language, 'cancel'), style: 'cancel' },
                    {
                      text: t(language, 'saveAccountTitle'),
                      onPress: onOpenLinkingGuest,
                    },
                    {
                      text: t(language, 'leaveAnywayBtn'),
                      style: 'destructive',
                      onPress: onLogout,
                    },
                  ]
                );
              } else {
                onLogout();
              }
            }}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: '#FEE2E2' }]}>
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
            </View>
            <Text style={[styles.globalMenuItemTitle, { color: '#DC2626' }]}>
              {t(language, 'logout')}
            </Text>
          </TouchableOpacity>

          <Text style={styles.versionFooterText}>WeShoppy v{appVersion}</Text>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 64,
    paddingRight: 16,
  },
  globalMenuCard: {
    width: 285,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  globalMenuHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 4,
  },
  globalMenuHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  globalMenuTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  freePlanBadge: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  freePlanBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  globalMenuEmail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  debugOverrideCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
    marginTop: 2,
  },
  globalMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  menuIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  globalMenuItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  globalMenuItemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  languageMenuBox: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  languageMenuLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  languageChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  langChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  langChipActive: {
    backgroundColor: '#0F172A',
  },
  langChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  langChipTextActive: {
    color: '#FFFFFF',
  },
  debugPlanWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  debugPlanRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  debugPlanBtn: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'center',
  },
  debugPlanBtnActive: {
    backgroundColor: '#0F172A',
  },
  debugPlanBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  debugPlanBtnTextActive: {
    color: '#FFFFFF',
  },
  versionFooterText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
    paddingTop: 6,
    paddingBottom: 2,
  },
});