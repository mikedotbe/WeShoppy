import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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

import { lookupBarcode } from '../services/productService';
import { lookupCollectAndGoBarcodeWithDebug } from '../services/collectAndGoService';
import { lookupBookByIsbn, isIsbnBarcode } from '../services/bookService';

let lookupCarrefourBeByBarcode = null;
try {
  // eslint-disable-next-line global-require
  const cbeMod = require('../services/carrefourBeService');
  lookupCarrefourBeByBarcode =
    cbeMod.lookupCarrefourBeByBarcode ||
    cbeMod.lookupCarrefourBe ||
    cbeMod.default ||
    null;
} catch {
  lookupCarrefourBeByBarcode = null;
}

let lookupDelhaizeByBarcode = null;
try {
  // eslint-disable-next-line global-require
  const delMod = require('../services/delhaizeService');
  lookupDelhaizeByBarcode =
    delMod.lookupDelhaizeByBarcode ||
    delMod.lookupDelhaize ||
    delMod.default ||
    null;
} catch {
  lookupDelhaizeByBarcode = null;
}

// Codes-barres & ISBN connus dans le projet (avec mini label d'aide)
export const KNOWN_TEST_BARCODES = [
  {
    code: '5410138001216',
    label: 'Douwe Egberts grains dessert 500g (CAG OK, CBE/DEL 403)',
  },
  {
    code: '5410138076234',
    label: 'Douwe Egberts / réf. 5410138076234 (test repli / absent CAG)',
  },
  {
    code: '9782803636334',
    label: 'Livre / ISBN-13 (test Book Service)',
  },
  {
    code: '9782070360024',
    label: 'Livre / ISBN-13 FR (test Book Service)',
  },
  {
    code: '9780140449136',
    label: 'Livre / ISBN-13 EN (test Book Service)',
  },
  {
    code: '3256549996602',
    label: 'Pasquier - Pains au lait / Melkbroodjes',
  },
  {
    code: '2956627104066',
    label: 'Moelleux de porc (manuel / code court)',
  },
  {
    code: '0105413910004740310300029139220406152612191015091226',
    label: 'Code long / suspect (> 14 car.) - Moelleux de porc',
  },
  {
    code: '3059945007527',
    label: 'Woolite (OpenFoodFacts)',
  },
  {
    code: '3487400007063',
    label: "Ben's Original Long grain 220g (CAG)",
  },
  {
    code: '54032491',
    label: 'Minute Maid Orange-nectar 33cl (EAN-8 / CAG)',
  },
  {
    code: '3560071463137',
    label: 'Sauce soja sucrée Carrefour 250ml (OFF)',
  },
  {
    code: '5413848131907',
    label: 'Come A Casa lasagne bolognaise 400g (CAG)',
  },
];

