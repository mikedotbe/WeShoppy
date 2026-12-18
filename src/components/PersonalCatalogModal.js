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
import {
  DEFAULT_CATALOG_DATASET_ID,
  canonicalCatalogKey,
  deleteCatalogEntryDoc,
  getCatalogDatasetDoc,
  isCustomizedCatalogEntry,
  isSuspectCatalogBarcode,
  mergeCatalogEntriesDoc,
  normalizeCatalogText,
  restoreCatalogDatasetDoc,
  saveCatalogDatasetDoc,
  updateCatalogEntryDoc,
} from '../services/catalogService';

export default function PersonalCatalogModal({
  visible,
  onClose,
  uid,
  entries = [],
  debugMode = false,
  scannerActive = false,
  onOpenScannerForBarcode,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [onlySuspectBarcodes, setOnlySuspectBarcodes] = useState(false);

  const [editingEntry, setEditingEntry] = useState(null);
  const [editName, setEditName] = useState('');
  const [editBarcode, setEditBarcode] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editAliases, setEditAliases] = useState([]);
  const [newAlias, setNewAlias] = useState('');
  const [saving, setSaving] = useState(false);

  // État pour la modale d'arbitrage de doublon
  const [mergePair, setMergePair] = useState(null); // { primary, secondary }
  const [mergeChosenName, setMergeChosenName] = useState('');
  const [mergeChosenImage, setMergeChosenImage] = useState(null);
  const [mergeChosenBarcode, setMergeChosenBarcode] = useState(null);
  const [merging, setMerging] = useState(false);

  // Dataset sauvegardé dans Firestore (`users/{uid}/catalogDatasets/default_test_set`)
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
          .map((t) => canonicalCatalogKey(t))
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

  const filteredEntries = useMemo(() => {
    const q = normalizeCatalogText(searchQuery);
    return customEntries.filter((item) => {
      if (onlyDuplicates && !duplicateMap.has(item.id)) return false;
      if (onlySuspectBarcodes && !suspectBarcodeIds.has(item.id)) return false;
      if (!q) return true;
      const haystack = [
        item.name,
        item.barcode,
        ...(item.aliases || []),
      ]
        .map((v) => normalizeCatalogText(v))
        .join(' ');
      return haystack.includes(q);
    });
  }, [
    customEntries,
    searchQuery,
    onlyDuplicates,
    onlySuspectBarcodes,
    duplicateMap,
    suspectBarcodeIds,
  ]);

  const startEditing = (item) => {
    setEditingEntry(item);
    setEditName(item.name || '');
    setEditBarcode(item.barcode || '');
    setEditUnit(item.unit || 'p');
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
    if (!editAliases.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      setEditAliases((prev) => [...prev, trimmed]);
    }
    setNewAlias('');
  };

  const handleRemoveAlias = (aliasToRemove) => {
    setEditAliases((prev) => prev.filter((a) => a !== aliasToRemove));
  };

  const handleSaveEdit = async () => {
    if (!uid || !editingEntry) return;
    const cleanName = editName.trim();
    if (!cleanName) {
      Alert.alert('Nom requis', 'Le nom du produit ne peut pas être vide.');
      return;
    }

    try {
      setSaving(true);
      await updateCatalogEntryDoc(uid, editingEntry.id, {
        name: cleanName,
        barcode: editBarcode.trim() || null,
        unit: editUnit.trim() || 'p',
        aliases: editAliases,
      });
      closeEditor();
    } catch (e) {
      Alert.alert('Erreur', "Impossible d'enregistrer les modifications.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    Alert.alert(
      'Supprimer cette fiche ?',
      `« ${item.name} » sera retiré de ta mémoire personnelle.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCatalogEntryDoc(uid, item.id);
              if (editingEntry?.id === item.id) closeEditor();
            } catch (e) {
              Alert.alert('Erreur', 'Suppression impossible.');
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
    } catch (e) {
      Alert.alert('Erreur', 'Le regroupement a échoué.');
    } finally {
      setMerging(false);
    }
  };

  const handleSaveDatasetToDb = async () => {
    if (!uid) return;
    if (customEntries.length === 0) {
      Alert.alert('Aucune fiche', 'Aucune fiche personnalisée à enregistrer dans le set.');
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
        'Set enregistré en base',
        `${count} fiche(s) sauvegardée(s) dans Firestore.`
      );
    } catch (e) {
      Alert.alert('Erreur', "Impossible d'enregistrer le set dans Firestore.");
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
          'Set vide',
          'Aucun dataset enregistré dans Firestore pour ce compte.'
        );
        return;
      }

      const count = await restoreCatalogDatasetDoc(
        uid,
        DEFAULT_CATALOG_DATASET_ID
      );
      setSavedDatasetCount(list.length);
      Alert.alert(
        'Set réinjecté',
        `${count} fiche(s) du set écrasée(s). Les autres fiches du catalogue n'ont pas été touchées.`
      );
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de réinjecter le set depuis Firestore.');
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
      aliases: [...editAliases],
    };

    closeEditor();

    onOpenScannerForBarcode((scannedCode) => {
      setEditingEntry(draftSnapshot.entry);
      setEditName(draftSnapshot.name);
      setEditUnit(draftSnapshot.unit);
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
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
              <Ionicons
                name={item.barcode ? 'barcode-outline' : 'create-outline'}
                size={20}
                color="#64748B"
              />
            </View>
          )}

          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.name}
            </Text>

            <View style={styles.metaRow}>
              {item.barcode ? (
                <View
                  style={[
                    styles.badgeBarcode,
                    isSuspect && styles.badgeSuspect,
                  ]}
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
                      ? `Code suspect (${String(item.barcode).length} car.)`
                      : item.barcode}
                  </Text>
                </View>
              ) : (
                <View style={styles.badgeManual}>
                  <Text style={styles.badgeManualText}>Sans code-barres</Text>
                </View>
              )}

              {item.unit && item.unit !== 'p' ? (
                <View style={styles.badgeUnit}>
                  <Text style={styles.badgeUnitText}>{item.unit}</Text>
                </View>
              ) : null}
            </View>

            {isSuspect && (
              <Text style={styles.suspectDetailText} numberOfLines={1}>
                EAN : {item.barcode}
              </Text>
            )}

            {extraAliases.length > 0 && (
              <Text style={styles.aliasLine} numberOfLines={2}>
                Alias : {extraAliases.join(', ')}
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

        {duplicateTarget && (
          <View style={styles.duplicateBanner}>
            <Text style={styles.duplicateText} numberOfLines={1}>
              Doublon avec « {duplicateTarget.name} »
            </Text>
            <TouchableOpacity
              style={styles.mergeBtn}
              onPress={() => openMergeDialog(item, duplicateTarget)}
            >
              <Ionicons name="checkmark-circle-outline" size={14} color="#FFFFFF" />
              <Text style={styles.mergeBtnText}>Garder celui-ci</Text>
            </TouchableOpacity>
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
            <View>
              <Text style={styles.headerTitle}>Mes produits personnalisés</Text>
              <Text style={styles.headerSubtitle}>
                {customEntries.length} fiche{customEntries.length > 1 ? 's' : ''} (manuels & modifiés)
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
                placeholder="Rechercher un nom, alias ou code-barres..."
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

            <View style={styles.chipsRow}>
              {suspectBarcodeIds.size > 0 && (
                <TouchableOpacity
                  style={[
                    styles.suspectFilterChip,
                    onlySuspectBarcodes && styles.suspectFilterChipActive,
                  ]}
                  onPress={() => setOnlySuspectBarcodes((v) => !v)}
                >
                  <Ionicons
                    name="warning-outline"
                    size={15}
                    color={onlySuspectBarcodes ? '#FFFFFF' : '#B91C1C'}
                  />
                  <Text
                    style={[
                      styles.suspectFilterText,
                      onlySuspectBarcodes && styles.suspectFilterTextActive,
                    ]}
                  >
                    Codes suspects ({suspectBarcodeIds.size})
                  </Text>
                </TouchableOpacity>
              )}

              {duplicateMap.size > 0 && (
                <TouchableOpacity
                  style={[
                    styles.dupFilterChip,
                    onlyDuplicates && styles.dupFilterChipActive,
                  ]}
                  onPress={() => setOnlyDuplicates((v) => !v)}
                >
                  <Ionicons
                    name="git-merge-outline"
                    size={15}
                    color={onlyDuplicates ? '#FFFFFF' : '#B45309'}
                  />
                  <Text
                    style={[
                      styles.dupFilterText,
                      onlyDuplicates && styles.dupFilterTextActive,
                    ]}
                  >
                    Doublons ({duplicateMap.size})
                  </Text>
                </TouchableOpacity>
              )}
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
                    Sauver set ({customEntries.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.debugBtnPrimary,
                    datasetBusy && { opacity: 0.6 },
                  ]}
                  onPress={handleInjectDatasetFromDb}
                  disabled={datasetBusy || saving}
                >
                  <Ionicons name="cloud-download-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.debugBtnPrimaryText}>
                    Réinjecter ({savedDatasetCount})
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
                <Text style={styles.emptyTitle}>Aucune fiche trouvée</Text>
                <Text style={styles.emptySub}>
                  Seuls tes articles créés manuellement ou modifiés après un scan apparaissent ici.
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
                <Text style={styles.editTitle}>Modifier la fiche</Text>
                <TouchableOpacity onPress={closeEditor}>
                  <Ionicons name="close" size={22} color="#334155" />
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Nom principal</Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Nom du produit"
              />

              <View style={styles.rowInputs}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.label}>Code-barres (EAN)</Text>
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
                  <Text style={styles.label}>Unité défaut</Text>
                  <TextInput
                    style={styles.input}
                    value={editUnit}
                    onChangeText={setEditUnit}
                    placeholder="kg, L, p"
                  />
                </View>
              </View>

              <Text style={styles.label}>Alias enregistrés</Text>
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
                  placeholder="Ajouter un alias..."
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
                    <Text style={styles.deleteBtnFullText}>Supprimer</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                  onPress={handleSaveEdit}
                  disabled={saving}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Enregistrement...' : 'Enregistrer'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modale d'arbitrage pour regrouper un doublon en choisissant les infos prioritaires */}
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
                <Text style={styles.editTitle}>Garder cette fiche principale</Text>
                <TouchableOpacity onPress={() => setMergePair(null)}>
                  <Ionicons name="close" size={22} color="#334155" />
                </TouchableOpacity>
              </View>

              {mergePair && (
                <>
                  <Text style={styles.mergeInfoText}>
                    La fiche « {mergePair.primary.name} » sera conservée et «{' '}
                    {mergePair.secondary.name} » sera ajoutée en alias puis supprimée.
                  </Text>

                  {hasDiffNames && (
                    <>
                      <Text style={styles.label}>Nom principal à conserver</Text>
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
                                    selected
                                      ? 'radio-button-on'
                                      : 'radio-button-off'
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
                      <Text style={styles.label}>Photo à conserver</Text>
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
                              <Image
                                source={{ uri: imgOpt.uri }}
                                style={styles.imageChoicePreview}
                              />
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
                      <Text style={styles.label}>Code-barres (EAN) à conserver</Text>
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
                                  selected
                                    ? 'radio-button-on'
                                    : 'radio-button-off'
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
                      <Text style={styles.cancelBtnText}>Annuler</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.saveBtn, merging && { opacity: 0.6 }]}
                      onPress={handleConfirmMerge}
                      disabled={merging}
                    >
                      <Text style={styles.saveBtnText}>
                        {merging ? 'Regroupement...' : 'Confirmer'}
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
    flexWrap: 'wrap',
    gap: 8,
  },
  suspectFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    gap: 6,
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
  debugBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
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
  debugBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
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
  thumb: { width: 46, height: 46, borderRadius: 8, backgroundColor: '#F1F5F9' },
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
  badgeSuspect: {
    backgroundColor: '#FEE2E2',
  },
  badgeSuspectText: {
    color: '#B91C1C',
  },
  suspectDetailText: {
    fontSize: 11,
    color: '#991B1B',
  },
  badgeManual: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeManualText: { fontSize: 11, color: '#475569' },
  badgeUnit: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeUnitText: { fontSize: 11, fontWeight: '600', color: '#0369A1' },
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
  duplicateBanner: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FEF3C7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  duplicateText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#B45309' },
  mergeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  mergeBtnText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },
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
  editScrollContent: {
    padding: 18,
    gap: 8,
  },
  editHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  editTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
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
  mergeInfoText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  choiceList: {
    gap: 6,
    marginTop: 2,
  },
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
  choiceOptionActive: {
    borderColor: '#0F766E',
    backgroundColor: '#F0FDFA',
  },
  choiceOptionText: {
    flex: 1,
    fontSize: 13,
    color: '#334155',
    fontWeight: '500',
  },
  choiceOptionTextActive: {
    color: '#0F766E',
    fontWeight: '700',
  },
  imageChoicesRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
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
  imageChoiceCardActive: {
    borderColor: '#0F766E',
    backgroundColor: '#F0FDFA',
  },
  imageChoicePreview: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  imageChoiceCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
});