import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { t } from '../i18n/translations';

/**
 * Modale affichée lorsqu'un ISBN (978/979) est introuvable dans la liste supermarché
 * mais reconnu via bookService (Librairie Club / Open Library / BnF).
 */
export default function BookDetectedModal({
  visible,
  book,
  clubList = null,
  activeListName = '',
  language = 'fr',
  createClubLocked = false,
  onAddToClubList,
  onCreateClubListAndAdd,
  onKeepInActiveList,
  onClose,
}) {
  const [submitting, setSubmitting] = useState(false);

  if (!book) return null;

  const title =
    book.productName || book.name || t(language, 'bookDetectedFallbackTitle');
  const author = book.brand || null;
  const listLabel = activeListName || t(language, 'bookDetectedThisList');
  const sourceLabel =
    book.source === 'club'
      ? 'Librairie Club'
      : book.source === 'ol'
      ? 'Open Library'
      : book.source === 'bnf'
      ? 'BnF'
      : 'ISBN';

  const handleAddToClub = async () => {
    if (!clubList || submitting) return;
    setSubmitting(true);
    try {
      await onAddToClubList?.(book, clubList);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAndAdd = async () => {
    if (submitting || !onCreateClubListAndAdd) return;
    setSubmitting(true);
    try {
      await onCreateClubListAndAdd(book);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* En-tête */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.bookBadge}>
                <Ionicons name="book-outline" size={16} color="#4338CA" />
              </View>
              <Text style={styles.headerTitle}>
                {t(language, 'bookDetectedTitle')}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Pochette + métadonnées */}
          <View style={styles.contentRow}>
            {book.image ? (
              <Image source={{ uri: book.image }} style={styles.cover} />
            ) : (
              <View style={styles.coverPlaceholder}>
                <Ionicons name="book" size={34} color="#94A3B8" />
              </View>
            )}

            <View style={styles.infoCol}>
              <Text style={styles.bookTitle} numberOfLines={3}>
                {title}
              </Text>
              {author ? (
                <Text style={styles.bookAuthor} numberOfLines={2}>
                  {author}
                </Text>
              ) : null}

              <View style={styles.metaRow}>
                <Text style={styles.isbnText}>ISBN {book.barcode}</Text>
                <View style={styles.sourcePill}>
                  <Text style={styles.sourcePillText}>{sourceLabel}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Message contextuel */}
          <Text style={styles.helperText}>
            {clubList
              ? t(language, 'bookDetectedMsgExisting', {
                  listName: listLabel,
                  clubListName: clubList.name,
                })
              : t(language, 'bookDetectedMsgCreate', {
                  listName: listLabel,
                })}
          </Text>

          {/* Boutons d'action */}
          <View style={styles.actionsCol}>
            {clubList ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                activeOpacity={0.85}
                disabled={submitting}
                onPress={handleAddToClub}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="bookmark-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText} numberOfLines={1}>
                      {t(language, 'bookDetectedAddToClub', {
                        clubListName: clubList.name,
                      })}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              onCreateClubListAndAdd && (
                <TouchableOpacity
                  style={createClubLocked ? styles.lockedBtn : styles.primaryBtn}
                  activeOpacity={0.85}
                  disabled={submitting}
                  onPress={handleCreateAndAdd}
                >
                  {submitting ? (
                    <ActivityIndicator
                      size="small"
                      color={createClubLocked ? '#64748B' : '#FFFFFF'}
                    />
                  ) : (
                    <>
                      <Ionicons
                        name={
                          createClubLocked ? 'lock-closed-outline' : 'add-outline'
                        }
                        size={17}
                        color={createClubLocked ? '#64748B' : '#FFFFFF'}
                      />
                      <Text
                        style={
                          createClubLocked
                            ? styles.lockedBtnText
                            : styles.primaryBtnText
                        }
                        numberOfLines={1}
                      >
                        {t(language, 'bookDetectedCreateClubAndAdd')}
                      </Text>
                      {createClubLocked && (
                        <View style={styles.proBadge}>
                          <Ionicons name="diamond" size={10} color="#FFFFFF" />
                          <Text style={styles.proBadgeText}>PRO</Text>
                        </View>
                      )}
                    </>
                  )}
                </TouchableOpacity>
              )
            )}

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              disabled={submitting}
              onPress={() => onKeepInActiveList?.(book)}
            >
              <Ionicons name="add-circle-outline" size={18} color="#0F172A" />
              <Text style={styles.secondaryBtnText} numberOfLines={1}>
                {t(language, 'bookDetectedKeepInActive')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelBtn}
              disabled={submitting}
              onPress={onClose}
            >
              <Text style={styles.cancelBtnText}>{t(language, 'cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bookBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  contentRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
  },
  cover: {
    width: 82,
    height: 118,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    resizeMode: 'cover',
  },
  coverPlaceholder: {
    width: 82,
    height: 118,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoCol: {
    flex: 1,
    justifyContent: 'center',
    gap: 5,
  },
  bookTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 20,
  },
  bookAuthor: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  isbnText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  sourcePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sourcePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  helperText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 16,
  },
  actionsCol: {
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#4338CA',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  lockedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  lockedBtnText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  proBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  secondaryBtnText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  cancelBtnText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
});