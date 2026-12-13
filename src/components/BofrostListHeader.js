import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  computeBofrostTotals,
  formatEuroPrice,
} from '../utils/bofrostTotals';
import { getBofrostPreset } from '../services/bofrostService';
import { t } from '../i18n/translations';

const DELIVERY_LABELS = {
  fr: {
    nextPrefix: 'Passage',
    setPrompt: 'Définir le prochain passage',
    today: "Aujourd'hui",
    tomorrow: 'Demain',
    inDays: (d) => `Dans ${d} j.`,
    overdue: 'Date passée',
  },
  nl: {
    nextPrefix: 'Volgende',
    setPrompt: 'Volgende levering instellen',
    today: 'Vandaag',
    tomorrow: 'Morgen',
    inDays: (d) => `Over ${d} d.`,
    overdue: 'Datum voorbij',
  },
  en: {
    nextPrefix: 'Next',
    setPrompt: 'Set next delivery date',
    today: 'Today',
    tomorrow: 'Tomorrow',
    inDays: (d) => `In ${d} d.`,
    overdue: 'Past date',
  },
};

function parseIsoDateLocal(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const parts = isoStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function getDaysDiffFromToday(targetDate) {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetMidnight = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate()
  );
  return Math.round(
    (targetMidnight.getTime() - todayMidnight.getTime()) / 86400000
  );
}

