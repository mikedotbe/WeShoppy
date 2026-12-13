import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  fetchBofrostProductsByCodes,
  getBofrostPreset,
} from '../services/bofrostService';
import { formatEuroPrice } from '../utils/bofrostTotals';
import { t } from '../i18n/translations';

const DETAIL_FALLBACK_LABELS = {
  fr: {
    noImage: 'Aucune image',
    defaultName: 'Article bofrost*',
    pricePerPiece: 'Prix par pièce (sachet/boîte)',
    packaging: 'Conditionnement',
    labelsAndCerts: 'Labels & certifications',
    unavailableDetail: 'Fiche détaillée indisponible pour cet article.',
    loadError: 'Impossible de charger les détails bofrost*.',
  },
  nl: {
    noImage: 'Geen afbeelding',
    defaultName: 'bofrost*-artikel',
    pricePerPiece: 'Prijs per stuk (zak/doos)',
    packaging: 'Verpakking',
    labelsAndCerts: 'Labels & certificeringen',
    unavailableDetail: 'Gedetailleerde productfiche niet beschikbaar voor dit artikel.',
    loadError: 'Kan bofrost*-details niet laden.',
  },
  en: {
    noImage: 'No image',
    defaultName: 'bofrost* item',
    pricePerPiece: 'Price per piece (bag/box)',
    packaging: 'Packaging',
    labelsAndCerts: 'Labels & certifications',
    unavailableDetail: 'Detailed product sheet unavailable for this item.',
    loadError: 'Unable to load bofrost* details.',
  },
};

