import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  getBofrostPreset,
  searchBofrostAutocomplete,
  fetchBofrostProductsByCodes,
} from '../services/bofrostService';
import { formatEuroPrice } from '../utils/bofrostTotals';

const MIN_QUERY_LENGTH = 3;
const DEFAULT_DEBOUNCE_MS = 350;

export default function BofrostAddModal({
  visible,
  onClose,
  sitePresetId = 'be-fr',
  locale = 'fr-BE',
  onAddProduct,
  onInspectProduct = null,
}) {
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingCode, setAddingCode] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const requestIdRef = useRef(0);
  const preset = getBofrostPreset(sitePresetId);

  // Réinitialise à la fermeture
  useEffect(() => {
    if (!visible) {
      requestIdRef.current += 1;
      setQueryText('');
      setResults([]);
      setLoading(false);
      setAddingCode(null);
      setErrorMsg(null);
    }
  }, [visible]);

  // Recherche avec seuil 3 caractères + debounce
  useEffect(() => {
    if (!visible) return;
    const trimmed = queryText.trim();

    if (trimmed.length < MIN_QUERY_LENGTH) {
      requestIdRef.current += 1;
      setResults([]);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    setErrorMsg(null);

    const timer = setTimeout(async () => {
      try {
        const items = await searchBofrostAutocomplete(trimmed, sitePresetId);
        if (requestIdRef.current !== currentRequestId) return;
        setResults(Array.isArray(items) ? items : []);
      } catch (err) {
        if (requestIdRef.current !== currentRequestId) return;
        setResults([]);
        setErrorMsg(err?.message || 'Erreur lors de la recherche bofrost*.');
      } finally {
        if (requestIdRef.current === currentRequestId) {
          setLoading(false);
        }
      }
    }, DEFAULT_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [visible, queryText, sitePresetId]);

  const handleAdd = async (product) => {
    const code = product?.bofrostCode ? String(product.bofrostCode).trim() : null;
    if (addingCode) return;

    try {
      setAddingCode(code || product.name);
      let enriched = product;

      // Enrichit via /econda/products (mis en cache) pour avoir la vraie catégorie et l'image HD
      if (code) {
        const map = await fetchBofrostProductsByCodes(code, sitePresetId).catch(
          () => ({})
        );
        if (map?.[code]) {
          enriched = {
            ...product,
            ...map[code],
            image: map[code].image || product.image || null,
            detailImage: map[code].detailImage || map[code].image || product.image || null,
          };
        }
      }

      await onAddProduct?.({
        ...enriched,
        bofrostCode: code,
        unit: 'p',
        quantity: 1,
        sitePresetId,
        source: 'bofrost',
      });
    } finally {
      setAddingCode(null);
    }
  };

  const trimmedLength = queryText.trim().length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.title}>Ajouter un article bofrost*</Text>
              <Text style={styles.presetBadge}>{preset.label}</Text>
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Fermer</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <TextInput
              value={queryText}
              onChangeText={setQueryText}
              placeholder="Nom du produit ou code article (min. 3 car.)..."
              placeholderTextColor="#94A3B8"
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              style={styles.input}
            />

            {loading ? (
              <ActivityIndicator size="small" color="#00417A" />
            ) : queryText.length > 0 ? (
              <TouchableOpacity
                onPress={() => setQueryText('')}
                style={styles.clearBtn}
              >
                <Text style={styles.clearBtnText}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {trimmedLength < MIN_QUERY_LENGTH ? (
            <View style={styles.helperContainer}>
              <Text style={styles.helperText}>
                {trimmedLength === 0
                  ? 'Saisissez au moins 3 caractères (ex. « pom » ou « 028 ») pour explorer le catalogue.'
                  : `Encore ${MIN_QUERY_LENGTH - trimmedLength} caractère${
                      MIN_QUERY_LENGTH - trimmedLength > 1 ? 's' : ''
                    }...`}
              </Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.helperContainer}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : !loading && results.length === 0 ? (
            <View style={styles.helperContainer}>
              <Text style={styles.helperText}>
                Aucun produit trouvé pour « {queryText.trim()} ».
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
            >
              {results.map((item, idx) => {
                const key = `${item.bofrostCode || item.name}-${idx}`;
                const isThisAdding =
                  addingCode !== null &&
                  addingCode === (item.bofrostCode || item.name);

                return (
                  <View key={key} style={styles.resultRow}>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() =>
                        onInspectProduct
                          ? onInspectProduct(item)
                          : handleAdd(item)
                      }
                      style={styles.resultMain}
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
                        <Text style={styles.name} numberOfLines={2}>
                          {item.name}
                        </Text>

                        <View style={styles.subLine}>
                          {item.bofrostCode ? (
                            <Text style={styles.codeTag}>
                              #{item.bofrostCode}
                            </Text>
                          ) : null}
                          {item.grammage ? (
                            <Text style={styles.grammage} numberOfLines={1}>
                              {item.grammage}
                            </Text>
                          ) : null}
                          {item.unitPrice !== null &&
                          item.unitPrice !== undefined ? (
                            <Text style={styles.price}>
                              {formatEuroPrice(item.unitPrice, locale)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      disabled={addingCode !== null}
                      onPress={() => handleAdd(item)}
                      style={styles.addBtn}
                    >
                      {isThisAdding ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.addBtnText}>+ 1 p</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    height: '82%',
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  presetBadge: {
    backgroundColor: '#E6F4F1',
    color: '#007A57',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  closeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  closeBtnText: {
    color: '#00417A',
    fontSize: 14,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  input: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: '#0F172A',
  },
  clearBtn: {
    padding: 6,
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  helperContainer: {
    padding: 24,
    alignItems: 'center',
  },
  helperText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    textAlign: 'center',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  resultMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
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
  subLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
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
  grammage: {
    fontSize: 11,
    color: '#64748B',
    flexShrink: 1,
  },
  price: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00A878',
  },
  addBtn: {
    backgroundColor: '#00417A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 56,
    alignItems: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});