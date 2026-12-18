import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor } from '../constants/colors';

/**
 * Extrait proprement Titre et Auteur même si l'article a été enregistré
 * au format combiné "Titre — Auteur".
 */
function splitBookTitleAndAuthor(item) {
  const rawName = String(item?.name || '').trim();
  if (item?.productName) {
    return {
      title: String(item.productName).trim(),
      author: item.brand ? String(item.brand).trim() : null,
    };
  }
  if (rawName.includes(' — ')) {
    const [titlePart, ...rest] = rawName.split(' — ');
    return {
      title: titlePart.trim(),
      author: item?.brand || rest.join(' — ').trim() || null,
    };
  }
  return {
    title: rawName,
    author: item?.brand ? String(item.brand).trim() : null,
  };
}

export default function BookItemRow({
  item,
  tagColor = '#4338CA',
  canMove = false,
  onMove,
  onCheckPress,
  onEditPress,
  onDelete,
}) {
  if (!item) return null;

  const checked = Boolean(item.checked);
  const { title, author } = splitBookTitleAndAuthor(item);

  const priceText =
    item.priceFormatted ||
    (typeof item.price === 'number'
      ? `${item.price.toFixed(2).replace('.', ',')} €`
      : null);

  const formatText = item.bookFormat || item.packaging || null;
  const tagText = String(item.tag || '').trim();
  const noteText = String(item.note || '').trim();

  return (
    <View style={[styles.row, checked && styles.rowChecked]}>
      {/* Case à cocher */}
      <TouchableOpacity
        style={styles.checkBtn}
        onPress={() => onCheckPress?.(item)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 6 }}
      >
        <Ionicons
          name={checked ? 'checkbox' : 'square-outline'}
          size={24}
          color={checked ? '#10B981' : '#94A3B8'}
        />
      </TouchableOpacity>

      {/* Couverture portrait */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onEditPress?.(item)}
        style={styles.coverWrap}
      >
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.cover} />
        ) : (
          <View style={styles.coverPlaceholder}>
            <Ionicons name="book-outline" size={20} color="#94A3B8" />
          </View>
        )}
      </TouchableOpacity>

      {/* Infos livre : Titre -> Auteur -> Prix / Format */}
      <TouchableOpacity
        style={styles.infoCol}
        activeOpacity={0.75}
        onPress={() => onEditPress?.(item)}
      >
        <Text
          style={[styles.title, checked && styles.titleChecked]}
          numberOfLines={2}
        >
          {title}
        </Text>

        {author ? (
          <Text
            style={[styles.author, checked && styles.textMuted]}
            numberOfLines={1}
          >
            {author}
          </Text>
        ) : null}

        {(priceText || formatText || tagText) && (
          <View style={styles.metaRow}>
            {priceText ? (
              <View style={styles.pricePill}>
                <Text style={styles.priceText}>{priceText}</Text>
              </View>
            ) : null}

            {formatText ? (
              <View style={styles.formatPill}>
                <Text style={styles.formatText} numberOfLines={1}>
                  {formatText}
                </Text>
              </View>
            ) : null}

            {tagText ? (
              <View style={[styles.tagPill, { backgroundColor: tagColor }]}>
                <Text
                  style={[
                    styles.tagText,
                    { color: getContrastTextColor(tagColor) },
                  ]}
                  numberOfLines={1}
                >
                  {tagText}
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {noteText ? (
          <Text style={styles.noteText} numberOfLines={1}>
            {noteText}
          </Text>
        ) : null}
      </TouchableOpacity>

      {/* Actions discrètes (déplacer / supprimer), sans + quantité */}
      <View style={styles.actionsCol}>
        {canMove && onMove ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => onMove(item)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="swap-horizontal-outline" size={18} color="#64748B" />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => onDelete?.(item.id)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowChecked: {
    backgroundColor: '#F8FAFC',
    opacity: 0.72,
  },
  checkBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverWrap: {
    borderRadius: 6,
    overflow: 'hidden',
  },
  cover: {
    width: 42,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    resizeMode: 'cover',
  },
  coverPlaceholder: {
    width: 42,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 18,
  },
  titleChecked: {
    textDecorationLine: 'line-through',
    color: '#64748B',
  },
  author: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  textMuted: {
    color: '#94A3B8',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  pricePill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priceText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  formatPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  formatText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
  },
  tagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  noteText: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
    marginTop: 1,
  },
  actionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    padding: 5,
  },
});