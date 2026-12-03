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
import { KNOWN_STORES, getStoreById } from '../constants/stores';
import StoreLogo from './StoreLogo';

export default function WalletModal({
  visible,
  personalCards = {}, // { [storeId]: { number, format, updatedAt } }
  lists = [], // listes de l'utilisateur (pour extraire les cartes des listes partagées)
  onSelectCard, // ({ storeId, card, isSharedList, listId, listName }) => void
  onAddNewCardForStore, // (storeId) => void
  onClose,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [addingStoreMode, setAddingStoreMode] = useState(false);

  // Compile toutes les cartes : personnelles + listes partagées
  const allSavedCards = useMemo(() => {
    const entries = [];

    // 1. Cartes personnelles (users/{uid}.loyaltyCards)
    Object.entries(personalCards || {}).forEach(([storeId, card]) => {
      if (!card?.number) return;
      const store = getStoreById(storeId);
      entries.push({
        key: `personal_${storeId}`,
        storeId,
        storeName: store?.name || storeId,
        storeColor: store?.color || '#0F172A',
        card,
        isSharedList: false,
        listId: null,
        listName: 'Carte personnelle',
      });
    });

    // 2. Cartes des listes partagées (members.length > 1)
    (lists || []).forEach((list) => {
      const isShared = (list.members?.length || 1) > 1;
      if (!isShared || !list.storeId || !list.loyaltyCard?.number) return;

      // Évite le doublon visuel si le numéro est strictement identique à la carte perso
      const sameAsPersonal =
        personalCards?.[list.storeId]?.number === list.loyaltyCard.number;

      const store = getStoreById(list.storeId);
      entries.push({
        key: `shared_${list.id}`,
        storeId: list.storeId,
        storeName: store?.name || list.name,
        storeColor: store?.color || '#0F172A',
        card: list.loyaltyCard,
        isSharedList: true,
        listId: list.id,
        listName: sameAsPersonal
          ? `Liste partagée « ${list.name} » (identique)`
          : `Liste partagée « ${list.name} »`,
      });
    });

    return entries.sort((a, b) =>
      a.storeName.localeCompare(b.storeName, 'fr', { sensitivity: 'base' })
    );
  }, [personalCards, lists]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSavedCards;
    return allSavedCards.filter(
      (item) =>
        item.storeName.toLowerCase().includes(q) ||
        item.listName.toLowerCase().includes(q) ||
        String(item.card.number).toLowerCase().includes(q)
    );
  }, [allSavedCards, searchQuery]);

  // Enseignes disponibles pour l'ajout d'une nouvelle carte
  const sortedStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...KNOWN_STORES]
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .sort((a, b) =>
        a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
      );
  }, [searchQuery]);

  const handleClose = () => {
    setSearchQuery('');
    setAddingStoreMode(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={styles.container}>
        {/* En-tête */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="wallet-outline" size={24} color="#10B981" />
            <View>
              <Text style={styles.headerTitle}>Mes cartes de fidélité</Text>
              <Text style={styles.headerSub}>
                {allSavedCards.length} carte(s) enregistrée(s)
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Barre de recherche + bouton Ajouter */}
        <View style={styles.topControls}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder={
                addingStoreMode
                  ? 'Rechercher une enseigne (A → Z)...'
                  : 'Filtrer mes cartes...'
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
              {addingStoreMode ? 'Retour' : 'Nouvelle carte'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Contenu principal : Liste des cartes OU choix d'enseigne */}
        {addingStoreMode ? (
          <ScrollView contentContainerStyle={styles.listContent}>
            <Text style={styles.sectionHint}>
              Choisis le magasin pour scanner ou saisir ta carte :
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
                      <Text style={styles.savedBadgeText}>Enregistrée</Text>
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
                    ? 'Aucune carte correspondante'
                    : 'Aucune carte enregistrée'}
                </Text>
                <Text style={styles.emptySub}>
                  Appuie sur « + Nouvelle carte » ci-dessus pour scanner ta première
                  carte de fidélité.
                </Text>
              </View>
            ) : (
              filteredCards.map((entry) => (
                <TouchableOpacity
                  key={entry.key}
                  style={[
                    styles.cardTile,
                    { borderLeftColor: entry.storeColor },
                  ]}
                  activeOpacity={0.78}
                  onPress={() => onSelectCard(entry)}
                >
                  <View style={styles.cardTileLeft}>
                    <StoreLogo storeId={entry.storeId} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardStoreName}>{entry.storeName}</Text>
                      <Text style={styles.cardNumberPreview} numberOfLines={1}>
                        {String(entry.card.number)}
                      </Text>
                      <View style={styles.cardMetaRow}>
                        <Ionicons
                          name={entry.isSharedList ? 'people' : 'lock-closed'}
                          size={11}
                          color={entry.isSharedList ? '#4338CA' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.cardScopeText,
                            entry.isSharedList && { color: '#4338CA' },
                          ]}
                        >
                          {entry.listName}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.barcodeActionPill}>
                    <Ionicons name="barcode-outline" size={20} color="#0F172A" />
                    <Text style={styles.barcodeActionText}>Afficher</Text>
                  </View>
                </TouchableOpacity>
              ))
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
  cardTile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  cardStoreName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  cardNumberPreview: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  cardScopeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  barcodeActionPill: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 2,
  },
  barcodeActionText: {
    fontSize: 11,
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