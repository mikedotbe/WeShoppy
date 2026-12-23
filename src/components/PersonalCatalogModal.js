import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { t } from '../i18n/translations';
import {
  getStoreById,
  getDomainTypeConfig,
  normalizeStoreId,
} from '../constants/stores';
import StoreLogo from './StoreLogo';
import {
  DEFAULT_CATALOG_DATASET_ID,
  canonicalCatalogKey,
  deleteCatalogEntryDoc,
  getCatalogDatasetDoc,
  getEffectiveEntryDomain,
  isCustomizedCatalogEntry,
  isSuspectCatalogBarcode,
  mergeCatalogEntriesDoc,
  normalizeCatalogText,
  restoreCatalogDatasetDoc,
  saveCatalogDatasetDoc,
  updateCatalogEntryDoc,
} from '../services/catalogService';

function CatalogThumb({ uri, hasBarcode, size = 46 }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={[styles.thumb, { width: size, height: size }]}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.thumb,
        styles.thumbPlaceholder,
        { width: size, height: size },
      ]}
    >
      <Ionicons
        name={hasBarcode ? 'barcode-outline' : 'create-outline'}
        size={Math.round(size * 0.44)}
        color="#64748B"
      />
    </View>
  );
}

export default function PersonalCatalogModal({
  visible,
  onClose,
  uid,
  language = 'fr',
  entries = [],
  debugMode = false,
  scannerActive = false,
  onOpenScannerForBarcode,
  onReplaceEntryImage = null, // Point d'extension : async (entry) => newImageUri | null
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'barcode' | 'manual' | 'duplicates' | 'suspect'
  const [selectedStoreFilter, setSelectedStoreFilter] = useState(null);
  const [sortMode, setSortMode] = useState('recent'); // 'recent' | 'alpha' | 'category'

  const [editingEntry, setEditingEntry] = useState(null);
  const [editName, setEditName] = useState('');
  const [editBarcode, setEditBarcode] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editImage, setEditImage] = useState(null);
  const [editAliases, setEditAliases] = useState([]);
  const [newAlias, setNewAlias] = useState('');
  const [saving, setSaving] = useState(false);

  const [mergePair, setMergePair] = useState(null);
  const [mergeChosenName, setMergeChosenName] = useState('');
  const [mergeChosenImage, setMergeChosenImage] = useState(null);
  const [mergeChosenBarcode, setMergeChosenBarcode] = useState(null);
  const [merging, setMerging] = useState(false);

  const [savedDatasetCount, setSavedDatasetCount] = useState(0);
  const [datasetBusy, setDatasetBusy] = useState(false);

  const customEntries = useMemo(() => {
    return (entries || [])
      .filter(isCustomizedCatalogEntry)
      .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  }, [entries]);

  useEffect(() => {
    let active = true;
    if (!visible || !debugMode || !uid) return undefined;

    getCatalogDatasetDoc(uid, DEFAULT_CATALOG_DATASET_ID)
      .then((docData) => {
        if (!active) return;
        const count = Array.isArray(docData?.entries)
          ? docData.entries.length
          : Number(docData?.count) || 0;
        setSavedDatasetCount(count);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [visible, debugMode, uid]);

  const suspectBarcodeIds = useMemo(() => {
    const ids = new Set();
    customEntries.forEach((item) => {
      if (isSuspectCatalogBarcode(item.barcode)) {
        ids.add(item.id);
      }
    });
    return ids;
  }, [customEntries]);

  const duplicateMap = useMemo(() => {
    const byKey = new Map();
    customEntries.forEach((item) => {
      const keys = new Set(
        [item.name, ...(item.aliases || [])]
          .map((txt) => canonicalCatalogKey(txt))
          .filter(Boolean)
      );
      keys.forEach((k) => {
        if (!byKey.has(k)) byKey.set(k, []);
        byKey.get(k).push(item);
      });
    });

    const dupIds = new Map();
    byKey.forEach((group) => {
      if (group.length > 1) {
        group.forEach((item) => {
          const other = group.find((g) => g.id !== item.id);
          if (other && !dupIds.has(item.id)) {
            dupIds.set(item.id, other);
          }
        });
      }
    });
    return dupIds;
  }, [customEntries]);

  // Si tous les doublons ou codes suspects viennent d'être épurés, revenir proprement sur "Tous"
  useEffect(() => {
    if (activeFilter === 'duplicates' && duplicateMap.size === 0) {
      setActiveFilter('all');
    }
    if (activeFilter === 'suspect' && suspectBarcodeIds.size === 0) {
      setActiveFilter('all');
    }
  }, [activeFilter, duplicateMap.size, suspectBarcodeIds.size]);

  const counts = useMemo(() => {
    let barcode = 0;
    let manual = 0;
    customEntries.forEach((item) => {
      if (item.barcode) barcode += 1;
      else manual += 1;
    });
    return {
      all: customEntries.length,
      barcode,
      manual,
      duplicates: duplicateMap.size,
      suspect: suspectBarcodeIds.size,
    };
  }, [customEntries, duplicateMap.size, suspectBarcodeIds.size]);

  const availableOriginStores = useMemo(() => {
    const countsByStore = new Map();
    customEntries.forEach((item) => {
      const origins = Array.isArray(item.originStoreIds)
        ? item.originStoreIds
        : [];
      origins.forEach((rawId) => {
        const sid = normalizeStoreId(rawId);
        if (!sid) return;
        countsByStore.set(sid, (countsByStore.get(sid) || 0) + 1);
      });
    });

    return Array.from(countsByStore.entries())
      .map(([storeId, count]) => ({
        storeId,
        store: getStoreById(storeId),
        name: getStoreById(storeId)?.name || storeId,
        count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, language, { sensitivity: 'base' }));
  }, [customEntries, language]);

  useEffect(() => {
    if (
      selectedStoreFilter &&
      !availableOriginStores.some((s) => s.storeId === selectedStoreFilter)
    ) {
      setSelectedStoreFilter(null);
    }
  }, [selectedStoreFilter, availableOriginStores]);

  const filteredEntries = useMemo(() => {
    const q = normalizeCatalogText(searchQuery);
    const list = customEntries.filter((item) => {
      if (activeFilter === 'barcode' && !item.barcode) return false;
      if (activeFilter === 'manual' && item.barcode) return false;
      if (activeFilter === 'duplicates' && !duplicateMap.has(item.id)) return false;
      if (activeFilter === 'suspect' && !suspectBarcodeIds.has(item.id)) return false;

      const origins = Array.isArray(item.originStoreIds)
        ? item.originStoreIds.map((id) => normalizeStoreId(id)).filter(Boolean)
        : [];
      if (selectedStoreFilter && !origins.includes(selectedStoreFilter)) {
        return false;
      }

      if (!q) return true;
      const originNames = origins.map((sid) => getStoreById(sid)?.name || sid);
      const effDomain = getEffectiveEntryDomain(item);
      const domainCfg = getDomainTypeConfig(effDomain);
      const domainLabel = domainCfg ? t(language, domainCfg.labelKey) : '';
      const haystack = [
        item.name,
        item.barcode,
        item.category,
        ...(item.aliases || []),
        ...originNames,
        effDomain,
        domainLabel,
      ]
        .map((v) => normalizeCatalogText(v))
        .join(' ');
      return haystack.includes(q);
    });

    if (sortMode === 'alpha') {
      return [...list].sort((a, b) =>
        String(a.name || '').localeCompare(String(b.name || ''), language)
      );
    }
    if (sortMode === 'category') {
      return [...list].sort((a, b) => {
        const catCmp = String(a.category || 'Autres').localeCompare(
          String(b.category || 'Autres'),
          language
        );
        if (catCmp !== 0) return catCmp;
        return String(a.name || '').localeCompare(String(b.name || ''), language);
      });
    }
    return list;
  }, [
    customEntries,
    searchQuery,
    activeFilter,
    selectedStoreFilter,
    sortMode,
    duplicateMap,
    suspectBarcodeIds,
    language,
  ]);

  const startEditing = (item) => {
    setEditingEntry(item);
    setEditName(item.name || '');
    setEditBarcode(item.barcode || '');
    setEditUnit(item.unit || 'p');
    setEditImage(item.image || null);
    setEditAliases([...(item.aliases || [])]);
    setNewAlias('');
  };

  const closeEditor = () => {
    setEditingEntry(null);
    setNewAlias('');
  };

  const handleAddAlias = () => {
    const trimmed = newAlias.trim();
    if (!trimmed) return;
    if (
      !editAliases.some(
        (a) => canonicalCatalogKey(a) === canonicalCatalogKey(trimmed)
      )
    ) {
      setEditAliases((prev) => [...prev, trimmed]);
    }
    setNewAlias('');
  };

  const handleRemoveAlias = (aliasToRemove) => {
    setEditAliases((prev) => prev.filter((a) => a !== aliasToRemove));
  };

  const handleReplaceImagePress = async () => {
    if (!onReplaceEntryImage || !editingEntry) return;
    try {
      const nextImg = await onReplaceEntryImage(editingEntry);
      if (nextImg !== undefined) {
        setEditImage(nextImg || null);
      }
    } catch {
      Alert.alert(t(language, 'errorTitle'), t(language, 'catalogSaveError'));
    }
  };

  const handleSaveEdit = async () => {
    if (!uid || !editingEntry) return;
    const cleanName = editName.trim();
    if (!cleanName) {
      Alert.alert(t(language, 'nameRequiredTitle'), t(language, 'nameRequiredMsg'));
      return;
    }

    try {
      setSaving(true);
      await updateCatalogEntryDoc(uid, editingEntry.id, {
        name: cleanName,
        barcode: editBarcode.trim() || null,
        unit: editUnit.trim() || 'p',
        image: editImage || null,
        aliases: editAliases,
      });
      closeEditor();
    } catch {
      Alert.alert(t(language, 'errorTitle'), t(language, 'catalogSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    Alert.alert(
      t(language, 'catalogDeleteTitle'),
      t(language, 'catalogDeleteConfirm', { name: item.name }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCatalogEntryDoc(uid, item.id);
              if (editingEntry?.id === item.id) closeEditor();
            } catch {
              Alert.alert(t(language, 'errorTitle'), t(language, 'catalogDeleteError'));
            }
          },
        },
      ]
    );
  };

  const openMergeDialog = (primaryItem, secondaryItem) => {
    setMergePair({ primary: primaryItem, secondary: secondaryItem });
    setMergeChosenName(primaryItem.name || secondaryItem.name || '');
    setMergeChosenImage(primaryItem.image || secondaryItem.image || null);
    setMergeChosenBarcode(primaryItem.barcode || secondaryItem.barcode || null);
  };

  const handleConfirmMerge = async () => {
    if (!uid || !mergePair) return;
    try {
      setMerging(true);
      await mergeCatalogEntriesDoc(uid, mergePair.primary, mergePair.secondary, {
        name: mergeChosenName,
        image: mergeChosenImage,
        barcode: mergeChosenBarcode,
      });
      setMergePair(null);
    } catch {
      Alert.alert(t(language, 'errorTitle'), t(language, 'catalogMergeError'));
    } finally {
      setMerging(false);
    }
  };

  const handleSaveDatasetToDb = async () => {
    if (!uid) return;
    if (customEntries.length === 0) {
      Alert.alert(
        t(language, 'catalogEmptyTitle'),
        t(language, 'catalogDatasetEmptyToSave')
      );
      return;
    }

    try {
      setDatasetBusy(true);
      const count = await saveCatalogDatasetDoc(
        uid,
        customEntries,
        DEFAULT_CATALOG_DATASET_ID
      );
      setSavedDatasetCount(count);
      Alert.alert(
        t(language, 'catalogDatasetSavedTitle'),
        t(language, 'catalogDatasetSavedMsg', { count })
      );
    } catch {
      Alert.alert(t(language, 'errorTitle'), t(language, 'catalogSaveError'));
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleInjectDatasetFromDb = async () => {
    if (!uid) return;
    try {
      setDatasetBusy(true);
      const docData = await getCatalogDatasetDoc(uid, DEFAULT_CATALOG_DATASET_ID);
      const list = Array.isArray(docData?.entries) ? docData.entries : [];
      if (list.length === 0) {
        Alert.alert(
          t(language, 'catalogDatasetEmptyTitle'),
          t(language, 'catalogDatasetEmptyMsg')
        );
        return;
      }

      const count = await restoreCatalogDatasetDoc(uid, DEFAULT_CATALOG_DATASET_ID);
      setSavedDatasetCount(list.length);
      Alert.alert(
        t(language, 'catalogDatasetRestoredTitle'),
        t(language, 'catalogDatasetRestoredMsg', { count })
      );
    } catch {
      Alert.alert(t(language, 'errorTitle'), t(language, 'catalogSaveError'));
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleTriggerBarcodeScan = () => {
    if (!onOpenScannerForBarcode || !editingEntry) return;

    const draftSnapshot = {
      entry: editingEntry,
      name: editName,
      barcode: editBarcode,
      unit: editUnit,
      image: editImage,
      aliases: [...editAliases],
    };

    closeEditor();

    onOpenScannerForBarcode((scannedCode) => {
      setEditingEntry(draftSnapshot.entry);
      setEditName(draftSnapshot.name);
      setEditUnit(draftSnapshot.unit);
      setEditImage(draftSnapshot.image);
      setEditAliases(draftSnapshot.aliases);
      setNewAlias('');

      if (scannedCode && String(scannedCode).trim()) {
        setEditBarcode(String(scannedCode).trim());
      } else {
        setEditBarcode(draftSnapshot.barcode || '');
      }
    });
  };

  const renderItem = ({ item }) => {
    const duplicateTarget = duplicateMap.get(item.id);
    const isSuspect = suspectBarcodeIds.has(item.id);
    const extraAliases = (item.aliases || []).filter(
      (a) => canonicalCatalogKey(a) !== canonicalCatalogKey(item.name)
    );

    return (
      <View style={[styles.card, isSuspect && styles.cardSuspect]}>
        <View style={styles.cardTopRow}>
          <CatalogThumb uri={item.image} hasBarcode={Boolean(item.barcode)} />

          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.name}
            </Text>

            <View style={styles.metaRow}>
              {item.barcode ? (
                <View
                  style={[styles.badgeBarcode, isSuspect && styles.badgeSuspect]}
                >
                  <Ionicons
                    name={isSuspect ? 'warning-outline' : 'barcode-outline'}
                    size={12}
                    color={isSuspect ? '#B91C1C' : '#0F766E'}
                  />
                  <Text
                    style={[
                      styles.badgeBarcodeText,
                      isSuspect && styles.badgeSuspectText,
                    ]}
                    numberOfLines={1}
                  >
                    {isSuspect
                      ? t(language, 'catalogSuspectLength', {
                          count: String(item.barcode).length,
                        })
                      : item.barcode}
                  </Text>
                </View>
              ) : (
                <View style={styles.badgeManual}>
                  <Text style={styles.badgeManualText}>
                    {t(language, 'catalogNoBarcodeBadge')}
                  </Text>
                </View>
              )}

              {item.unit && item.unit !== 'p' ? (
                <View style={styles.badgeUnit}>
                  <Text style={styles.badgeUnitText}>{item.unit}</Text>
                </View>
              ) : null}

              {sortMode === 'category' && item.category ? (
                <View style={styles.badgeCategory}>
                  <Text style={styles.badgeCategoryText} numberOfLines={1}>
                    {item.category}
                  </Text>
                </View>
              ) : null}

              {(item.originStoreIds || []).slice(0, 3).map((rawSid) => {
                const sid = normalizeStoreId(rawSid);
                if (!sid) return null;
                const storeObj = getStoreById(sid);
                return (
                  <View key={sid} style={styles.badgeOriginStore}>
                    <StoreLogo storeId={sid} size={14} />
                    <Text style={styles.badgeOriginStoreText} numberOfLines={1}>
                      {storeObj?.name || sid}
                    </Text>
                  </View>
                );
              })}
            </View>

            {isSuspect && (
              <Text style={styles.suspectDetailText} numberOfLines={1}>
                EAN : {item.barcode}
              </Text>
            )}

            {extraAliases.length > 0 && (
              <Text style={styles.aliasLine} numberOfLines={2}>
                {t(language, 'catalogAliasesPrefix', {
                  aliases: extraAliases.join(', '),
                })}
              </Text>
            )}
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => startEditing(item)}
            >
              <Ionicons name="pencil" size={18} color="#0284C7" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => handleDelete(item)}
            >
              <Ionicons name="trash-outline" size={18} color="#DC2626" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Affichage doublon sur 2 lignes : libellé pleine largeur au-dessus, bouton Garder en dessous */}
        {duplicateTarget && (
          <View style={styles.duplicateBanner}>
            <Text style={styles.duplicateText}>
              {t(language, 'catalogDuplicateWith', { name: duplicateTarget.name })}
            </Text>
            <View style={styles.duplicateActionsRow}>
              <TouchableOpacity
                style={styles.mergeBtn}
                onPress={() => openMergeDialog(item, duplicateTarget)}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={15}
                  color="#FFFFFF"
                />
                <Text style={styles.mergeBtnText}>
                  {t(language, 'catalogKeepThisBtn')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  const hasDiffNames =
    mergePair &&
    mergePair.primary.name &&
    mergePair.secondary.name &&
    mergePair.primary.name !== mergePair.secondary.name;

  const hasDiffImages =
    mergePair &&
    mergePair.primary.image &&
    mergePair.secondary.image &&
    mergePair.primary.image !== mergePair.secondary.image;

  const hasDiffBarcodes =
    mergePair &&
    mergePair.primary.barcode &&
    mergePair.secondary.barcode &&
    mergePair.primary.barcode !== mergePair.secondary.barcode;

  return (
    <>
      <Modal
        visible={Boolean(visible && !scannerActive && !editingEntry && !mergePair)}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={onClose}
      >
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>
                {t(language, 'catalogModalTitle')}
              </Text>
              <Text style={styles.headerSubtitle}>
                {t(language, 'catalogModalSubtitle', { count: customEntries.length })}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={24} color="#0F172A" />
            </TouchableOpacity>
          </View>

          <View style={styles.toolbar}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                placeholder={t(language, 'catalogSearchPlaceholder')}
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {/* Filtres rapides */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {[
                { id: 'all', label: t(language, 'catalogFilterAll', { count: counts.all }) },
                { id: 'barcode', label: t(language, 'catalogFilterBarcode', { count: counts.barcode }) },
                { id: 'manual', label: t(language, 'catalogFilterManual', { count: counts.manual }) },
              ].map((chip) => {
                const active = activeFilter === chip.id;
                return (
                  <TouchableOpacity
                    key={chip.id}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setActiveFilter(chip.id)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {counts.duplicates > 0 && (
                <TouchableOpacity
                  style={[
                    styles.dupFilterChip,
                    activeFilter === 'duplicates' && styles.dupFilterChipActive,
                  ]}
                  onPress={() =>
                    setActiveFilter((prev) =>
                      prev === 'duplicates' ? 'all' : 'duplicates'
                    )
                  }
                >
                  <Ionicons
                    name="git-merge-outline"
                    size={14}
                    color={activeFilter === 'duplicates' ? '#FFFFFF' : '#B45309'}
                  />
                  <Text
                    style={[
                      styles.dupFilterText,
                      activeFilter === 'duplicates' && styles.dupFilterTextActive,
                    ]}
                  >
                    {t(language, 'catalogFilterDuplicates', { count: counts.duplicates })}
                  </Text>
                </TouchableOpacity>
              )}

              {counts.suspect > 0 && (
                <TouchableOpacity
                  style={[
                    styles.suspectFilterChip,
                    activeFilter === 'suspect' && styles.suspectFilterChipActive,
                  ]}
                  onPress={() =>
                    setActiveFilter((prev) =>
                      prev === 'suspect' ? 'all' : 'suspect'
                    )
                  }
                >
                  <Ionicons
                    name="warning-outline"
                    size={14}
                    color={activeFilter === 'suspect' ? '#FFFFFF' : '#B91C1C'}
                  />
                  <Text
                    style={[
                      styles.suspectFilterText,
                      activeFilter === 'suspect' && styles.suspectFilterTextActive,
                    ]}
                  >
                    {t(language, 'catalogFilterSuspect', { count: counts.suspect })}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {availableOriginStores.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                <TouchableOpacity
                  style={[
                    styles.storeFilterChip,
                    !selectedStoreFilter && styles.storeFilterChipActive,
                  ]}
                  onPress={() => setSelectedStoreFilter(null)}
                >
                  <Text
                    style={[
                      styles.storeFilterChipText,
                      !selectedStoreFilter && styles.storeFilterChipTextActive,
                    ]}
                  >
                    {t(language, 'catalogFilterStoreAll')}
                  </Text>
                </TouchableOpacity>
                {availableOriginStores.map((st) => {
                  const active = selectedStoreFilter === st.storeId;
                  return (
                    <TouchableOpacity
                      key={st.storeId}
                      style={[
                        styles.storeFilterChip,
                        active && styles.storeFilterChipActive,
                      ]}
                      onPress={() =>
                        setSelectedStoreFilter((prev) =>
                          prev === st.storeId ? null : st.storeId
                        )
                      }
                    >
                      <StoreLogo storeId={st.storeId} size={16} />
                      <Text
                        style={[
                          styles.storeFilterChipText,
                          active && styles.storeFilterChipTextActive,
                        ]}
                      >
                        {st.name} ({st.count})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Tri rapide */}
            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>{t(language, 'catalogSortLabel')}</Text>
              {[
                { id: 'recent', label: t(language, 'catalogSortRecent') },
                { id: 'alpha', label: t(language, 'catalogSortAlpha') },
                { id: 'category', label: t(language, 'catalogSortCategory') },
              ].map((opt) => {
                const active = sortMode === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.sortChip, active && styles.sortChipActive]}
                    onPress={() => setSortMode(opt.id)}
                  >
                    <Text
                      style={[
                        styles.sortChipText,
                        active && styles.sortChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {debugMode && (
              <View style={styles.debugBar}>
                <TouchableOpacity
                  style={[styles.debugBtn, datasetBusy && { opacity: 0.6 }]}
                  onPress={handleSaveDatasetToDb}
                  disabled={datasetBusy || saving}
                >
                  <Ionicons name="cloud-upload-outline" size={14} color="#0F172A" />
                  <Text style={styles.debugBtnText}>
                    {t(language, 'catalogDebugSaveSet', { count: customEntries.length })}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.debugBtnPrimary, datasetBusy && { opacity: 0.6 }]}
                  onPress={handleInjectDatasetFromDb}
                  disabled={datasetBusy || saving}
                >
                  <Ionicons name="cloud-download-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.debugBtnPrimaryText}>
                    {t(language, 'catalogDebugRestoreSet', { count: savedDatasetCount })}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <FlatList
            data={filteredEntries}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="folder-open-outline" size={40} color="#94A3B8" />
                <Text style={styles.emptyTitle}>
                  {t(language, 'catalogEmptyTitle')}
                </Text>
                <Text style={styles.emptySub}>
                  {t(language, 'catalogEmptySub')}
                </Text>
              </View>
            }
          />
        </SafeAreaView>
      </Modal>

      {/* Modale d'édition d'une fiche */}
      <Modal
        visible={Boolean(visible && !scannerActive && editingEntry)}
        animationType="fade"
        transparent
        onRequestClose={closeEditor}
      >
        <KeyboardAvoidingView
          style={styles.editBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.editSheet}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.editScrollContent}
            >
              <View style={styles.editHeader}>
                <Text style={styles.editTitle}>
                  {t(language, 'catalogEditTitle')}
                </Text>
                <TouchableOpacity onPress={closeEditor}>
                  <Ionicons name="close" size={22} color="#334155" />
                </TouchableOpacity>
              </View>

              {/* Point d'extension image */}
              <View style={styles.editImageRow}>
                <CatalogThumb
                  uri={editImage}
                  hasBarcode={Boolean(editBarcode)}
                  size={56}
                />
                <View style={styles.editImageActions}>
                  {onReplaceEntryImage && (
                    <TouchableOpacity
                      style={styles.replaceImgBtn}
                      onPress={handleReplaceImagePress}
                    >
                      <Ionicons name="image-outline" size={16} color="#0F766E" />
                      <Text style={styles.replaceImgBtnText}>
                        {t(language, 'catalogReplaceImageBtn')}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {editImage && (
                    <TouchableOpacity
                      style={styles.removeImgBtn}
                      onPress={() => setEditImage(null)}
                    >
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                      <Text style={styles.removeImgBtnText}>
                        {t(language, 'removePhotoBtn')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <Text style={styles.label}>{t(language, 'catalogPrimaryNameLabel')}</Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder={t(language, 'productNamePlaceholder')}
              />

              <View style={styles.rowInputs}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.label}>{t(language, 'catalogBarcodeLabel')}</Text>
                  <View style={styles.barcodeInputRow}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      value={editBarcode}
                      onChangeText={setEditBarcode}
                      placeholder="Ex: 3221613016104"
                      keyboardType="numeric"
                    />
                    {onOpenScannerForBarcode && (
                      <TouchableOpacity
                        style={styles.scanMiniBtn}
                        onPress={handleTriggerBarcodeScan}
                      >
                        <Ionicons name="scan-outline" size={18} color="#0F766E" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{t(language, 'catalogDefaultUnitLabel')}</Text>
                  <TextInput
                    style={styles.input}
                    value={editUnit}
                    onChangeText={setEditUnit}
                    placeholder="kg, L, p"
                  />
                </View>
              </View>

              <Text style={styles.label}>{t(language, 'catalogSavedAliasesLabel')}</Text>
              <View style={styles.aliasChipsWrap}>
                {editAliases.map((alias) => (
                  <View key={alias} style={styles.aliasChip}>
                    <Text style={styles.aliasChipText}>{alias}</Text>
                    <TouchableOpacity onPress={() => handleRemoveAlias(alias)}>
                      <Ionicons name="close-circle" size={16} color="#475569" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              <View style={styles.addAliasRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={newAlias}
                  onChangeText={setNewAlias}
                  placeholder={t(language, 'catalogAddAliasPlaceholder')}
                  onSubmitEditing={handleAddAlias}
                />
                <TouchableOpacity style={styles.addAliasBtn} onPress={handleAddAlias}>
                  <Ionicons name="add" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.editFooter}>
                {editingEntry && (
                  <TouchableOpacity
                    style={styles.deleteBtnFull}
                    onPress={() => handleDelete(editingEntry)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#DC2626" />
                    <Text style={styles.deleteBtnFullText}>
                      {t(language, 'delete')}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                  onPress={handleSaveEdit}
                  disabled={saving}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? t(language, 'catalogSaving') : t(language, 'save')}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modale d'arbitrage de doublon */}
      <Modal
        visible={Boolean(visible && !scannerActive && mergePair)}
        animationType="fade"
        transparent
        onRequestClose={() => setMergePair(null)}
      >
        <View style={styles.editBackdrop}>
          <View style={styles.editSheet}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.editScrollContent}
            >
              <View style={styles.editHeader}>
                <Text style={styles.editTitle}>
                  {t(language, 'catalogMergeTitle')}
                </Text>
                <TouchableOpacity onPress={() => setMergePair(null)}>
                  <Ionicons name="close" size={22} color="#334155" />
                </TouchableOpacity>
              </View>

              {mergePair && (
                <>
                  <Text style={styles.mergeInfoText}>
                    {t(language, 'catalogMergeDesc', {
                      primary: mergePair.primary.name,
                      secondary: mergePair.secondary.name,
                    })}
                  </Text>

                  {hasDiffNames && (
                    <>
                      <Text style={styles.label}>
                        {t(language, 'catalogMergeNameChoice')}
                      </Text>
                      <View style={styles.choiceList}>
                        {[mergePair.primary.name, mergePair.secondary.name].map(
                          (candidateName) => {
                            const selected = mergeChosenName === candidateName;
                            return (
                              <TouchableOpacity
                                key={candidateName}
                                style={[
                                  styles.choiceOption,
                                  selected && styles.choiceOptionActive,
                                ]}
                                onPress={() => setMergeChosenName(candidateName)}
                              >
                                <Ionicons
                                  name={
                                    selected ? 'radio-button-on' : 'radio-button-off'
                                  }
                                  size={18}
                                  color={selected ? '#0F766E' : '#64748B'}
                                />
                                <Text
                                  style={[
                                    styles.choiceOptionText,
                                    selected && styles.choiceOptionTextActive,
                                  ]}
                                >
                                  {candidateName}
                                </Text>
                              </TouchableOpacity>
                            );
                          }
                        )}
                      </View>
                    </>
                  )}

                  {hasDiffImages && (
                    <>
                      <Text style={styles.label}>
                        {t(language, 'catalogMergeImageChoice')}
                      </Text>
                      <View style={styles.imageChoicesRow}>
                        {[
                          {
                            uri: mergePair.primary.image,
                            caption: mergePair.primary.name,
                          },
                          {
                            uri: mergePair.secondary.image,
                            caption: mergePair.secondary.name,
                          },
                        ].map((imgOpt) => {
                          const selected = mergeChosenImage === imgOpt.uri;
                          return (
                            <TouchableOpacity
                              key={imgOpt.uri}
                              style={[
                                styles.imageChoiceCard,
                                selected && styles.imageChoiceCardActive,
                              ]}
                              onPress={() => setMergeChosenImage(imgOpt.uri)}
                            >
                              <CatalogThumb uri={imgOpt.uri} hasBarcode size={64} />
                              <Text
                                style={styles.imageChoiceCaption}
                                numberOfLines={1}
                              >
                                {imgOpt.caption}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </>
                  )}

                  {hasDiffBarcodes && (
                    <>
                      <Text style={styles.label}>
                        {t(language, 'catalogMergeBarcodeChoice')}
                      </Text>
                      <View style={styles.choiceList}>
                        {[
                          mergePair.primary.barcode,
                          mergePair.secondary.barcode,
                        ].map((code) => {
                          const selected = mergeChosenBarcode === code;
                          return (
                            <TouchableOpacity
                              key={code}
                              style={[
                                styles.choiceOption,
                                selected && styles.choiceOptionActive,
                              ]}
                              onPress={() => setMergeChosenBarcode(code)}
                            >
                              <Ionicons
                                name={
                                  selected ? 'radio-button-on' : 'radio-button-off'
                                }
                                size={18}
                                color={selected ? '#0F766E' : '#64748B'}
                              />
                              <Text
                                style={[
                                  styles.choiceOptionText,
                                  selected && styles.choiceOptionTextActive,
                                ]}
                              >
                                {code}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </>
                  )}

                  <View style={styles.editFooter}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => setMergePair(null)}
                    >
                      <Text style={styles.cancelBtnText}>
                        {t(language, 'cancel')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.saveBtn, merging && { opacity: 0.6 }]}
                      onPress={handleConfirmMerge}
                      disabled={merging}
                    >
                      <Text style={styles.saveBtnText}>
                        {merging
                          ? t(language, 'catalogMerging')
                          : t(language, 'confirm')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  headerSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  filterChipTextActive: { color: '#FFFFFF' },
  suspectFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  suspectFilterChipActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  suspectFilterText: { fontSize: 12, fontWeight: '600', color: '#B91C1C' },
  suspectFilterTextActive: { color: '#FFFFFF' },
  dupFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  dupFilterChipActive: { backgroundColor: '#D97706', borderColor: '#D97706' },
  dupFilterText: { fontSize: 12, fontWeight: '600', color: '#B45309' },
  dupFilterTextActive: { color: '#FFFFFF' },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sortLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', marginRight: 2 },
  sortChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  sortChipActive: { backgroundColor: '#0F172A' },
  sortChipText: { fontSize: 11, fontWeight: '600', color: '#334155' },
  sortChipTextActive: { color: '#FFFFFF' },
  debugBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  debugBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  debugBtnText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  debugBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#0F766E',
  },
  debugBtnPrimaryText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  listContent: { padding: 16, paddingBottom: 40, gap: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardSuspect: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FFFDFD',
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { borderRadius: 8, backgroundColor: '#F1F5F9' },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  badgeBarcode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: '100%',
  },
  badgeBarcodeText: { fontSize: 11, fontWeight: '600', color: '#0F766E' },
  badgeSuspect: { backgroundColor: '#FEE2E2' },
  badgeSuspectText: { color: '#B91C1C' },
  suspectDetailText: { fontSize: 11, color: '#991B1B' },
  badgeManual: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeManualText: { fontSize: 11, color: '#475569' },
  badgeOriginStore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeOriginStoreText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#334155',
    maxWidth: 96,
  },
  storeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  storeFilterChipActive: {
    backgroundColor: '#113127',
    borderColor: '#113127',
  },
  storeFilterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  storeFilterChipTextActive: {
    color: '#FFFFFF',
  },
  badgeUnit: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeUnitText: { fontSize: 11, fontWeight: '600', color: '#0369A1' },
  badgeCategory: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: '100%',
  },
  badgeCategoryText: { fontSize: 11, fontWeight: '600', color: '#6B21A8' },
  aliasLine: { fontSize: 12, color: '#64748B' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Doublon sur 2 lignes (texte pleine largeur au-dessus, action en dessous)
  duplicateBanner: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FEF3C7',
    gap: 8,
  },
  duplicateText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
    lineHeight: 17,
  },
  duplicateActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  mergeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  mergeBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  emptyBox: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#334155' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  editBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  editSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    maxHeight: '85%',
    width: '100%',
  },
  editScrollContent: { padding: 18, gap: 8 },
  editHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  editTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  editImageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  editImageActions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  replaceImgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#CCFBF1',
  },
  replaceImgBtnText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  removeImgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  removeImgBtnText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 11,
    height: 40,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 4,
  },
  rowInputs: { flexDirection: 'row', gap: 10 },
  barcodeInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scanMiniBtn: {
    width: 40,
    height: 40,
    borderRadius: 9,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aliasChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 },
  aliasChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  aliasChipText: { fontSize: 12, color: '#1E293B' },
  addAliasRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addAliasBtn: {
    width: 40,
    height: 40,
    borderRadius: 9,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    gap: 10,
  },
  deleteBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
  },
  deleteBtnFullText: { fontSize: 14, fontWeight: '600', color: '#DC2626' },
  cancelBtn: {
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  saveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  mergeInfoText: { fontSize: 13, color: '#475569', lineHeight: 19 },
  choiceList: { gap: 6, marginTop: 2 },
  choiceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  choiceOptionActive: { borderColor: '#0F766E', backgroundColor: '#F0FDFA' },
  choiceOptionText: { flex: 1, fontSize: 13, color: '#334155', fontWeight: '500' },
  choiceOptionTextActive: { color: '#0F766E', fontWeight: '700' },
  imageChoicesRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  imageChoiceCard: {
    flex: 1,
    alignItems: 'center',
    padding: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    gap: 6,
  },
  imageChoiceCardActive: { borderColor: '#0F766E', backgroundColor: '#F0FDFA' },
  imageChoiceCaption: { fontSize: 11, fontWeight: '600', color: '#334155' },
});