export default function BofrostProductDetailModal({
  visible,
  onClose,
  item = null,
  sitePresetId = 'be-fr',
  language = 'fr',
  locale = null,
  onAddOrIncrement = null,
}) {
  const [detailData, setDetailData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const resolvedLocale =
    locale ||
    (language === 'nl' ? 'nl-BE' : language === 'en' ? 'en-BE' : 'fr-BE');

  const labels = DETAIL_FALLBACK_LABELS[language] || DETAIL_FALLBACK_LABELS.fr;

  const code = useMemo(() => {
    const raw = item?.bofrostCode ?? item?.code ?? null;
    return raw != null && String(raw).trim() !== '' ? String(raw).trim() : null;
  }, [item]);

  const effectivePresetId =
    item?.sitePresetId || sitePresetId || 'be-fr';
  const preset = useMemo(
    () => getBofrostPreset(effectivePresetId),
    [effectivePresetId]
  );

  useEffect(() => {
    let active = true;

    if (!visible || !code) {
      setDetailData(null);
      setErrorMsg(null);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setErrorMsg(null);

    fetchBofrostProductsByCodes(code, effectivePresetId)
      .then((map) => {
        if (!active) return;
        const product = map?.[code] || null;
        if (!product) {
          setErrorMsg(labels.unavailableDetail);
        }
        setDetailData(product);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err?.message || labels.loadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [visible, code, effectivePresetId, labels.unavailableDetail, labels.loadError]);

  const merged = useMemo(() => {
    const base = item || {};
    const extra = detailData || {};
    return {
      ...base,
      ...extra,
      bofrostCode: extra.bofrostCode || code,
      name: extra.name || base.name || labels.defaultName,
      category: extra.category || base.category || 'Surgelés',
      categoryPath: extra.categoryPath || extra.category || base.category || null,
      grammage: extra.grammage || base.grammage || null,
      basePriceText: extra.basePriceText || base.basePriceText || null,
      unitPrice:
        extra.unitPrice !== null && extra.unitPrice !== undefined
          ? extra.unitPrice
          : base.unitPrice ?? null,
      unit: 'p',
      detailImage:
        extra.detailImage ||
        extra.image ||
        base.detailImage ||
        base.image ||
        null,
      badges: Array.isArray(extra.badges) ? extra.badges : [],
      allergens: Array.isArray(extra.allergens) ? extra.allergens : [],
    };
  }, [item, detailData, code, labels.defaultName]);

  const priceDisplay =
    merged.unitPrice !== null && merged.unitPrice !== undefined
      ? formatEuroPrice(merged.unitPrice, resolvedLocale)
      : merged.formattedPrice || t(language, 'bofrostPriceNA');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerMeta}>
              <Text style={styles.presetPill}>{preset.label}</Text>
              {merged.bofrostCode && (
                <Text style={styles.codeBadge}>#{merged.bofrostCode}</Text>
              )}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel={t(language, 'close')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {merged.detailImage ? (
              <Image
                source={{ uri: merged.detailImage }}
                style={styles.heroImage}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.heroPlaceholder}>
                <Text style={styles.placeholderText}>{labels.noImage}</Text>
              </View>
            )}

            <Text style={styles.title}>{merged.name}</Text>

            {merged.categoryPath && (
              <Text style={styles.categoryText}>{merged.categoryPath}</Text>
            )}

            <View style={styles.priceCard}>
              <View>
                <Text style={styles.priceLabel}>{labels.pricePerPiece}</Text>
                <Text style={styles.priceValue}>{priceDisplay}</Text>
                {merged.basePriceText && (
                  <Text style={styles.basePriceText}>{merged.basePriceText}</Text>
                )}
              </View>
              {merged.grammage && (
                <View style={styles.grammageBox}>
                  <Text style={styles.grammageLabel}>{labels.packaging}</Text>
                  <Text style={styles.grammageValue}>{merged.grammage}</Text>
                </View>
              )}
            </View>

            {loading && (
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color="#00417A" />
                <Text style={styles.statusText}>
                  {t(language, 'bofrostLoadingDetails')}
                </Text>
              </View>
            )}

            {!loading && errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {merged.badges.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{labels.labelsAndCerts}</Text>
                <View style={styles.badgesWrap}>
                  {merged.badges.map((badge, idx) => (
                    <View
                      key={`${badge.code || badge.text || idx}`}
                      style={styles.badgeChip}
                    >
                      {badge.imageUrl && (
                        <Image
                          source={{ uri: badge.imageUrl }}
                          style={styles.badgeIcon}
                          resizeMode="contain"
                        />
                      )}
                      <Text style={styles.badgeText}>
                        {badge.text || badge.description || badge.code}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {merged.salesInfo ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t(language, 'bofrostDescriptionLabel')}
                </Text>
                <Text style={styles.bodyText}>{merged.salesInfo}</Text>
              </View>
            ) : null}

            {merged.allergens.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t(language, 'bofrostAllergensLabel')}
                </Text>
                <View style={styles.allergensWrap}>
                  {merged.allergens.map((allergen) => (
                    <View key={allergen} style={styles.allergenTag}>
                      <Text style={styles.allergenText}>{allergen}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {merged.ingredientInfo ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t(language, 'bofrostIngredientsLabel')}
                </Text>
                <Text style={styles.bodyText}>{merged.ingredientInfo}</Text>
              </View>
            ) : null}

            {merged.productOriginInfo ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t(language, 'bofrostOriginLabel')}
                </Text>
                <Text style={styles.bodyText}>{merged.productOriginInfo}</Text>
              </View>
            ) : null}

            {merged.storageInfo ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t(language, 'bofrostStorageLabel')}
                </Text>
                <Text style={styles.bodyText}>{merged.storageInfo}</Text>
              </View>
            ) : null}

            {merged.salesCompany ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t(language, 'bofrostDistributorLabel')}
                </Text>
                <Text style={styles.bodyText}>{merged.salesCompany}</Text>
              </View>
            ) : null}
          </ScrollView>

          {onAddOrIncrement && (
            <View style={styles.footer}>
              <TouchableOpacity
                onPress={() => onAddOrIncrement(merged)}
                style={styles.addBtn}
              >
                <Text style={styles.addBtnText}>
                  {t(language, 'bofrostAddOneMoreBtn')}
                </Text>
              </TouchableOpacity>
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
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '90%',
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  headerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  presetPill: {
    backgroundColor: '#E6F4F1',
    color: '#007A57',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  codeBadge: {
    backgroundColor: '#F1F5F9',
    color: '#334155',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  heroImage: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    marginBottom: 14,
  },
  heroPlaceholder: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  placeholderText: {
    color: '#64748B',
    fontSize: 13,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  priceCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  priceLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  priceValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#00417A',
    marginTop: 2,
  },
  basePriceText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  grammageBox: {
    alignItems: 'flex-end',
  },
  grammageLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  grammageValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  statusText: {
    fontSize: 12,
    color: '#475569',
  },
  errorBox: {
    marginTop: 14,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
  },
  section: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#334155',
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeIcon: {
    width: 16,
    height: 16,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  allergensWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  allergenTag: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  allergenText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  footer: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  addBtn: {
    backgroundColor: '#00417A',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});