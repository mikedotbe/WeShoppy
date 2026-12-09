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

export default function BofrostListHeader({
  items = [],
  sitePresetId = 'be-fr',
  locale = 'fr-BE',
  onPressMissingPrices = null,
  style = null,
}) {
  const [expanded, setExpanded] = useState(false);

  const preset = useMemo(() => getBofrostPreset(sitePresetId), [sitePresetId]);
  const totals = useMemo(() => computeBofrostTotals(items), [items]);

  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.topRow}
      >
        <View style={styles.titleBlock}>
          <Text style={styles.totalLabel}>Total bofrost*</Text>
          <Text style={styles.totalValue}>
            {formatEuroPrice(totals.totalAmount, locale)}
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

      {expanded && (
        <View style={styles.breakdownRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Restant</Text>
            <Text style={styles.remainingValue}>
              {formatEuroPrice(totals.remainingAmount, locale)}
            </Text>
            <Text style={styles.piecesSubtext}>
              {totals.remainingPieces} {totals.remainingPieces === 1 ? 'pièce' : 'pièces'}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Coché</Text>
            <Text style={styles.checkedValue}>
              {formatEuroPrice(totals.checkedAmount, locale)}
            </Text>
            <Text style={styles.piecesSubtext}>
              {totals.checkedPieces} {totals.checkedPieces === 1 ? 'pièce' : 'pièces'}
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
            {totals.missingPriceCount}{' '}
            {totals.missingPriceCount === 1
              ? 'article sans prix'
              : 'articles sans prix'}{' '}
            — total partiel
          </Text>
          {onPressMissingPrices && (
            <Text style={styles.warningAction}>Voir</Text>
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
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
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