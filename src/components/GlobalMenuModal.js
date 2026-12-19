import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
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
  onOpenPersonalCatalog,
  onOpenBarcodeLookupDebug,
  onChangeLanguage,
  onToggleRememberLastList,
  onToggleDebugMode,
  onChangeDebugProOverride,
  onPreviewDelhaizeItem = null,
  onPreviewCarrefourItem = null,
  onPreviewCarrefourFrItem = null,
  onLogout,
}) {
  const [testingDelhaize, setTestingDelhaize] = useState(false);
  const [testingCarrefour, setTestingCarrefour] = useState(false);
  const [testingCarrefourFr, setTestingCarrefourFr] = useState(false);

  const handleTestDelhaizeApi = async () => {
    if (testingDelhaize) return;
    setTestingDelhaize(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const delhaizeLang = language === 'nl' ? 'nl' : 'fr';
      const variables = encodeURIComponent(
        JSON.stringify({
          skipManufacturerName: false,
          fields: 'FULL',
          term: '3256549996602',
          channel: 'Web',
          lang: delhaizeLang,
          uniqueId: `weshoppy_${Date.now()}`,
        })
      );

      const extensions = encodeURIComponent(
        JSON.stringify({
          persistedQuery: {
            version: 1,
            sha256Hash:
              'eb8d430a526d1898426717153396ead8a1b9603ce79f36015bcc454c4ea999fd',
          },
        })
      );

      const url = `https://www.delhaize.be/api/v1/?operationName=HeaderSearchAutocomplete&variables=${variables}&extensions=${extensions}`;

      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/graphql-response+json, application/json, */*',
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
          Referer: 'https://www.delhaize.be/',
          Origin: 'https://www.delhaize.be',
          'x-apollo-operation-name': 'HeaderSearchAutocomplete',
          'apollo-require-preflight': 'true',
        },
      });

      const rawText = await res.text();
      console.log('[Delhaize Test] HTTP:', res.status, rawText.slice(0, 300));

      try {
        const json = JSON.parse(rawText);
        const firstProduct = json?.data?.searchAutocomplete?.products?.[0];

        if (firstProduct) {
          const cleanProductName = String(firstProduct.productName || '')
            .replace(/\s*\|\s*/g, ' - ')
            .trim();
          const fullName = [firstProduct.manufacturerName, cleanProductName]
            .filter(Boolean)
            .join(' - ');

          const fullImageUrl = firstProduct.thumbnailUrl
            ? firstProduct.thumbnailUrl.startsWith('http')
              ? firstProduct.thumbnailUrl
              : `https://www.delhaize.be${firstProduct.thumbnailUrl}`
            : null;

          const urlSegments = String(firstProduct.url || '')
            .split('/p/')[0]
            .replace(/^\/shop\//, '')
            .split('/')
            .map((s) => s.replace(/-/g, ' ').trim())
            .filter(Boolean);

          const previewItem = {
            id: '__DEBUG_DELHAIZE__',
            name: fullName,
            brand: firstProduct.manufacturerName || null,
            barcode: '3256549996602',
            image: fullImageUrl,
            category: 'Autres',
            categoriesTags: urlSegments,
            tag: '',
            note: firstProduct.supplementaryPriceLabel2 || '',
            sourceDefaults: null,
          };

          if (onPreviewDelhaizeItem) {
            onClose();
            onPreviewDelhaizeItem(previewItem);
          } else {
            Alert.alert(
              `✅ Delhaize OK (HTTP ${res.status})`,
              `${fullName}\nFormat : ${firstProduct.supplementaryPriceLabel2 || '-'}\nImage : ${fullImageUrl || 'aucune'}`
            );
          }
        } else {
          Alert.alert(
            `⚠️ Delhaize JSON (HTTP ${res.status})`,
            JSON.stringify(json).slice(0, 300)
          );
        }
      } catch {
        Alert.alert(
          `❌ Delhaize Bloqué (HTTP ${res.status})`,
          rawText.slice(0, 280)
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Delhaize', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingDelhaize(false);
    }
  };

  const handleTestCarrefourApi = async () => {
    if (testingCarrefour) return;
    setTestingCarrefour(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const testEan = '3256549996602';
      const sfccLocale = language === 'nl' ? 'default' : 'fr_BE';
      const commonHeaders = {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        Referer: 'https://www.carrefour.be/',
        'X-Requested-With': 'XMLHttpRequest',
      };

      const suggestUrl = `https://www.carrefour.be/on/demandware.store/Sites-carrefour-be-Site/${sfccLocale}/SearchServices-GetSuggestions?q=${encodeURIComponent(
        testEan
      )}`;

      const suggestRes = await fetch(suggestUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          ...commonHeaders,
          Accept: 'text/html, */*',
        },
      });

      const suggestHtml = await suggestRes.text();
      console.log(
        '[Carrefour.be Test] Suggestions HTTP:',
        suggestRes.status,
        suggestHtml.slice(0, 250)
      );

      const pidMatch = suggestHtml.match(/href="[^"]+\/(\d+)\.html"/i);
      if (!pidMatch) {
        Alert.alert(
          `⚠️ Carrefour.be Suggestions (HTTP ${suggestRes.status})`,
          `Aucun PID trouvé pour ${testEan}.\n${suggestHtml.slice(0, 220)}`
        );
        return;
      }

      const pid = pidMatch[1];

      const qvUrl = `https://www.carrefour.be/on/demandware.store/Sites-carrefour-be-Site/${sfccLocale}/Product-ShowQuickView?pid=${encodeURIComponent(
        pid
      )}`;

      const qvRes = await fetch(qvUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          ...commonHeaders,
          Accept: 'application/json, */*',
        },
      });

      const qvRawText = await qvRes.text();
      console.log(
        '[Carrefour.be Test] QuickView HTTP:',
        qvRes.status,
        qvRawText.slice(0, 300)
      );

      try {
        const json = JSON.parse(qvRawText);
        const product = json?.product;

        if (!product) {
          Alert.alert(
            `⚠️ Carrefour.be JSON (HTTP ${qvRes.status})`,
            qvRawText.slice(0, 280)
          );
          return;
        }

        const brand = product.brandLocalized || product.brand || null;
        const productName = String(product.productName || '').trim();
        const fullName = [brand, productName].filter(Boolean).join(' - ');

        const fullImageUrl =
          product.images?.['420']?.[0]?.absURL ||
          product.images?.['1200']?.[0]?.absURL ||
          product.images?.['160']?.[0]?.absURL ||
          product.images?.['80']?.[0]?.absURL ||
          null;

        const categoriesTags = [
          product.level1Category?.name,
          product.level0Category?.name,
        ].filter(Boolean);

        const noteParts = [
          product.price?.sales?.formatted || null,
          product.unitPrice || null,
          product.packageInformation || null,
          product.nutriscore?.value
            ? `Nutri-Score ${product.nutriscore.value}`
            : null,
        ].filter(Boolean);

        const previewItem = {
          id: '__DEBUG_CARREFOUR__',
          name: fullName,
          brand,
          barcode: testEan,
          image: fullImageUrl,
          category: 'Autres',
          categoriesTags,
          tag: '',
          note: noteParts.join(' · '),
          sourceDefaults: null,
        };

        const previewCallback = onPreviewCarrefourItem || onPreviewDelhaizeItem;
        if (previewCallback) {
          onClose();
          previewCallback(previewItem);
        } else {
          Alert.alert(
            `✅ Carrefour.be OK (HTTP ${qvRes.status})`,
            `${fullName}\n${noteParts.join(' · ')}\nPID : ${pid}`
          );
        }
      } catch {
        Alert.alert(
          `❌ Carrefour.be Bloqué (HTTP ${qvRes.status})`,
          qvRawText.slice(0, 280)
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Carrefour.be', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingCarrefour(false);
    }
  };

  const handleTestCarrefourFrApi = async () => {
    if (testingCarrefourFr) return;
    setTestingCarrefourFr(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const testEan = '3256540000698';
      const url = `https://www.carrefour.fr/autocomplete?q=${encodeURIComponent(
        testEan
      )}&maxResults=4&productCard=true`;

      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json, text/plain, */*',
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
          Referer: 'https://www.carrefour.fr/',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });

      const rawText = await res.text();
      console.log('[Carrefour.fr Test] HTTP:', res.status, rawText.slice(0, 300));

      try {
        const json = JSON.parse(rawText);
        const firstProduct = json?.data?.products?.[0];
        const attrs = firstProduct?.attributes;

        if (!attrs) {
          Alert.alert(
            `⚠️ Carrefour.fr JSON (HTTP ${res.status})`,
            rawText.slice(0, 280)
          );
          return;
        }

        const brand = attrs.brand || null;
        const rawTitle = String(attrs.title || attrs.shortTitle || '').trim();
        const fullName =
          brand && !rawTitle.toLowerCase().includes(brand.toLowerCase())
            ? `${brand} - ${rawTitle}`
            : rawTitle;

        const rawImagePattern =
          attrs.images?.paths?.[0] ||
          attrs.images?.withFormats?.[0]?.pattern ||
          null;
        const preferredFormat = attrs.images?.formats?.largest || '540x540';
        const fullImageUrl = rawImagePattern
          ? rawImagePattern.replace('p_FORMAT', `p_${preferredFormat}`)
          : null;

        const categoriesTags = Array.isArray(attrs.categories)
          ? attrs.categories.map((c) => c?.label).filter(Boolean)
          : [attrs.topCategoryName].filter(Boolean);

        const eanKey = attrs.ean || testEan;
        const offersForEan = attrs.offers?.[eanKey] || null;
        const offerObj =
          (attrs.offerServiceId && offersForEan?.[attrs.offerServiceId]) ||
          (offersForEan ? Object.values(offersForEan)[0] : null);
        const priceObj = offerObj?.attributes?.price || null;
        const formattedPrice =
          typeof priceObj?.price === 'number'
            ? `${priceObj.price.toFixed(2).replace('.', ',')} €`
            : null;

        const noteParts = [
          formattedPrice,
          priceObj?.perUnitLabel || null,
          attrs.packaging || null,
          attrs.format || null,
          attrs.nutriscore?.value
            ? `Nutri-Score ${attrs.nutriscore.value}`
            : null,
        ].filter(Boolean);

        const previewItem = {
          id: '__DEBUG_CARREFOUR_FR__',
          name: fullName,
          brand,
          barcode: eanKey,
          image: fullImageUrl,
          category: 'Autres',
          categoriesTags,
          tag: '',
          note: noteParts.join(' · '),
          sourceDefaults: null,
        };

        const previewCallback =
          onPreviewCarrefourFrItem ||
          onPreviewCarrefourItem ||
          onPreviewDelhaizeItem;

        if (previewCallback) {
          onClose();
          previewCallback(previewItem);
        } else {
          Alert.alert(
            `✅ Carrefour.fr OK (HTTP ${res.status})`,
            `${fullName}\n${noteParts.join(' · ')}\nImage : ${fullImageUrl || 'aucune'}`
          );
        }
      } catch {
        Alert.alert(
          `❌ Carrefour.fr Bloqué (HTTP ${res.status})`,
          rawText.slice(0, 280)
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Carrefour.fr', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingCarrefourFr(false);
    }
  };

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

  const handleOpenBarcodeDebug = () => {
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
            {canDebug && debugMode && (
              <>
                {onChangeDebugProOverride && (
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

                {onOpenBarcodeLookupDebug && (
                  <TouchableOpacity
                    style={styles.globalMenuItem}
                    onPress={handleOpenBarcodeDebug}
                  >
                    <View
                      style={[
                        styles.menuIconCircle,
                        { backgroundColor: '#CCFBF1' },
                      ]}
                    >
                      <Ionicons
                        name="barcode-outline"
                        size={20}
                        color="#0F766E"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.globalMenuItemTitle}>
                        Test Lookup Codes-Barres
                      </Text>
                      <Text style={styles.globalMenuItemSub}>
                        CAG · CBE · DEL · Pipeline
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}

                <View style={styles.debugPlanWrapper}>
                  <TouchableOpacity
                    style={styles.delhaizeTestBtn}
                    onPress={handleTestDelhaizeApi}
                    disabled={testingDelhaize}
                  >
                    {testingDelhaize ? (
                      <ActivityIndicator size="small" color="#4338CA" />
                    ) : (
                      <Ionicons name="flask-outline" size={16} color="#4338CA" />
                    )}
                    <Text style={styles.delhaizeTestBtnText}>
                      {testingDelhaize
                        ? 'Test Delhaize en cours...'
                        : 'Tester API Delhaize (EAN)'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.carrefourTestBtn}
                    onPress={handleTestCarrefourApi}
                    disabled={testingCarrefour}
                  >
                    {testingCarrefour ? (
                      <ActivityIndicator size="small" color="#1D4ED8" />
                    ) : (
                      <Ionicons name="flask-outline" size={16} color="#1D4ED8" />
                    )}
                    <Text style={styles.carrefourTestBtnText}>
                      {testingCarrefour
                        ? 'Test Carrefour.be en cours...'
                        : 'Tester API Carrefour.be (EAN)'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.carrefourFrTestBtn}
                    onPress={handleTestCarrefourFrApi}
                    disabled={testingCarrefourFr}
                  >
                    {testingCarrefourFr ? (
                      <ActivityIndicator size="small" color="#0369A1" />
                    ) : (
                      <Ionicons name="flask-outline" size={16} color="#0369A1" />
                    )}
                    <Text style={styles.carrefourFrTestBtnText}>
                      {testingCarrefourFr
                        ? 'Test Carrefour.fr en cours...'
                        : 'Tester API Carrefour.fr (EAN)'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.menuDivider} />
              </>
            )}

            {(user?.isAnonymous || (canDebug && debugMode)) && (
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
  debugPlanWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 6,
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
    paddingVertical: 6,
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
  delhaizeTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  delhaizeTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
  },
  carrefourTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  carrefourTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  carrefourFrTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  carrefourFrTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  versionFooterText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
    paddingTop: 8,
    paddingBottom: 2,
  },
});