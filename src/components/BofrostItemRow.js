import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import {
  formatEuroPrice,
  getBofrostLineTotal,
} from '../utils/bofrostTotals';

export default function BofrostItemRow({
  item,
  locale = 'fr-BE',
  onToggleChecked,
  onChangeQuantity,
  onOpenDetail,
  onDelete,
}) {
  const qty = Number(item.quantity) || 1;
  const lineTotal = getBofrostLineTotal(item);
  const isChecked = Boolean(item.checked);

  return (
    <View style={[styles.row, isChecked && styles.rowChecked]}>
      <TouchableOpacity
        onPress={() => onToggleChecked?.(item)}
        style={[styles.checkbox, isChecked && styles.checkboxChecked]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked }}
      >
        {isChecked && <Text style={styles.checkmark}>✓</Text>}
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onOpenDetail?.(item)}
        style={styles.contentTouchable}
      >
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.thumb}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Text style={styles.thumbPlaceholderText}>—</Text>
          </View>
        )}

        <View style={styles.meta}>
          <Text
            style={[styles.name, isChecked && styles.nameChecked]}
            numberOfLines={2}
          >
            {item.name}
          </Text>

          <View style={styles.badgesLine}>
            {item.bofrostCode ? (
              <Text style={styles.codeTag}>#{item.bofrostCode}</Text>
            ) : null}
            {item.category ? (
              <Text style={styles.categoryText} numberOfLines={1}>
                {item.category}
              </Text>
            ) : null}
          </View>

          <View style={styles.priceLine}>
            {item.grammage ? (
              <Text style={styles.grammageText} numberOfLines={1}>
                {item.grammage}
              </Text>
            ) : null}
            <Text style={styles.priceText}>
              {lineTotal !== null
                ? formatEuroPrice(lineTotal, locale)
                : 'Prix N/A'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      <View style={styles.qtyControls}>
        <TouchableOpacity
          onPress={() => onChangeQuantity?.(item, -1)}
          style={styles.qtyBtn}
        >
          <Text style={styles.qtyBtnText}>−</Text>
        </TouchableOpacity>

        <Text style={styles.qtyValue}>
          {qty} {qty === 1 ? 'p' : 'p'}
        </Text>

        <TouchableOpacity
          onPress={() => onChangeQuantity?.(item, 1)}
          style={styles.qtyBtn}
        >
          <Text style={styles.qtyBtnText}>+</Text>
        </TouchableOpacity>

        {onDelete && (
          <TouchableOpacity
            onPress={() => onDelete(item)}
            style={styles.deleteBtn}
          >
            <Text style={styles.deleteText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    marginHorizontal: 12,
    marginVertical: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowChecked: {
    backgroundColor: '#F8FAFC',
    opacity: 0.85,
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
  checkmark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  contentTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  thumbPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '700',
  },
  meta: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  nameChecked: {
    textDecorationLine: 'line-through',
    color: '#64748B',
  },
  badgesLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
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
  categoryText: {
    flex: 1,
    fontSize: 11,
    color: '#64748B',
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  grammageText: {
    flex: 1,
    fontSize: 11,
    color: '#475569',
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#00417A',
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 6,
    gap: 4,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  deleteBtn: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  deleteText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '700',
  },
});