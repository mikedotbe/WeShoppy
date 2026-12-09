import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  formatEuroPrice,
  getBofrostLineTotal,
} from '../utils/bofrostTotals';
import { t } from '../i18n/translations';

export default function BofrostItemRow({
  item,
  language = 'fr',
  locale = null,
  onToggleChecked,
  onChangeQuantity,
  onOpenDetail,
  onDelete,
}) {
  const resolvedLocale =
    locale ||
    (language === 'nl' ? 'nl-BE' : language === 'en' ? 'en-BE' : 'fr-BE');

  const qty = Number(item.quantity) || 1;
  const lineTotal = getBofrostLineTotal(item);
  const isChecked = Boolean(item.checked);
  const hasUnitPrice =
    item.unitPrice !== null &&
    item.unitPrice !== undefined &&
    !Number.isNaN(Number(item.unitPrice));

  return (
    <View style={[styles.row, isChecked && styles.rowChecked]}>
      <TouchableOpacity
        onPress={() => onToggleChecked?.(item)}
        style={[styles.checkbox, isChecked && styles.checkboxChecked]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked }}
      >
        {isChecked && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onOpenDetail?.(item)}
        style={styles.mainTouchable}
      >
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.thumb}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Ionicons name="snow-outline" size={20} color="#94A3B8" />
          </View>
        )}

        <View style={styles.infoCol}>
          <Text
            style={[styles.name, isChecked && styles.nameChecked]}
            numberOfLines={2}
          >
            {item.name}
          </Text>

          <View style={styles.actionsLine}>
            <View style={styles.qtyGroup}>
              <TouchableOpacity
                onPress={() => onChangeQuantity?.(item, -1)}
                style={styles.qtyBtn}
              >
                <Text style={styles.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyText}>{qty} p</Text>
              <TouchableOpacity
                onPress={() => onChangeQuantity?.(item, 1)}
                style={styles.qtyBtn}
              >
                <Text style={styles.qtyBtnText}>+</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.priceBlock}>
              <Text style={styles.priceText}>
                {lineTotal !== null
                  ? formatEuroPrice(lineTotal, resolvedLocale)
                  : t(language, 'bofrostPriceNA')}
              </Text>
              {qty > 1 && hasUnitPrice && (
                <Text style={styles.unitPriceText}>
                  {formatEuroPrice(Number(item.unitPrice), resolvedLocale)}{' '}
                  {t(language, 'bofrostPerPieceSuffix')}
                </Text>
              )}
            </View>

            {onDelete && (
              <TouchableOpacity
                onPress={() => onDelete(item)}
                style={styles.deleteBtn}
              >
                <Ionicons name="trash-outline" size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.metaLine}>
            {item.bofrostCode ? (
              <Text style={styles.codeTag}>#{item.bofrostCode}</Text>
            ) : null}
            {item.grammage ? (
              <Text style={styles.grammageText} numberOfLines={1}>
                {item.grammage}
              </Text>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowChecked: {
    backgroundColor: '#F8FAFC',
    opacity: 0.8,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#00417A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: '#00A878',
    borderColor: '#00A878',
  },
  mainTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  thumbPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 5,
  },
  nameChecked: {
    textDecorationLine: 'line-through',
    color: '#64748B',
  },
  actionsLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  qtyGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00417A',
    minWidth: 28,
    textAlign: 'center',
  },
  priceBlock: {
    alignItems: 'center',
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#00417A',
  },
  unitPriceText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  codeTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00417A',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  grammageText: {
    fontSize: 11,
    color: '#64748B',
    flexShrink: 1,
  },
  deleteBtn: {
    padding: 4,
  },
});