function formatPackagingSummary(data) {
  if (!data) return '—';
  const parts = [];
  if (data.netWeight?.amount && data.netWeight?.unit) {
    parts.push(`${data.netWeight.amount} ${data.netWeight.unit}`);
  } else if (data.unitWeight && data.unitWeightType) {
    parts.push(`${data.unitWeight} ${data.unitWeightType}`);
  }
  if (data.content && !parts.includes(String(data.content))) {
    parts.push(String(data.content));
  }
  if (data.packaging && !parts.includes(String(data.packaging))) {
    parts.push(String(data.packaging));
  }
  if (data.bookFormat && !parts.includes(String(data.bookFormat))) {
    parts.push(String(data.bookFormat));
  }
  if (data.pages) {
    parts.push(`${data.pages} p.`);
  }
  if (data.unit && data.unit !== 'p') {
    parts.push(`unité: ${data.unit}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Non précisé';
}

function formatPriceSummary(data) {
  if (!data) return '—';
  if (data.priceFormatted) {
    return data.unitPrice
      ? `${data.priceFormatted} (${data.unitPrice})`
      : data.priceFormatted;
  }
  if (data.priceRaw != null) {
    const vol = data.pricePerVolRaw ? ` · ${data.pricePerVolRaw}` : '';
    return `${data.priceRaw} ${data.currency || 'EUR'}${vol}`;
  }
  if (data.price != null) {
    return `${data.price} €`;
  }
  return '—';
}

function formatAuthorsOrBrand(data) {
  if (!data) return null;
  if (data.brand) return data.brand;
  if (data.publisher) return data.publisher;
  if (Array.isArray(data.authors) && data.authors.length > 0) {
    return data.authors.join(', ');
  }
  return null;
}

async function runSourceSafe(sourceId, fn) {
  const startedAt = Date.now();
  try {
    const res = await fn();
    return {
      id: sourceId,
      ok: Boolean(res),
      durationMs: Date.now() - startedAt,
      data: res || null,
      error: null,
    };
  } catch (err) {
    const message = err?.message || String(err);
    const is403 = /403|forbidden|cloudflare/i.test(message);
    return {
      id: sourceId,
      ok: false,
      durationMs: Date.now() - startedAt,
      data: null,
      error: is403 ? `403 / Bloqué (${message})` : message,
    };
  }
}

export default function BarcodeLookupDebugModal({
  visible,
  onClose,
  language = 'fr',
  extraEntries = [],
}) {
  const barcodeOptions = useMemo(() => {
    const map = new Map();
    KNOWN_TEST_BARCODES.forEach((item) => {
      map.set(item.code, item);
    });
    (extraEntries || []).forEach((entry) => {
      const code = String(entry?.barcode || '').trim();
      if (!code || map.has(code)) return;
      map.set(code, {
        code,
        label: entry.name ? `${entry.name} (catalogue)` : 'Catalogue perso',
      });
    });
    return Array.from(map.values());
  }, [extraEntries]);

  const [selectedCode, setSelectedCode] = useState(
    KNOWN_TEST_BARCODES[0]?.code || ''
  );
  const [customBarcode, setCustomBarcode] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [showRawJson, setShowRawJson] = useState(false);

  const activeBarcode = (customBarcode.trim() || selectedCode || '').trim();
  const selectedOption = barcodeOptions.find((o) => o.code === selectedCode);

  const handleRunLookup = async () => {
    if (!activeBarcode || loading) return;
    setLoading(true);
    setShowRawJson(false);

    try {
      const [orchestrated, cagRes, cbeRes, delRes, bookRes] =
        await Promise.all([
          runSourceSafe('PIPELINE (lookupBarcode)', () =>
            lookupBarcode(activeBarcode, language)
          ),
          runSourceSafe('CAG (Collect & Go)', async () => {
            const r = await lookupCollectAndGoBarcodeWithDebug(
              activeBarcode,
              language
            );
            if (!r?.product) {
              throw new Error(r?.debugReason || 'Aucun résultat');
            }
            return { ...r.product, _debugReason: r.debugReason };
          }),
          runSourceSafe('CBE (Carrefour BE)', async () => {
            if (!lookupCarrefourBeByBarcode) {
              throw new Error('Export introuvable dans carrefourBeService.js');
            }
            return lookupCarrefourBeByBarcode(activeBarcode, language);
          }),
          runSourceSafe('DEL (Delhaize BE)', async () => {
            if (!lookupDelhaizeByBarcode) {
              throw new Error('Export introuvable dans delhaizeService.js');
            }
            return lookupDelhaizeByBarcode(activeBarcode, language);
          }),
          runSourceSafe('BOOK (Book Service)', async () => {
            if (!isIsbnBarcode(activeBarcode)) {
              throw new Error('Code non ISBN-13 (978/979 attendu)');
            }
            const res = await lookupBookByIsbn(activeBarcode);
            if (!res) {
              throw new Error('Aucun livre trouvé (Club / OL / BnF)');
            }
            return res;
          }),
        ]);

      setReport({
        barcode: activeBarcode,
        testedAt: new Date().toLocaleTimeString(),
        orchestrated,
        sources: [cagRes, cbeRes, delRes, bookRes],
      });
    } finally {
      setLoading(false);
    }
  };

  const renderSourceCard = (entry) => {
    const d = entry.data;
    const isBlocked =
      typeof entry.error === 'string' && /403|cloudflare/i.test(entry.error);
    const brandOrAuthor = formatAuthorsOrBrand(d);

    return (
      <View
        key={entry.id}
        style={[
          styles.sourceCard,
          entry.ok
            ? styles.sourceCardOk
            : isBlocked
            ? styles.sourceCardBlocked
            : styles.sourceCardMiss,
        ]}
      >
        <View style={styles.sourceHeader}>
          <View style={styles.sourceTitleRow}>
            <Ionicons
              name={
                entry.ok
                  ? 'checkmark-circle'
                  : isBlocked
                  ? 'shield-outline'
                  : 'alert-circle-outline'
              }
              size={18}
              color={
                entry.ok ? '#059669' : isBlocked ? '#DC2626' : '#D97706'
              }
            />
            <Text style={styles.sourceTitle}>{entry.id}</Text>
          </View>
          <Text style={styles.durationText}>{entry.durationMs} ms</Text>
        </View>

        {entry.ok && d ? (
          <View style={styles.sourceBody}>
            <View style={styles.productRow}>
              {d.image || d.thumbnailUrl ? (
                <Image
                  source={{ uri: d.image || d.thumbnailUrl }}
                  style={styles.thumb}
                />
              ) : (
                <View style={[styles.thumb, styles.thumbEmpty]}>
                  <Ionicons name="cube-outline" size={20} color="#94A3B8" />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.prodName}>
                  {d.name || d.productName || d.title}
                </Text>
                {brandOrAuthor ? (
                  <Text style={styles.prodMeta}>
                    Marque / Auteur / Éditeur : {brandOrAuthor}
                  </Text>
                ) : null}
                <Text style={styles.prodMeta}>
                  Unité / Packaging : {formatPackagingSummary(d)}
                </Text>
                <Text style={styles.prodMeta}>
                  Prix : {formatPriceSummary(d)}
                </Text>
                {d.categoryLabel || d.categoriesTags?.length ? (
                  <Text style={styles.prodMeta} numberOfLines={2}>
                    Rayon / Genre :{' '}
                    {d.categoryLabel || d.categoriesTags.join(' > ')}
                  </Text>
                ) : null}
              </View>
            </View>
            {d.debug || d._debugReason ? (
              <Text style={styles.debugNote}>
                {d._debugReason || d.debug}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.errorText}>
            {entry.error || 'Aucune fiche retournée'}
          </Text>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={Boolean(visible)}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Test Lookup Codes-Barres</Text>
            <Text style={styles.headerSubtitle}>
              Comparaison CAG · CBE · DEL · BOOK · Pipeline
            </Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>Liste déroulante des codes connus</Text>
          <TouchableOpacity
            style={styles.dropdownBtn}
            onPress={() => setPickerOpen(true)}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.dropdownCode} numberOfLines={1}>
                {selectedCode || 'Choisir un code'}
              </Text>
              <Text style={styles.dropdownLabel} numberOfLines={2}>
                {selectedOption?.label || 'Sélectionner un EAN / ISBN de test'}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={20} color="#334155" />
          </TouchableOpacity>

          <Text style={styles.label}>Ou saisir / coller un code libre</Text>
          <TextInput
            style={styles.input}
            value={customBarcode}
            onChangeText={setCustomBarcode}
            placeholder={selectedCode || 'Ex: 5410138001216 ou 9782803636334'}
            placeholderTextColor="#94A3B8"
            keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
          />

          <TouchableOpacity
            style={[
              styles.runBtn,
              (!activeBarcode || loading) && styles.runBtnDisabled,
            ]}
            onPress={handleRunLookup}
            disabled={!activeBarcode || loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="search" size={18} color="#FFFFFF" />
                <Text style={styles.runBtnText}>
                  Interroger les services ({activeBarcode || '—'})
                </Text>
              </>
            )}
          </TouchableOpacity>

          {report && (
            <View style={styles.reportSection}>
              <View style={styles.reportMetaRow}>
                <Text style={styles.reportTitle}>
                  Résultat · {report.barcode}
                </Text>
                <Text style={styles.reportTime}>{report.testedAt}</Text>
              </View>

              {renderSourceCard(report.orchestrated)}

              <Text style={styles.subSectionTitle}>Détail par service</Text>
              {report.sources.map(renderSourceCard)}

              <TouchableOpacity
                style={styles.jsonToggleBtn}
                onPress={() => setShowRawJson((v) => !v)}
              >
                <Ionicons
                  name={showRawJson ? 'code-slash' : 'code-slash-outline'}
                  size={16}
                  color="#0F172A"
                />
                <Text style={styles.jsonToggleText}>
                  {showRawJson ? 'Masquer le JSON brut' : 'Afficher le JSON brut'}
                </Text>
              </TouchableOpacity>

              {showRawJson && (
                <View style={styles.jsonBox}>
                  <Text style={styles.jsonText} selectable>
                    {JSON.stringify(report, null, 2)}
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        <Modal
          visible={pickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setPickerOpen(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View style={styles.pickerCard}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Choisir un code-barres</Text>
                <TouchableOpacity onPress={() => setPickerOpen(false)}>
                  <Ionicons name="close" size={22} color="#334155" />
                </TouchableOpacity>
              </View>
              <ScrollView>
                {barcodeOptions.map((opt) => {
                  const active = opt.code === selectedCode;
                  return (
                    <TouchableOpacity
                      key={opt.code}
                      style={[
                        styles.pickerItem,
                        active && styles.pickerItemActive,
                      ]}
                      onPress={() => {
                        setSelectedCode(opt.code);
                        setCustomBarcode('');
                        setPickerOpen(false);
                      }}
                    >
                      <Text style={styles.pickerCode} numberOfLines={1}>
                        {opt.code}
                      </Text>
                      <Text style={styles.pickerLabel}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Modal>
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
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 4 },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
  },
  dropdownCode: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  dropdownLabel: { fontSize: 12, color: '#64748B', marginTop: 2 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: '#0F172A',
  },
  runBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F766E',
    borderRadius: 12,
    height: 46,
    marginTop: 4,
  },
  runBtnDisabled: { opacity: 0.5 },
  runBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  reportSection: { marginTop: 14, gap: 10 },
  reportMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reportTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  reportTime: { fontSize: 12, color: '#64748B' },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  sourceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    gap: 8,
  },
  sourceCardOk: { borderColor: '#A7F3D0', backgroundColor: '#F0FDF4' },
  sourceCardBlocked: { borderColor: '#FECACA', backgroundColor: '#FEF2F2' },
  sourceCardMiss: { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' },
  sourceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sourceTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sourceTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  durationText: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  sourceBody: { gap: 6 },
  productRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  prodName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  prodMeta: { fontSize: 12, color: '#334155', marginTop: 1 },
  debugNote: { fontSize: 11, color: '#475569', fontStyle: 'italic' },
  errorText: { fontSize: 12, color: '#991B1B', fontWeight: '500' },
  jsonToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E2E8F0',
    paddingVertical: 10,
    borderRadius: 10,
  },
  jsonToggleText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  jsonBox: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
  },
  jsonText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  pickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    maxHeight: '80%',
    padding: 14,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  pickerTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  pickerItem: {
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerItemActive: { backgroundColor: '#F0FDFA' },
  pickerCode: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  pickerLabel: { fontSize: 12, color: '#334155', marginTop: 2 },
});