export default function BofrostListHeader({
  items = [],
  sitePresetId = 'be-fr',
  language = 'fr',
  locale = null,
  nextDeliveryDate = null,
  canEditDate = false,
  onPressDeliveryDate = null,
  onPressMissingPrices = null,
  style = null,
}) {
  const [expanded, setExpanded] = useState(false);

  const resolvedLocale =
    locale ||
    (language === 'nl' ? 'nl-BE' : language === 'en' ? 'en-BE' : 'fr-BE');

  const deliveryCopy = DELIVERY_LABELS[language] || DELIVERY_LABELS.fr;
  const preset = useMemo(() => getBofrostPreset(sitePresetId), [sitePresetId]);
  const totals = useMemo(() => computeBofrostTotals(items), [items]);

  const deliveryDisplay = useMemo(() => {
    const parsed = parseIsoDateLocal(nextDeliveryDate);
    if (!parsed) return null;

    const diffDays = getDaysDiffFromToday(parsed);
    const formattedDate = parsed.toLocaleDateString(resolvedLocale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

    let countdownLabel = deliveryCopy.inDays(diffDays);
    let tone = 'upcoming'; // 'upcoming' | 'imminent' | 'overdue'

    if (diffDays === 0) {
      countdownLabel = deliveryCopy.today;
      tone = 'imminent';
    } else if (diffDays === 1) {
      countdownLabel = deliveryCopy.tomorrow;
      tone = 'imminent';
    } else if (diffDays < 0) {
      countdownLabel = deliveryCopy.overdue;
      tone = 'overdue';
    }

    return {
      formattedDate,
      countdownLabel,
      tone,
    };
  }, [nextDeliveryDate, resolvedLocale, deliveryCopy]);

  const interactiveDate = Boolean(canEditDate && onPressDeliveryDate);

  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.topRow}
      >
        <View style={styles.titleBlock}>
          <Text style={styles.totalLabel}>
            {t(language, 'bofrostTotalLabel')}
          </Text>
          <Text style={styles.totalValue}>
            {formatEuroPrice(totals.totalAmount, resolvedLocale)}
          </Text>
        </View>

        <View style={styles.rightBlock}>
          <View style={styles.presetBadge}>
            <Text style={styles.presetText}>{preset.label}</Text>
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color="#64748B"
            style={styles.expandIcon}
          />
        </View>
      </TouchableOpacity>

      {(deliveryDisplay || interactiveDate) && (
        <TouchableOpacity
          activeOpacity={interactiveDate ? 0.75 : 1}
          disabled={!interactiveDate}
          onPress={onPressDeliveryDate}
          style={[
            styles.deliveryRow,
            deliveryDisplay?.tone === 'imminent' && styles.deliveryRowImminent,
            deliveryDisplay?.tone === 'overdue' && styles.deliveryRowOverdue,
            !deliveryDisplay && styles.deliveryRowEmpty,
          ]}
        >
          <View style={styles.deliveryLeft}>
            <Ionicons
              name="calendar-outline"
              size={15}
              color={
                deliveryDisplay?.tone === 'imminent'
                  ? '#007A57'
                  : deliveryDisplay?.tone === 'overdue'
                  ? '#B45309'
                  : '#00417A'
              }
            />
            {deliveryDisplay ? (
              <Text
                style={[
                  styles.deliveryText,
                  deliveryDisplay.tone === 'imminent' &&
                    styles.deliveryTextImminent,
                  deliveryDisplay.tone === 'overdue' &&
                    styles.deliveryTextOverdue,
                ]}
                numberOfLines={1}
              >
                {deliveryCopy.nextPrefix} :{' '}
                <Text style={styles.deliveryDateBold}>
                  {deliveryDisplay.formattedDate}
                </Text>
              </Text>
            ) : (
              <Text style={styles.deliveryPromptText} numberOfLines={1}>
                {deliveryCopy.setPrompt}
              </Text>
            )}
          </View>

          <View style={styles.deliveryRight}>
            {deliveryDisplay && (
              <View
                style={[
                  styles.countdownPill,
                  deliveryDisplay.tone === 'imminent' &&
                    styles.countdownPillImminent,
                  deliveryDisplay.tone === 'overdue' &&
                    styles.countdownPillOverdue,
                ]}
              >
                <Text
                  style={[
                    styles.countdownPillText,
                    deliveryDisplay.tone === 'imminent' &&
                      styles.countdownPillTextImminent,
                    deliveryDisplay.tone === 'overdue' &&
                      styles.countdownPillTextOverdue,
                  ]}
                >
                  {deliveryDisplay.countdownLabel}
                </Text>
              </View>
            )}
            {interactiveDate && (
              <Ionicons
                name="pencil-outline"
                size={14}
                color="#64748B"
                style={{ marginLeft: 6 }}
              />
            )}
          </View>
        </TouchableOpacity>
      )}

      {expanded && (
        <View style={styles.breakdownRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>
              {t(language, 'bofrostRemainingLabel')}
            </Text>
            <Text style={styles.remainingValue}>
              {formatEuroPrice(totals.remainingAmount, resolvedLocale)}
            </Text>
            <Text style={styles.piecesSubtext}>
              {totals.remainingPieces}{' '}
              {totals.remainingPieces === 1
                ? t(language, 'bofrostPieceSingular')
                : t(language, 'bofrostPiecePlural')}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>
              {t(language, 'bofrostCheckedLabel')}
            </Text>
            <Text style={styles.checkedValue}>
              {formatEuroPrice(totals.checkedAmount, resolvedLocale)}
            </Text>
            <Text style={styles.piecesSubtext}>
              {totals.checkedPieces}{' '}
              {totals.checkedPieces === 1
                ? t(language, 'bofrostPieceSingular')
                : t(language, 'bofrostPiecePlural')}
            </Text>
          </View>
        </View>
      )}

      {totals.missingPriceCount > 0 && (
        <TouchableOpacity
          activeOpacity={onPressMissingPrices ? 0.75 : 1}
          disabled={!onPressMissingPrices}
          onPress={onPressMissingPrices}
          style={styles.warningBanner}
        >
          <Text style={styles.warningText}>
            {t(
              language,
              totals.missingPriceCount === 1
                ? 'bofrostMissingPriceSingle'
                : 'bofrostMissingPricePlural',
              { count: totals.missingPriceCount }
            )}
          </Text>
          {onPressMissingPrices && (
            <Text style={styles.warningAction}>
              {t(language, 'bofrostViewAction')}
            </Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 12,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  titleBlock: {
    flex: 1,
    paddingRight: 8,
  },
  rightBlock: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  expandIcon: {
    marginTop: 6,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#00417A',
    marginTop: 2,
  },
  presetBadge: {
    backgroundColor: '#E6F4F1',
    borderColor: '#00A878',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#007A57',
  },
  deliveryRow: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#F0F7FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  deliveryRowImminent: {
    backgroundColor: '#E6F4F1',
    borderColor: '#00A878',
  },
  deliveryRowOverdue: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  deliveryRowEmpty: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
  },
  deliveryLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deliveryRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deliveryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#00417A',
    flexShrink: 1,
  },
  deliveryTextImminent: {
    color: '#007A57',
  },
  deliveryTextOverdue: {
    color: '#92400E',
  },
  deliveryDateBold: {
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  deliveryPromptText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  countdownPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countdownPillImminent: {
    backgroundColor: '#00A878',
  },
  countdownPillOverdue: {
    backgroundColor: '#FDE68A',
  },
  countdownPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00417A',
  },
  countdownPillTextImminent: {
    color: '#FFFFFF',
  },
  countdownPillTextOverdue: {
    color: '#92400E',
  },
  breakdownRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: '#CBD5E1',
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  remainingValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  checkedValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#00A878',
    marginTop: 2,
  },
  piecesSubtext: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  warningBanner: {
    marginTop: 10,
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  warningAction: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    marginLeft: 8,
  },
});
