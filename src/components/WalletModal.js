import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getWalletSelectableStores,
  getStoreById,
  getLoyaltyNetworkForStore,
  getLoyaltyNetworkPartners,
  resolvePersonalLoyaltyCard,
  normalizeStoreSearchText,
} from '../constants/stores';
import { getContrastTextColor } from '../constants/colors';
import StoreLogo from './StoreLogo';
import { getStoreSvgColor } from './StoreStickerWatermark';
import { t } from '../i18n/translations';

function formatCardNumberDisplay(numStr) {
  const clean = String(numStr || '').trim();
  if (/^\d{8,}$/.test(clean)) {
    return clean.replace(/(.{4})/g, '$1 ').trim();
  }
  return clean;
}

export default function WalletModal({
  visible,
  personalCards = {},
  lists = [],
  language = 'en',
  onSelectCard,
  onAddNewCardForStore,
  onClose,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [addingStoreMode, setAddingStoreMode] = useState(false);

  // Compile all cards: personal + shared lists, deduplicated by (store/network + card number)
  const allSavedCards = useMemo(() => {
    const entries = [];
    const seenNetworks = new Set();
    const personalEntryByDedupKey = new Map();
    const sharedEntryByDedupKey = new Map();

    const normalizeCardNum = (num) => String(num || '').trim();

    // 1. Personal cards (users/{uid}.loyaltyCards)
    Object.entries(personalCards || {}).forEach(([storeId, card]) => {
      if (!card?.number) return;
      const network = getLoyaltyNetworkForStore(storeId);
      if (network) {
        if (seenNetworks.has(network.id)) return;
        seenNetworks.add(network.id);
        const canonicalId = network.canonicalCardStoreId;
        const resolvedCard =
          resolvePersonalLoyaltyCard(personalCards, canonicalId)?.card || card;
        const canonicalStore = getStoreById(canonicalId);
        const entry = {
          key: `personal_${canonicalId}`,
          storeId: canonicalId,
          storeName: canonicalStore?.name || network.name,
          storeColor:
            canonicalStore?.color ||
            network.color ||
            getStoreSvgColor(canonicalId) ||
            '#005F7F',
          secondaryColor:
            canonicalStore?.secondaryColor || network.secondaryColor || '#1E293B',
          loyaltyProgram: getLoyaltyNetworkPartners(network.id)
            .map((p) => p.name)
            .join(' · '),
          card: resolvedCard,
          isSharedList: false,
          listId: null,
          sharedListNames: [],
          listName: t(language, 'personalCardBadge'),
        };
        entries.push(entry);
        personalEntryByDedupKey.set(
          `${canonicalId}::${normalizeCardNum(resolvedCard.number)}`,
          entry
        );
        return;
      }

      const store = getStoreById(storeId);
      const entry = {
        key: `personal_${storeId}`,
        storeId,
        storeName:
          store?.name || card.customName || card.customStoreName || storeId,
        storeColor:
          store?.color ||
          card.customColor ||
          getStoreSvgColor(storeId) ||
          '#113127',
        secondaryColor: store?.secondaryColor || '#1E293B',
        loyaltyProgram: store?.loyaltyProgram || '',
        card,
        isSharedList: false,
        listId: null,
        sharedListNames: [],
        listName: t(language, 'personalCardBadge'),
      };
      entries.push(entry);
      personalEntryByDedupKey.set(
        `${storeId}::${normalizeCardNum(card.number)}`,
        entry
      );
    });

    // 2. Shared list cards (memberUids.length > 1)
    (lists || []).forEach((list) => {
      const isShared = (list.memberUids?.length || 1) > 1;
      if (!isShared || !list.storeId || !list.loyaltyCard?.number) return;

      const network = getLoyaltyNetworkForStore(list.storeId);
      const canonicalId = network ? network.canonicalCardStoreId : list.storeId;
      const dedupKey = `${canonicalId}::${normalizeCardNum(list.loyaltyCard.number)}`;
      const sharedName = String(list.name || '').trim();

      if (personalEntryByDedupKey.has(dedupKey)) {
        const personalEntry = personalEntryByDedupKey.get(dedupKey);
        if (sharedName && !personalEntry.sharedListNames.includes(sharedName)) {
          personalEntry.sharedListNames.push(sharedName);
        }
        return;
      }
      if (sharedEntryByDedupKey.has(dedupKey)) {
        const sharedEntry = sharedEntryByDedupKey.get(dedupKey);
        if (sharedName && !sharedEntry.sharedListNames.includes(sharedName)) {
          sharedEntry.sharedListNames.push(sharedName);
        }
        return;
      }

      const store = getStoreById(canonicalId);
      const entry = {
        key: `shared_${list.id}`,
        storeId: canonicalId,
        storeName: store?.name || network?.name || list.name,
        storeColor:
          store?.color ||
          network?.color ||
          getStoreSvgColor(canonicalId) ||
          '#0F172A',
        secondaryColor:
          store?.secondaryColor || network?.secondaryColor || '#1E293B',
        loyaltyProgram: network
          ? getLoyaltyNetworkPartners(network.id)
              .map((p) => p.name)
              .join(' · ')
          : store?.loyaltyProgram || '',
        card: list.loyaltyCard,
        isSharedList: true,
        listId: list.id,
        sharedListNames: sharedName ? [sharedName] : [],
        listName: t(language, 'sharedListCardInfo', { name: list.name }),
      };
      entries.push(entry);
      sharedEntryByDedupKey.set(dedupKey, entry);
    });

    entries.forEach((entry) => {
      if (!entry.isSharedList && entry.sharedListNames.length > 0) {
        entry.listName = t(language, 'personalAndSharedCardInfo', {
          names: entry.sharedListNames.join(', '),
        });
      } else if (entry.isSharedList && entry.sharedListNames.length > 1) {
        entry.listName = t(language, 'sharedListsCardInfo', {
          names: entry.sharedListNames.join(', '),
        });
      }
    });

    return entries.sort((a, b) =>
      a.storeName.localeCompare(b.storeName, language, { sensitivity: 'base' })
    );
  }, [personalCards, lists, language]);

  const filteredCards = useMemo(() => {
    const q = normalizeStoreSearchText(searchQuery);
    if (!q) return allSavedCards;
    return allSavedCards.filter((item) => {
      const haystack = normalizeStoreSearchText(
        `${item.storeName} ${item.listName} ${item.loyaltyProgram || ''} ${item.card.number}`
      );
      return haystack.includes(q);
    });
  }, [allSavedCards, searchQuery]);

  // Available stores for adding a new card (filtered by showInWallet !== false)
  const sortedStores = useMemo(() => {
    const q = normalizeStoreSearchText(searchQuery);
    return [...getWalletSelectableStores()]
      .filter((s) => {
        if (!q) return true;
        const haystack = normalizeStoreSearchText(
          `${s.name} ${s.loyaltyProgram || ''} ${(s.keywords || []).join(' ')}`
        );
        return haystack.includes(q);
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, language, { sensitivity: 'base' })
      );
  }, [searchQuery, language]);

  const handleClose = () => {
    setSearchQuery('');
    setAddingStoreMode(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="wallet-outline" size={24} color="#10B981" />
            <View>
              <Text style={styles.headerTitle}>{t(language, 'walletTitle')}</Text>
              <Text style={styles.headerSub}>
                {allSavedCards.length} {t(language, 'walletSub')}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Search bar + Add toggle */}
        <View style={styles.topControls}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder={
                addingStoreMode
                  ? t(language, 'searchStorePlaceholder')
                  : t(language, 'filterCardsPlaceholder')
              }
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.addToggleBtn,
              addingStoreMode && { backgroundColor: '#475569' },
            ]}
            onPress={() => {
              setSearchQuery('');
              setAddingStoreMode((prev) => !prev);
            }}
          >
            <Ionicons
              name={addingStoreMode ? 'arrow-back' : 'add'}
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.addToggleText}>
              {addingStoreMode ? t(language, 'back') : t(language, 'newCardBtn')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Main Content: Saved Cards OR Store Picker */}
        {addingStoreMode ? (
          <ScrollView contentContainerStyle={styles.listContent}>
            <Text style={styles.sectionHint}>
              {t(language, 'chooseStoreHint')}
            </Text>
            {sortedStores.map((store) => {
              const alreadyHasPersonal = Boolean(personalCards?.[store.id]?.number);
              return (
                <TouchableOpacity
                  key={store.id}
                  style={styles.storePickRow}
                  onPress={() => {
                    setAddingStoreMode(false);
                    setSearchQuery('');
                    onAddNewCardForStore(store.id);
                  }}
                >
                  <View style={styles.storePickLeft}>
                    <StoreLogo storeId={store.id} size={30} />
                    <Text style={styles.storePickName}>{store.name}</Text>
                  </View>
                  {alreadyHasPersonal ? (
                    <View style={styles.savedBadge}>
                      <Ionicons name="checkmark-circle" size={14} color="#059669" />
                      <Text style={styles.savedBadgeText}>
                        {t(language, 'savedBadge')}
                      </Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent}>
            {filteredCards.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="card-outline" size={60} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>
                  {searchQuery
                    ? t(language, 'noMatchingCardTitle')
                    : t(language, 'noSavedCardTitle')}
                </Text>
                <Text style={styles.emptySub}>
                  {t(language, 'noSavedCardSub')}
                </Text>
              </View>
            ) : (
              filteredCards.map((entry) => {
                const textColor = getContrastTextColor(entry.storeColor);
                return (
                  <TouchableOpacity
                    key={entry.key}
                    style={[
                      styles.walletCard,
                      { backgroundColor: entry.storeColor },
                    ]}
                    activeOpacity={0.85}
                    onPress={() => onSelectCard(entry)}
                  >
                    <View
                      style={[
                        styles.walletAccentStripe,
                        { backgroundColor: entry.secondaryColor },
                      ]}
                    />
                    <View style={styles.walletCardTop}>
                      <View style={styles.walletCardBrand}>
                        <StoreLogo
                          storeId={entry.storeId}
                          fallbackName={entry.storeName}
                          fallbackColor={entry.storeColor}
                          size={34}
                        />
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[styles.cardStoreName, { color: textColor }]}
                            numberOfLines={1}
                          >
                            {entry.storeName}
                          </Text>
                          {!!entry.loyaltyProgram && (
                            <Text
                              style={[
                                styles.cardProgramText,
                                { color: textColor, opacity: 0.85 },
                              ]}
                              numberOfLines={1}
                            >
                              {entry.loyaltyProgram}
                            </Text>
                          )}
                        </View>
                      </View>

                      <View style={styles.barcodeActionPill}>
                        <Ionicons name="barcode-outline" size={18} color="#0F172A" />
                        <Text style={styles.barcodeActionText}>
                          {t(language, 'show')}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.walletCardBottom}>
                      <Text
                        style={[styles.cardNumberPreview, { color: textColor }]}
                        numberOfLines={1}
                      >
                        {formatCardNumberDisplay(entry.card.number)}
                      </Text>
                      <View style={styles.cardMetaRow}>
                        <Ionicons
                          name={entry.isSharedList ? 'people' : 'lock-closed'}
                          size={11}
                          color={textColor}
                        />
                        <Text
                          style={[
                            styles.cardScopeText,
                            { color: textColor, opacity: 0.9 },
                          ]}
                        >
                          {entry.listName}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#0F172A',
    paddingTop: 48,
    paddingBottom: 16,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: '#1E293B',
    padding: 8,
    borderRadius: 12,
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 40,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  addToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    gap: 4,
  },
  addToggleText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  listContent: {
    padding: 14,
    paddingBottom: 40,
  },
  sectionHint: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 10,
  },
  walletCard: {
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  walletAccentStripe: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 7,
  },
  walletCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  walletCardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  cardStoreName: {
    fontSize: 17,
    fontWeight: 'bold',
  },
  cardProgramText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  walletCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardNumberPreview: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardScopeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  barcodeActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    gap: 5,
  },
  barcodeActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  storePickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 8,
  },
  storePickLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  storePickName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    gap: 4,
  },
  savedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 70,
    paddingHorizontal: 28,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#475569',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 6,
  },
});