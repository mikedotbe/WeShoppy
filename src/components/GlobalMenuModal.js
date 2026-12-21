import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SUPPORTED_LANGUAGES, t } from '../i18n/translations';
import { ProBadge } from './ProGateModal';
import ChristmasSticker from './ChristmasSticker';

export default function GlobalMenuModal({
  visible,
  user,
  language = 'en',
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
  onOpenPersonalCatalog,
  onOpenBarcodeLookupDebug,
  onChangeLanguage,
  onToggleRememberLastList,
  onToggleDebugMode,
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

  const handleOpenCatalog = () => {
    onClose();
    if (onOpenPersonalCatalog) {
      onOpenPersonalCatalog();
    }
  };

  const handleOpenDebugHub = () => {
    onClose();
    if (onOpenBarcodeLookupDebug) {
      onOpenBarcodeLookupDebug();
    }
  };

  const catalogTitle =
    language === 'nl'
      ? 'Mijn aangepaste producten'
      : language === 'en'
      ? 'My custom products'
      : 'Mes produits personnalisés';

  const catalogSub =
    language === 'nl'
      ? 'Handmatige items, aliassen & barcodes'
      : language === 'en'
      ? 'Manual items, aliases & barcodes'
      : 'Articles manuels, alias & codes-barres';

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
      <View style={styles.menuBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.globalMenuCard}>
          <View style={styles.globalMenuHeader}>
            <View style={styles.globalMenuHeaderTop}>
              <ChristmasSticker variant="dark" size={30} />
              <Text style={styles.globalMenuTitle} numberOfLines={1}>
                {t(language, 'menuTitle')}
              </Text>

              <View style={styles.headerRightGroup}>
                {canDebug && onToggleDebugMode && (
                  <TouchableOpacity
                    style={[
                      styles.headerBugBtn,
                      debugMode && styles.headerBugBtnActive,
                    ]}
                    onPress={onToggleDebugMode}
                    accessibilityLabel={t(language, 'debugModeTitle')}
                  >
                    <Ionicons
                      name="bug"
                      size={16}
                      color={debugMode ? '#B45309' : '#64748B'}
                    />
                  </TouchableOpacity>
                )}

                {isPro ? (
                  <ProBadge label={proBadgeLabel} />
                ) : (
                  <View style={styles.freePlanBadge}>
                    <Text style={styles.freePlanBadgeText}>{freeBadgeLabel}</Text>
                  </View>
                )}
              </View>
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

          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuScrollContent}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
          >
            {canDebug && debugMode && onOpenBarcodeLookupDebug && (
              <>
                <TouchableOpacity
                  style={styles.globalMenuItem}
                  onPress={handleOpenDebugHub}
                >
                  <View
                    style={[
                      styles.menuIconCircle,
                      { backgroundColor: '#FEF3C7' },
                    ]}
                  >
                    <Ionicons
                      name="construct-outline"
                      size={20}
                      color="#B45309"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.globalMenuItemTitle}>
                      {t(language, 'debugHubTitle')}
                    </Text>
                    <Text style={styles.globalMenuItemSub}>
                      {t(language, 'debugHubSub')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>
                <View style={styles.menuDivider} />
              </>
            )}

            {user?.isAnonymous && (
              <>
                <TouchableOpacity
                  style={styles.globalMenuItem}
                  onPress={() => {
                    onClose();
                    onOpenLinkingGuest();
                  }}
                >
                  <View
                    style={[styles.menuIconCircle, { backgroundColor: '#DCFCE7' }]}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={20}
                      color="#16A34A"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.globalMenuItemTitle, { color: '#16A34A' }]}
                    >
                      {t(language, 'saveAccountTitle')}
                    </Text>
                    <Text style={styles.globalMenuItemSub}>
                      {t(language, 'saveAccountSub')}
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
              <View
                style={[styles.menuIconCircle, { backgroundColor: '#ECFDF5' }]}
              >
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
              <View
                style={[styles.menuIconCircle, { backgroundColor: '#EEF2FF' }]}
              >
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

            {onOpenPersonalCatalog && (
              <TouchableOpacity
                style={styles.globalMenuItem}
                onPress={handleOpenCatalog}
              >
                <View
                  style={[styles.menuIconCircle, { backgroundColor: '#F0FDFA' }]}
                >
                  <Ionicons name="albums-outline" size={20} color="#0F766E" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.menuTitleWithBadge}>
                    <Text style={styles.globalMenuItemTitle} numberOfLines={1}>
                      {catalogTitle}
                    </Text>
                    {!isPro && <ProBadge label={proBadgeLabel} />}
                  </View>
                  <Text style={styles.globalMenuItemSub} numberOfLines={1}>
                    {catalogSub}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}

            {onToggleRememberLastList && (
              <TouchableOpacity
                style={styles.globalMenuItem}
                onPress={onToggleRememberLastList}
              >
                <View
                  style={[
                    styles.menuIconCircle,
                    {
                      backgroundColor: rememberLastList ? '#E0F2FE' : '#F1F5F9',
                    },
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
              <View
                style={[styles.menuIconCircle, { backgroundColor: '#FEE2E2' }]}
              >
                <Ionicons name="log-out-outline" size={20} color="#DC2626" />
              </View>
              <Text style={[styles.globalMenuItemTitle, { color: '#DC2626' }]}>
                {t(language, 'logout')}
              </Text>
            </TouchableOpacity>

            <Text style={styles.versionFooterText}>WeShoppy v{appVersion}</Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  globalMenuCard: {
    width: '92%',
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 12,
  },
  menuScroll: {
    flexGrow: 0,
  },
  menuScrollContent: {
    paddingVertical: 8,
    paddingBottom: 14,
  },
  globalMenuHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  globalMenuHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBugBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBugBtnActive: {
    backgroundColor: '#FDE68A',
    borderColor: '#F59E0B',
  },
  globalMenuTitle: {
    flex: 1,
    fontSize: 16,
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
    marginTop: 3,
  },
  debugOverrideCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
    marginTop: 3,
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
  menuTitleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  globalMenuItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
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
  versionFooterText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
    paddingTop: 8,
    paddingBottom: 2,
  },
});
