import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { t } from '../i18n/translations';

import * as productService from '../services/productService';
import * as collectAndGoService from '../services/collectAndGoService';
import { lookupBookByIsbn, isIsbnBarcode } from '../services/bookService';
import {
  lookupCarrefourBeByBarcode,
  searchCarrefourBe,
} from '../services/carrefourBeService';
import {
  lookupCarrefourFrByBarcode,
  searchCarrefourFr,
} from '../services/carrefourFrService';
import {
  lookupDelhaizeByBarcode,
  searchDelhaize,
} from '../services/delhaizeService';
import {
  lookupActionBeByBarcode,
  searchActionBe,
} from '../services/actionBeService';
import {
  lookupHuboByBarcode,
  searchHubo,
  fetchHuboRawDebug,
} from '../services/huboService';
import {
  lookupVandenBorreByBarcode,
  searchVandenBorre,
  fetchVandenBorreRawDebug,
} from '../services/vandenBorreService';
import {
  lookupCoolblueByBarcode,
  searchCoolblue,
  fetchCoolblueRawDebug,
} from '../services/coolblueService';
import {
  searchGeorges,
  fetchGeorgesRawDebug,
} from '../services/georgesService';
import {
  lookupMrBricolageByBarcode,
  searchMrBricolage,
  fetchMrBricolageRawDebug,
} from '../services/mrBricolageService';

const lookupBarcodeFn =
  typeof productService?.lookupBarcode === 'function'
    ? productService.lookupBarcode
    : null;

const searchOpenFoodFactsTextFn =
  typeof productService?.searchProductsByName === 'function'
    ? productService.searchProductsByName
    : typeof productService?.searchOpenFoodFacts === 'function'
    ? productService.searchOpenFoodFacts
    : null;

const lookupCollectAndGoWithDebugFn =
  typeof collectAndGoService?.lookupCollectAndGoBarcodeWithDebug === 'function'
    ? collectAndGoService.lookupCollectAndGoBarcodeWithDebug
    : null;

const searchCollectAndGoTextFn =
  typeof collectAndGoService?.searchCollectAndGoByTerm === 'function'
    ? collectAndGoService.searchCollectAndGoByTerm
    : typeof collectAndGoService?.searchCollectAndGo === 'function'
    ? collectAndGoService.searchCollectAndGo
    : null;

export const KNOWN_TEST_BARCODES = [
  {
    code: 'DOUWE EGBERTS grains dessert 500g',
    label: 'Sans barcode · Recherche texte (CAG · CBE · CFR · DEL · OFF)',
    isQuery: true,
  },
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
  {
    code: '5410439076470',
    label: 'Hapax vis à bois 25x4 mm (EAN-13 · Hubo.be)',
  },
  {
    code: '3221616093096',
    label: 'Rowenta Compact Power XXL (EAN-13 · Vanden Borre)',
  },
  {
    code: '8806097827481',
    label: 'Samsung Galaxy S26 256 Go (EAN-13 · Coolblue.be)',
  },
  {
    code: '5410439551830',
    label: 'Vis à bois laiton 4x40 mm (EAN-13 · Mr.Bricolage BE)',
  },
];

function isPureBarcode(value = '') {
  return /^[0-9]{8,}$/.test(String(value || '').trim());
}

function normalizeEanForAudit(code) {
  const digits = String(code || '').replace(/\D+/g, '');
  if (!digits) return null;
  if (digits.length === 14 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function buildBarcodeAuditFromItem(item) {
  if (!item || typeof item !== 'object') return null;
  const rawList = [
    item.barcode,
    ...(Array.isArray(item.barcodes) ? item.barcodes : []),
  ].filter(Boolean);

  const normalized = rawList.map(normalizeEanForAudit).filter(Boolean);
  const uniqueNormalized = Array.from(new Set(normalized));

  return {
    name: item.name || item.productName || null,
    externalId: item.externalId || item.uniqueId || null,
    primaryBarcode: item.barcode || null,
    rawBarcodesCount: rawList.length,
    uniqueNormalizedBarcodes: uniqueNormalized,
    duplicatesCount: Math.max(0, normalized.length - uniqueNormalized.length),
  };
}

function attachBarcodeAudit(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  const items = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.results)
    ? payload.results
    : [payload];

  const auditItems = items
    .slice(0, 8)
    .map(buildBarcodeAuditFromItem)
    .filter(Boolean);

  const totalDuplicates = auditItems.reduce(
    (sum, a) => sum + (a.duplicatesCount || 0),
    0
  );

  return {
    ...payload,
    _barcodeAudit: {
      checkedItems: auditItems.length,
      totalDuplicates,
      items: auditItems,
    },
  };
}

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

async function shareJsonPayload(payload, slugBase) {
  const jsonString = JSON.stringify(payload, null, 2);
  if (!jsonString) return;

  const safeSlug = String(slugBase || 'lookup')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const fileName = `weshoppy-lookup-${safeSlug || 'result'}-${Date.now()}.json`;

  let FileSystem = null;
  let Sharing = null;
  let fsError = null;
  let sharingError = null;

  try {
    // eslint-disable-next-line global-require
    FileSystem = require('expo-file-system');
  } catch (e) {
    fsError = e?.message || String(e);
  }

  try {
    // eslint-disable-next-line global-require
    Sharing = require('expo-sharing');
  } catch (e) {
    sharingError = e?.message || String(e);
  }

  let sharingAvailable = false;
  let availableErr = null;
  try {
    if (typeof Sharing?.isAvailableAsync === 'function') {
      sharingAvailable = await Sharing.isAvailableAsync();
    }
  } catch (e) {
    availableErr = e?.message || String(e);
  }

  try {
    let fileUri = null;

    if (FileSystem?.Paths?.cache && typeof FileSystem?.File === 'function') {
      const fileObj = new FileSystem.File(FileSystem.Paths.cache, fileName);
      if (typeof fileObj.create === 'function') {
        fileObj.create({ overwrite: true });
      }
      if (typeof fileObj.write === 'function') {
        fileObj.write(jsonString);
        fileUri = fileObj.uri;
      }
    }

    if (!fileUri) {
      const baseDir =
        FileSystem?.cacheDirectory || FileSystem?.documentDirectory;
      if (baseDir && typeof FileSystem?.writeAsStringAsync === 'function') {
        fileUri = `${baseDir}${fileName}`;
        await FileSystem.writeAsStringAsync(fileUri, jsonString, {
          encoding: FileSystem.EncodingType?.UTF8 || 'utf8',
        });
      }
    }

    if (
      !fileUri ||
      !sharingAvailable ||
      typeof Sharing?.shareAsync !== 'function'
    ) {
      Alert.alert(
        'Partage fichier indisponible',
        [
          `fsError=${fsError || 'none'}`,
          `sharingError=${sharingError || 'none'}`,
          `availableErr=${availableErr || 'none'}`,
          `sharingAvailable=${sharingAvailable}`,
          `cacheDir=${Boolean(FileSystem?.cacheDirectory)}`,
          `docDir=${Boolean(FileSystem?.documentDirectory)}`,
          `hasPaths=${Boolean(FileSystem?.Paths?.cache)}`,
          `hasFileClass=${typeof FileSystem?.File === 'function'}`,
          `hasWriteAsync=${
            typeof FileSystem?.writeAsStringAsync === 'function'
          }`,
        ].join('\n')
      );
      return;
    }

    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: `Partager ${fileName}`,
      UTI: 'public.json',
    });
  } catch (err) {
    Alert.alert('Partage impossible', err?.message || String(err));
  }
}

export default function BarcodeLookupDebugModal({
  visible,
  onClose,
  language = 'fr',
  extraEntries = [],
  user = null,
  plan = 'free',
  isPro = false,
  appVersion = '',
  debugProOverride = null,
  onChangeDebugProOverride = null,
  onPreviewDebugItem = null,
  onOpenLinkingGuest = null,
  scannerActive = false,
  onOpenScannerForBarcode = null,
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

  const [activeTab, setActiveTab] = useState('lookup'); // 'lookup' | 'apis' | 'account'
  const [selectedCode, setSelectedCode] = useState(
    KNOWN_TEST_BARCODES[0]?.code || ''
  );
  const [customBarcode, setCustomBarcode] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [showRawJson, setShowRawJson] = useState(true);
  const [openSourceJsonIds, setOpenSourceJsonIds] = useState({});

  const [apiTestQuery, setApiTestQuery] = useState('');
  const [testingDelhaize, setTestingDelhaize] = useState(false);
  const [testingCarrefour, setTestingCarrefour] = useState(false);
  const [testingCarrefourFr, setTestingCarrefourFr] = useState(false);
  const [testingNewpharma, setTestingNewpharma] = useState(false);
  const [testingActionBe, setTestingActionBe] = useState(false);
  const [testingHubo, setTestingHubo] = useState(false);
  const [testingVandenBorre, setTestingVandenBorre] = useState(false);
  const [testingCoolblue, setTestingCoolblue] = useState(false);
  const [testingGeorges, setTestingGeorges] = useState(false);
  const [testingMrBricolage, setTestingMrBricolage] = useState(false);

  const trimmedApiQuery = apiTestQuery.trim();

  const handleTestDelhaizeApi = async () => {
    if (testingDelhaize) return;
    setTestingDelhaize(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const queryTerm = trimmedApiQuery || '3256549996602';
      const delhaizeLang = language === 'nl' ? 'nl' : 'fr';
      const variables = encodeURIComponent(
        JSON.stringify({
          skipManufacturerName: false,
          fields: 'FULL',
          term: queryTerm,
          channel: 'Web',
          lang: delhaizeLang,
          uniqueId: `weshoppy_${Date.now()}`,
        })
      );

      const extensions = encodeURIComponent(
        JSON.stringify({
          persistedQuery: {
            version: 1,
            sha256Hash:
              'eb8d430a526d1898426717153396ead8a1b9603ce79f36015bcc454c4ea999fd',
          },
        })
      );

      const url = `https://www.delhaize.be/api/v1/?operationName=HeaderSearchAutocomplete&variables=${variables}&extensions=${extensions}`;

      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/graphql-response+json, application/json, */*',
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
          Referer: 'https://www.delhaize.be/',
          Origin: 'https://www.delhaize.be',
          'x-apollo-operation-name': 'HeaderSearchAutocomplete',
          'apollo-require-preflight': 'true',
        },
      });

      const rawText = await res.text();
      console.log('[Delhaize Test] HTTP:', res.status, rawText.slice(0, 300));

      try {
        const json = JSON.parse(rawText);
        const firstProduct = json?.data?.searchAutocomplete?.products?.[0];

        if (firstProduct) {
          const cleanProductName = String(firstProduct.productName || '')
            .replace(/\s*\|\s*/g, ' - ')
            .trim();
          const fullName = [firstProduct.manufacturerName, cleanProductName]
            .filter(Boolean)
            .join(' - ');

          const fullImageUrl = firstProduct.thumbnailUrl
            ? firstProduct.thumbnailUrl.startsWith('http')
              ? firstProduct.thumbnailUrl
              : `https://www.delhaize.be${firstProduct.thumbnailUrl}`
            : null;

          const urlSegments = String(firstProduct.url || '')
            .split('/p/')[0]
            .replace(/^\/shop\//, '')
            .split('/')
            .map((s) => s.replace(/-/g, ' ').trim())
            .filter(Boolean);

          const previewItem = {
            id: '__DEBUG_DELHAIZE__',
            name: fullName,
            brand: firstProduct.manufacturerName || null,
            barcode: isPureBarcode(queryTerm) ? queryTerm : null,
            image: fullImageUrl,
            category: 'Autres',
            categoriesTags: urlSegments,
            tag: '',
            note: firstProduct.supplementaryPriceLabel2 || '',
            sourceDefaults: null,
          };

          if (onPreviewDebugItem) {
            onClose();
            onPreviewDebugItem(previewItem);
          } else {
            Alert.alert(
              `✅ Delhaize OK (HTTP ${res.status})`,
              `${fullName}\nFormat : ${firstProduct.supplementaryPriceLabel2 || '-'}\nImage : ${fullImageUrl || 'aucune'}`
            );
          }
        } else {
          Alert.alert(
            `⚠️ Delhaize JSON (HTTP ${res.status})`,
            JSON.stringify(json).slice(0, 300)
          );
        }
      } catch {
        Alert.alert(
          `❌ Delhaize Bloqué (HTTP ${res.status})`,
          rawText.slice(0, 280)
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Delhaize', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingDelhaize(false);
    }
  };

  const handleTestCarrefourApi = async () => {
    if (testingCarrefour) return;
    setTestingCarrefour(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const testEan = trimmedApiQuery || '3256549996602';
      const sfccLocale = language === 'nl' ? 'default' : 'fr_BE';
      const commonHeaders = {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        Referer: 'https://www.carrefour.be/',
        'X-Requested-With': 'XMLHttpRequest',
      };

      const suggestUrl = `https://www.carrefour.be/on/demandware.store/Sites-carrefour-be-Site/${sfccLocale}/SearchServices-GetSuggestions?q=${encodeURIComponent(
        testEan
      )}`;

      const suggestRes = await fetch(suggestUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          ...commonHeaders,
          Accept: 'text/html, */*',
        },
      });

      const suggestHtml = await suggestRes.text();
      console.log(
        '[Carrefour.be Test] Suggestions HTTP:',
        suggestRes.status,
        suggestHtml.slice(0, 250)
      );

      const pidMatch = suggestHtml.match(/href="[^"]+\/(\d+)\.html"/i);
      if (!pidMatch) {
        Alert.alert(
          `⚠️ Carrefour.be Suggestions (HTTP ${suggestRes.status})`,
          `Aucun PID trouvé pour ${testEan}.\n${suggestHtml.slice(0, 220)}`
        );
        return;
      }

      const pid = pidMatch[1];

      const qvUrl = `https://www.carrefour.be/on/demandware.store/Sites-carrefour-be-Site/${sfccLocale}/Product-ShowQuickView?pid=${encodeURIComponent(
        pid
      )}`;

      const qvRes = await fetch(qvUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          ...commonHeaders,
          Accept: 'application/json, */*',
        },
      });

      const qvRawText = await qvRes.text();
      console.log(
        '[Carrefour.be Test] QuickView HTTP:',
        qvRes.status,
        qvRawText.slice(0, 300)
      );

      try {
        const json = JSON.parse(qvRawText);
        const product = json?.product;

        if (!product) {
          Alert.alert(
            `⚠️ Carrefour.be JSON (HTTP ${qvRes.status})`,
            qvRawText.slice(0, 280)
          );
          return;
        }

        const brand = product.brandLocalized || product.brand || null;
        const productName = String(product.productName || '').trim();
        const fullName = [brand, productName].filter(Boolean).join(' - ');

        const fullImageUrl =
          product.images?.['420']?.[0]?.absURL ||
          product.images?.['1200']?.[0]?.absURL ||
          product.images?.['160']?.[0]?.absURL ||
          product.images?.['80']?.[0]?.absURL ||
          null;

        const categoriesTags = [
          product.level1Category?.name,
          product.level0Category?.name,
        ].filter(Boolean);

        const noteParts = [
          product.price?.sales?.formatted || null,
          product.unitPrice || null,
          product.packageInformation || null,
          product.nutriscore?.value
            ? `Nutri-Score ${product.nutriscore.value}`
            : null,
        ].filter(Boolean);

        const previewItem = {
          id: '__DEBUG_CARREFOUR__',
          name: fullName,
          brand,
          barcode: isPureBarcode(testEan) ? testEan : null,
          image: fullImageUrl,
          category: 'Autres',
          categoriesTags,
          tag: '',
          note: noteParts.join(' · '),
          sourceDefaults: null,
        };

        if (onPreviewDebugItem) {
          onClose();
          onPreviewDebugItem(previewItem);
        } else {
          Alert.alert(
            `✅ Carrefour.be OK (HTTP ${qvRes.status})`,
            `${fullName}\n${noteParts.join(' · ')}\nPID : ${pid}`
          );
        }
      } catch {
        Alert.alert(
          `❌ Carrefour.be Bloqué (HTTP ${qvRes.status})`,
          qvRawText.slice(0, 280)
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Carrefour.be', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingCarrefour(false);
    }
  };

  const handleTestCarrefourFrApi = async () => {
    if (testingCarrefourFr) return;
    setTestingCarrefourFr(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const testEan = trimmedApiQuery || '3256540000698';
      const url = `https://www.carrefour.fr/autocomplete?q=${encodeURIComponent(
        testEan
      )}&maxResults=4&productCard=true`;

      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json, text/plain, */*',
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
          Referer: 'https://www.carrefour.fr/',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });

      const rawText = await res.text();
      console.log('[Carrefour.fr Test] HTTP:', res.status, rawText.slice(0, 300));

      try {
        const json = JSON.parse(rawText);
        const firstProduct = json?.data?.products?.[0];
        const attrs = firstProduct?.attributes;

        if (!attrs) {
          Alert.alert(
            `⚠️ Carrefour.fr JSON (HTTP ${res.status})`,
            rawText.slice(0, 280)
          );
          return;
        }

        const brand = attrs.brand || null;
        const rawTitle = String(attrs.title || attrs.shortTitle || '').trim();
        const fullName =
          brand && !rawTitle.toLowerCase().includes(brand.toLowerCase())
            ? `${brand} - ${rawTitle}`
            : rawTitle;

        const rawImagePattern =
          attrs.images?.paths?.[0] ||
          attrs.images?.withFormats?.[0]?.pattern ||
          null;
        const preferredFormat = attrs.images?.formats?.largest || '540x540';
        const fullImageUrl = rawImagePattern
          ? rawImagePattern.replace('p_FORMAT', `p_${preferredFormat}`)
          : null;

        const categoriesTags = Array.isArray(attrs.categories)
          ? attrs.categories.map((c) => c?.label).filter(Boolean)
          : [attrs.topCategoryName].filter(Boolean);

        const eanKey = attrs.ean || testEan;
        const offersForEan = attrs.offers?.[eanKey] || null;
        const offerObj =
          (attrs.offerServiceId && offersForEan?.[attrs.offerServiceId]) ||
          (offersForEan ? Object.values(offersForEan)[0] : null);
        const priceObj = offerObj?.attributes?.price || null;
        const formattedPrice =
          typeof priceObj?.price === 'number'
            ? `${priceObj.price.toFixed(2).replace('.', ',')} €`
            : null;

        const noteParts = [
          formattedPrice,
          priceObj?.perUnitLabel || null,
          attrs.packaging || null,
          attrs.format || null,
          attrs.nutriscore?.value
            ? `Nutri-Score ${attrs.nutriscore.value}`
            : null,
        ].filter(Boolean);

        const previewItem = {
          id: '__DEBUG_CARREFOUR_FR__',
          name: fullName,
          brand,
          barcode: attrs.ean || (isPureBarcode(testEan) ? testEan : null),
          image: fullImageUrl,
          category: 'Autres',
          categoriesTags,
          tag: '',
          note: noteParts.join(' · '),
          sourceDefaults: null,
        };

        if (onPreviewDebugItem) {
          onClose();
          onPreviewDebugItem(previewItem);
        } else {
          Alert.alert(
            `✅ Carrefour.fr OK (HTTP ${res.status})`,
            `${fullName}\n${noteParts.join(' · ')}\nImage : ${fullImageUrl || 'aucune'}`
          );
        }
      } catch {
        Alert.alert(
          `❌ Carrefour.fr Bloqué (HTTP ${res.status})`,
          rawText.slice(0, 280)
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Carrefour.fr', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingCarrefourFr(false);
    }
  };

  const handleTestNewpharmaApi = async () => {
    if (testingNewpharma) return;
    setTestingNewpharma(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const query = trimmedApiQuery || 'ibuprof eg';
      const baseHeaders = {
        'Accept-Language':
          language === 'nl'
            ? 'nl-BE,nl;q=0.9'
            : 'fr-BE,fr;q=0.9,en;q=0.8',
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      };

      const homeRes = await fetch('https://www.newpharma.be/', {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
        headers: {
          ...baseHeaders,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      const homeHtml = await homeRes.text();
      console.log('[Newpharma Test] Home HTTP:', homeRes.status);

      const csrfMatch =
        homeHtml.match(
          /name=["'](?:csrf[-_]?token|new-pharma-csrf-token)["'][^>]*content=["']([^"']+)["']/i
        ) ||
        homeHtml.match(
          /content=["']([^"']+)["'][^>]*name=["'](?:csrf[-_]?token|new-pharma-csrf-token)["']/i
        ) ||
        homeHtml.match(
          /["']?New-Pharma-Csrf-Token["']?\s*[:=]\s*["']([^"']+)["']/i
        ) ||
        homeHtml.match(/csrfToken["']?\s*[:=]\s*["']([^"']+)["']/i);

      const csrfToken =
        homeRes.headers?.get?.('new-pharma-csrf-token') ||
        (csrfMatch ? csrfMatch[1] : null);

      console.log(
        '[Newpharma Test] CSRF:',
        csrfToken ? `${csrfToken.slice(0, 12)}...` : 'NON TROUVÉ'
      );

      const url = `https://www.newpharma.be/ajax/autocomplete.html?q=${encodeURIComponent(
        query
      )}&withCategories=true&withBrands=true`;

      const ajaxHeaders = {
        ...baseHeaders,
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://www.newpharma.be/',
        Origin: 'https://www.newpharma.be',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (csrfToken) {
        ajaxHeaders['New-Pharma-Csrf-Token'] = csrfToken;
      }

      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
        headers: ajaxHeaders,
      });

      const rawText = await res.text();
      console.log('[Newpharma Test] HTTP:', res.status, rawText.slice(0, 300));

      const trimmed = rawText.trim();
      if (!res.ok) {
        const isChallenge =
          rawText.includes('Just a moment') ||
          rawText.includes('challenge-platform');
        let detail = isChallenge
          ? 'Challenge Cloudflare détecté (HTML).'
          : trimmed.slice(0, 240) || '(réponse vide)';

        if (!csrfToken) {
          const csrfIdx = homeHtml.toLowerCase().indexOf('csrf');
          const snippet =
            csrfIdx >= 0
              ? homeHtml.slice(Math.max(0, csrfIdx - 40), csrfIdx + 120)
              : 'Mot "csrf" absent du HTML accueil.';
          detail = `CSRF non trouvé dans le HTML.\nExtrait: ${snippet}\n\nRéponse: ${detail}`;
        }

        Alert.alert(
          `❌ Newpharma HTTP ${res.status} (home: ${homeRes.status})`,
          detail
        );
        return;
      }

      if (!trimmed.startsWith('{')) {
        Alert.alert(
          `❌ Newpharma non-JSON (HTTP ${res.status})`,
          trimmed.slice(0, 280)
        );
        return;
      }

      const json = JSON.parse(trimmed);
      const items = json?.autocompleteProductsImpressions?.ecommerce?.items || [];
      const firstItem = items[0];

      if (!firstItem) {
        Alert.alert(
          `⚠️ Newpharma JSON (HTTP ${res.status})`,
          trimmed.slice(0, 300)
        );
        return;
      }

      const hrefMatch = String(json?.products || '').match(/data-href="([^"]+)"/);
      const imgMatch = String(json?.products || '').match(/<img[^>]+src="([^"]+)"/);
      const categoriesTags = String(firstItem.item_category || '')
        .split('>')
        .map((s) => s.trim())
        .filter(Boolean);

      const previewItem = {
        id: '__DEBUG_NEWPHARMA__',
        name: [firstItem.item_brand, firstItem.item_name]
          .filter(Boolean)
          .join(' - '),
        brand: firstItem.item_brand || null,
        barcode: null,
        image: imgMatch ? imgMatch[1].replace(/\\\//g, '/') : null,
        category: 'Autres',
        categoriesTags,
        tag: '',
        note:
          typeof firstItem.price === 'number'
            ? `${firstItem.price.toFixed(2).replace('.', ',')} € · ID ${firstItem.item_id}`
            : `ID ${firstItem.item_id}`,
        sourceDefaults: hrefMatch
          ? { productUrl: hrefMatch[1].replace(/\\\//g, '/') }
          : null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          `✅ Newpharma OK (HTTP ${res.status})`,
          `${previewItem.name}\n${items.length} résultat(s) · ${previewItem.note}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Newpharma', err?.message || String(err));
    } finally {
      clearTimeout(timer);
      setTestingNewpharma(false);
    }
  };

  const handleTestActionBeApi = async () => {
    if (testingActionBe) return;
    setTestingActionBe(true);

    try {
      const query = trimmedApiQuery || 'spray';
      const results = isPureBarcode(query)
        ? [await lookupActionBeByBarcode(query, language)].filter(Boolean)
        : await searchActionBe(query, language, { limit: 8 });

      const first = results[0];
      if (!first) {
        Alert.alert(
          '⚠️ Action.be',
          `Aucun produit trouvé pour « ${query} ».`
        );
        return;
      }

      const noteParts = [
        first.priceFormatted,
        first.unitPrice,
        first.packaging,
        first.externalId ? `Code #${first.externalId}` : null,
      ].filter(Boolean);

      const previewItem = {
        id: '__DEBUG_ACTION_BE__',
        name: first.name,
        brand: first.brand || null,
        barcode: first.barcode || null,
        image: first.image || null,
        category: 'Autres',
        categoriesTags: first.categoriesTags || [],
        tag: '',
        note: noteParts.join(' · '),
        sourceDefaults: null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          '✅ Action.be OK',
          `${first.name}\n${results.length} résultat(s) · ${noteParts.join(' · ')}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Action.be', err?.message || String(err));
    } finally {
      setTestingActionBe(false);
    }
  };

  const handleTestHuboApi = async () => {
    if (testingHubo) return;
    setTestingHubo(true);

    try {
      const query = trimmedApiQuery || '5410439076470';
      const { status, nbHits, items, rawText } = await fetchHuboRawDebug(
        query,
        language
      );

      const first = items[0];
      if (!first) {
        Alert.alert(
          `⚠️ Hubo.be (HTTP ${status})`,
          `Aucun produit trouvé pour « ${query} ».\n${String(rawText || '').slice(0, 220)}`
        );
        return;
      }

      const noteParts = [
        first.priceFormatted,
        first.externalId ? `SKU #${first.externalId}` : null,
        first.barcode ? `EAN ${first.barcode}` : null,
        nbHits ? `${nbHits} résultat(s)` : null,
      ].filter(Boolean);

      const previewItem = {
        id: '__DEBUG_HUBO__',
        name: first.name,
        brand: first.brand || null,
        barcode: first.barcode || (isPureBarcode(query) ? query : null),
        image: first.image || null,
        category: 'Autres',
        categoriesTags: first.categoriesTags || [],
        tag: '',
        note: noteParts.join(' · '),
        sourceDefaults: null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          `✅ Hubo.be OK (HTTP ${status})`,
          `${first.name}\n${noteParts.join(' · ')}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Hubo.be', err?.message || String(err));
    } finally {
      setTestingHubo(false);
    }
  };

  const handleTestVandenBorreApi = async () => {
    if (testingVandenBorre) return;
    setTestingVandenBorre(true);

    try {
      const query = trimmedApiQuery || '3221616093096';
      const { status, nbHits, items, rawText } = await fetchVandenBorreRawDebug(
        query,
        language
      );

      const first = items[0];
      if (!first) {
        Alert.alert(
          `⚠️ Vanden Borre (HTTP ${status})`,
          `Aucun produit trouvé pour « ${query} ».\n${String(rawText || '').slice(0, 220)}`
        );
        return;
      }

      const noteParts = [
        first.priceFormatted,
        first.externalId ? `ID #${first.externalId}` : null,
        first.barcode ? `EAN ${first.barcode}` : null,
        nbHits ? `${nbHits} résultat(s)` : null,
      ].filter(Boolean);

      const previewItem = {
        id: '__DEBUG_VANDENBORRE__',
        name: first.name,
        brand: first.brand || null,
        barcode: first.barcode || (isPureBarcode(query) ? query : null),
        image: first.image || null,
        category: 'Autres',
        categoriesTags: first.categoriesTags || [],
        tag: '',
        note: noteParts.join(' · '),
        sourceDefaults: null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          `✅ Vanden Borre OK (HTTP ${status})`,
          `${first.name}\n${noteParts.join(' · ')}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Vanden Borre', err?.message || String(err));
    } finally {
      setTestingVandenBorre(false);
    }
  };

  const handleTestCoolblueApi = async () => {
    if (testingCoolblue) return;
    setTestingCoolblue(true);

    try {
      const query = trimmedApiQuery || '8806097827481';
      const { status, usedHash, items, rawText } = await fetchCoolblueRawDebug(
        query,
        language
      );

      const first = items[0];
      if (!first) {
        Alert.alert(
          `⚠️ Coolblue.be (HTTP ${status})`,
          `Aucun produit trouvé pour « ${query} ».\nHash: ${String(usedHash || '').slice(0, 12)}...\n${String(rawText || '').slice(0, 220)}`
        );
        return;
      }

      const noteParts = [
        first.priceFormatted,
        first.externalId ? `ID #${first.externalId}` : null,
        first.rating ? `Note ${first.rating}/10 (${first.reviewsCount})` : null,
        `${items.length} résultat(s)`,
      ].filter(Boolean);

      const previewItem = {
        id: '__DEBUG_COOLBLUE__',
        name: first.name,
        brand: first.brand || null,
        barcode: isPureBarcode(query) ? query : null,
        image: first.image || null,
        category: 'Autres',
        categoriesTags: first.categoriesTags || [],
        tag: '',
        note: noteParts.join(' · '),
        sourceDefaults: null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          `✅ Coolblue.be OK (HTTP ${status})`,
          `${first.name}\n${noteParts.join(' · ')}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Coolblue.be', err?.message || String(err));
    } finally {
      setTestingCoolblue(false);
    }
  };

  const handleTestGeorgesApi = async () => {
    if (testingGeorges) return;
    setTestingGeorges(true);

    try {
      const query = trimmedApiQuery || 'vis bois';
      const { status, items, rawText } = await fetchGeorgesRawDebug(
        query,
        language
      );

      const first = items[0];
      if (!first) {
        Alert.alert(
          `⚠️ Georges.be (HTTP ${status})`,
          `Aucun produit trouvé pour « ${query} ».\n${String(rawText || '').slice(0, 220)}`
        );
        return;
      }

      const noteParts = [
        first.externalId ? `SKU #${first.externalId}` : null,
        first.requiresLoginForPrice ? 'Prix B2B masqué' : null,
        `${items.length} résultat(s)`,
      ].filter(Boolean);

      const previewItem = {
        id: '__DEBUG_GEORGES__',
        name: first.name,
        brand: first.brand || null,
        barcode: null,
        image: first.image || null,
        category: 'Autres',
        categoriesTags: first.categoriesTags || [],
        tag: '',
        note: noteParts.join(' · '),
        sourceDefaults: null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          `✅ Georges.be OK (HTTP ${status})`,
          `${first.name}\n${noteParts.join(' · ')}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Georges.be', err?.message || String(err));
    } finally {
      setTestingGeorges(false);
    }
  };

  const handleTestMrBricolageApi = async () => {
    if (testingMrBricolage) return;
    setTestingMrBricolage(true);

    try {
      const query = trimmedApiQuery || '5410439551830';
      const { status, totalCount, brands, items, rawText } =
        await fetchMrBricolageRawDebug(query);

      const first = items[0];
      if (!first) {
        Alert.alert(
          `⚠️ Mr.Bricolage (HTTP ${status})`,
          `Aucun produit trouvé pour « ${query} ».\n${String(rawText || '').slice(0, 220)}`
        );
        return;
      }

      const resolvedBrand =
        first.brand || (brands?.length === 1 ? brands[0].name : null);
      const noteParts = [
        first.priceFormatted,
        first.externalId ? `ID #${first.externalId}` : null,
        first.barcode ? `EAN ${first.barcode}` : null,
        totalCount ? `${totalCount} résultat(s)` : null,
      ].filter(Boolean);

      const previewItem = {
        id: '__DEBUG_MR_BRICOLAGE__',
        name: first.name || query,
        brand: resolvedBrand,
        barcode: first.barcode || (isPureBarcode(query) ? query : null),
        image: first.image || null,
        category: 'Autres',
        categoriesTags: first.categoriesTags || [],
        tag: '',
        note: noteParts.join(' · '),
        sourceDefaults: null,
      };

      if (onPreviewDebugItem) {
        onClose();
        onPreviewDebugItem(previewItem);
      } else {
        Alert.alert(
          `✅ Mr.Bricolage OK (HTTP ${status})`,
          `${previewItem.name}\n${noteParts.join(' · ')}`
        );
      }
    } catch (err) {
      Alert.alert('❌ Erreur réseau Mr.Bricolage', err?.message || String(err));
    } finally {
      setTestingMrBricolage(false);
    }
  };

  const activeQuery = (customBarcode.trim() || selectedCode || '').trim();
  const selectedOption = barcodeOptions.find((o) => o.code === selectedCode);
  const isTextQuery = Boolean(activeQuery) && !isPureBarcode(activeQuery);

  const rawJsonString = useMemo(
    () => (report ? JSON.stringify(report, null, 2) : ''),
    [report]
  );

  const toggleSourceJson = (sourceId) => {
    setOpenSourceJsonIds((prev) => ({
      ...prev,
      [sourceId]: !prev[sourceId],
    }));
  };

  const handleScanInto = (target) => {
    if (!onOpenScannerForBarcode) return;
    onOpenScannerForBarcode((scannedCode) => {
      if (!scannedCode) return;
      const cleanCode = String(scannedCode).trim();
      if (!cleanCode) return;
      if (target === 'api') {
        setApiTestQuery(cleanCode);
      } else {
        setCustomBarcode(cleanCode);
      }
    });
  };

  const handleShareJson = async () => {
    if (!report) return;
    await shareJsonPayload(report, report.barcode || activeQuery);
  };

  const handleRunLookup = async () => {
    if (!activeQuery || loading) return;
    setLoading(true);
    setShowRawJson(true);
    setOpenSourceJsonIds({});

    try {
      if (isTextQuery) {
        const [
          cagTextRes,
          cbeTextRes,
          cfrTextRes,
          delTextRes,
          actTextRes,
          hubTextRes,
          mrbTextRes,
          geoTextRes,
          vdbTextRes,
          cblTextRes,
          offTextRes,
          bookRes,
        ] = await Promise.all([
          runSourceSafe('CAG (Recherche texte)', async () => {
            if (!searchCollectAndGoTextFn) {
              throw new Error(
                'Recherche texte non exposée dans collectAndGoService.js'
              );
            }
            const res = await searchCollectAndGoTextFn(activeQuery, language);
            if (!res || (Array.isArray(res) && res.length === 0)) {
              throw new Error('Aucun résultat texte CAG');
            }
            const payload = Array.isArray(res)
              ? { items: res, count: res.length }
              : res;
            return attachBarcodeAudit(payload);
          }),
          runSourceSafe('CBE (Recherche texte)', async () => {
            const results = await searchCarrefourBe(activeQuery, language, {
              limit: 5,
              includeRaw: true,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte CBE (ou 403/WAF)');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('CFR (Recherche texte)', async () => {
            const results = await searchCarrefourFr(activeQuery, { limit: 5 });
            if (!results?.length) {
              throw new Error('Aucun résultat texte CFR (ou 403/WAF)');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('DEL (Recherche texte)', async () => {
            const results = await searchDelhaize(activeQuery, language, {
              limit: 5,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte DEL (ou 403/WAF)');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('ACT (Action BE · texte)', async () => {
            const results = await searchActionBe(activeQuery, language, {
              limit: 5,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte Action.be');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('HUB (Hubo BE · texte)', async () => {
            const results = await searchHubo(activeQuery, language, {
              limit: 5,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte Hubo.be');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('MRB (Mr.Bricolage BE · texte FR)', async () => {
            const res = await searchMrBricolage(activeQuery, {
              idLang: 1,
              maxRows: 5,
            });
            if (!res?.items?.length) {
              throw new Error('Aucun résultat texte Mr.Bricolage');
            }
            return attachBarcodeAudit({
              items: res.items,
              count: res.totalCount || res.items.length,
            });
          }),
          runSourceSafe('GEO (Georges BE · texte)', async () => {
            const results = await searchGeorges(activeQuery, language, {
              limit: 5,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte Georges.be');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('VDB (Vanden Borre · texte)', async () => {
            const results = await searchVandenBorre(activeQuery, language, {
              limit: 5,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte Vanden Borre');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('CBL (Coolblue BE · texte)', async () => {
            const results = await searchCoolblue(activeQuery, language, {
              limit: 5,
            });
            if (!results?.length) {
              throw new Error('Aucun résultat texte Coolblue.be');
            }
            return attachBarcodeAudit({
              items: results,
              count: results.length,
            });
          }),
          runSourceSafe('FOOD / OFF (Recherche texte)', async () => {
            if (searchOpenFoodFactsTextFn) {
              const res = await searchOpenFoodFactsTextFn(
                activeQuery,
                language
              );
              if (!res || (Array.isArray(res) && res.length === 0)) {
                throw new Error('Aucun résultat texte OFF');
              }
              return Array.isArray(res)
                ? { items: res, count: res.length }
                : res;
            }
            const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
              activeQuery
            )}&search_simple=1&action=process&json=1&page_size=5`;
            const resp = await fetch(url);
            if (!resp.ok) {
              throw new Error(`OpenFoodFacts HTTP ${resp.status}`);
            }
            const json = await resp.json();
            const products = Array.isArray(json?.products) ? json.products : [];
            if (!products.length) {
              throw new Error('Aucun produit trouvé sur OpenFoodFacts');
            }
            const first = products[0];
            return {
              name: first.product_name || first.product_name_fr || activeQuery,
              brand: first.brands || null,
              packaging: first.quantity || null,
              image: first.image_front_small_url || first.image_url || null,
              count: products.length,
              rawResponse: json,
              products: products.slice(0, 3).map((p) => ({
                code: p.code,
                name: p.product_name || p.product_name_fr,
                brands: p.brands,
                quantity: p.quantity,
              })),
            };
          }),
          runSourceSafe('BOOK (Book Service)', async () => {
            throw new Error('Requête texte non ISBN-13');
          }),
        ]);

        setReport({
          barcode: activeQuery,
          mode: 'text_query',
          testedAt: new Date().toLocaleTimeString(),
          orchestrated: cagTextRes,
          sources: [
            cagTextRes,
            cbeTextRes,
            cfrTextRes,
            delTextRes,
            actTextRes,
            hubTextRes,
            mrbTextRes,
            geoTextRes,
            vdbTextRes,
            cblTextRes,
            offTextRes,
            bookRes,
          ],
        });
        return;
      }

      const [orchestrated, cagRes, cbeRes, cfrRes, delRes, hubRes, mrbRes, vdbRes, cblRes, bookRes] =
        await Promise.all([
          runSourceSafe('PIPELINE (lookupBarcode)', async () => {
            if (!lookupBarcodeFn) {
              throw new Error('lookupBarcode indisponible dans productService');
            }
            return lookupBarcodeFn(activeQuery, language);
          }),
          runSourceSafe('CAG (Collect & Go)', async () => {
            if (!lookupCollectAndGoWithDebugFn) {
              throw new Error(
                'lookupCollectAndGoBarcodeWithDebug indisponible'
              );
            }
            const r = await lookupCollectAndGoWithDebugFn(
              activeQuery,
              language
            );
            if (!r?.product) {
              throw new Error(r?.debugReason || 'Aucun résultat');
            }
            return attachBarcodeAudit({
              ...r.product,
              _debugReason: r.debugReason,
              _rawDebugResult: r,
            });
          }),
          runSourceSafe('CBE (Carrefour BE)', async () => {
            const res = await lookupCarrefourBeByBarcode(activeQuery, language, {
              includeRaw: true,
            });
            if (!res) throw new Error('Aucune fiche CBE');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('CFR (Carrefour FR)', async () => {
            const res = await lookupCarrefourFrByBarcode(activeQuery);
            if (!res) throw new Error('Aucune fiche CFR');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('DEL (Delhaize BE)', async () => {
            const res = await lookupDelhaizeByBarcode(activeQuery, language);
            if (!res) throw new Error('Aucune fiche DEL');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('HUB (Hubo BE)', async () => {
            const res = await lookupHuboByBarcode(activeQuery, language);
            if (!res) throw new Error('Aucune fiche HUB');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('MRB (Mr.Bricolage BE · FR)', async () => {
            const res = await lookupMrBricolageByBarcode(activeQuery, 'fr');
            if (!res) throw new Error('Aucune fiche MRB');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('VDB (Vanden Borre)', async () => {
            const res = await lookupVandenBorreByBarcode(activeQuery, language);
            if (!res) throw new Error('Aucune fiche VDB');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('CBL (Coolblue BE)', async () => {
            const res = await lookupCoolblueByBarcode(activeQuery, language);
            if (!res) throw new Error('Aucune fiche CBL');
            return attachBarcodeAudit(res);
          }),
          runSourceSafe('BOOK (Book Service)', async () => {
            if (!isIsbnBarcode(activeQuery)) {
              throw new Error('Code non ISBN-13 (978/979 attendu)');
            }
            const res = await lookupBookByIsbn(activeQuery);
            if (!res) {
              throw new Error('Aucun livre trouvé (Club / OL / BnF)');
            }
            return res;
          }),
        ]);

      setReport({
        barcode: activeQuery,
        mode: 'barcode',
        testedAt: new Date().toLocaleTimeString(),
        orchestrated,
        sources: [cagRes, cbeRes, cfrRes, delRes, hubRes, mrbRes, vdbRes, cblRes, bookRes],
      });
    } finally {
      setLoading(false);
    }
  };

  const renderSourceCard = (entry, uniqueKey) => {
    const key = uniqueKey || entry.id;
    const raw = entry.data;
    const firstItem = Array.isArray(raw?.items) ? raw.items[0] : null;
    const d =
      raw?.name || raw?.productName || raw?.title ? raw : firstItem || raw;
    const isBlocked =
      typeof entry.error === 'string' && /403|cloudflare/i.test(entry.error);
    const brandOrAuthor = formatAuthorsOrBrand(d);
    const audit = raw?._barcodeAudit;
    const isSourceJsonOpen = Boolean(openSourceJsonIds[key]);

    return (
      <View
        key={key}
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
            <Text style={styles.sourceTitle} numberOfLines={1}>
              {entry.id}
            </Text>
          </View>
          <View style={styles.sourceHeaderRight}>
            <Text style={styles.durationText}>{entry.durationMs} ms</Text>
            <TouchableOpacity
              style={styles.miniJsonBtn}
              onPress={() => toggleSourceJson(key)}
            >
              <Ionicons name="code-slash-outline" size={12} color="#0F172A" />
              <Text style={styles.miniJsonBtnText}>
                {isSourceJsonOpen ? 'Fermer' : 'JSON'}
              </Text>
            </TouchableOpacity>
          </View>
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
                  {d.name ||
                    d.productName ||
                    d.title ||
                    `${raw?.count ?? ''} résultat(s)`}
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
            {audit ? (
              <Text style={styles.debugNote}>
                Audit EAN : {audit.checkedItems} fiche(s) ·{' '}
                {audit.totalDuplicates} doublon(s)
              </Text>
            ) : null}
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

        {isSourceJsonOpen && (
          <View style={styles.sourceJsonBox}>
            <View style={styles.sourceJsonToolbar}>
              <Text style={styles.sourceJsonTitle}>JSON · {entry.id}</Text>
              <TouchableOpacity
                style={styles.miniShareBtn}
                onPress={() =>
                  shareJsonPayload(
                    entry,
                    `${report?.barcode || activeQuery}-${entry.id}`
                  )
                }
              >
                <Ionicons name="share-outline" size={12} color="#FFFFFF" />
                <Text style={styles.miniShareBtnText}>Partager</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.jsonText} selectable>
              {JSON.stringify(entry, null, 2)}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={Boolean(visible && !scannerActive)}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {t(language, 'debugHubTitle')}
            </Text>
            <Text style={styles.headerSubtitle}>
              {t(language, 'debugHubSub')}
              {debugProOverride !== null
                ? ` · Override: ${debugProOverride ? 'Pro' : 'Free'}`
                : ''}
            </Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
        </View>

        <View style={styles.tabBar}>
          {[
            { id: 'lookup', label: 'Lookup', icon: 'barcode-outline' },
            { id: 'apis', label: 'APIs', icon: 'flask-outline' },
            { id: 'account', label: 'Plan & Compte', icon: 'options-outline' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Ionicons
                  name={tab.icon}
                  size={15}
                  color={active ? '#FFFFFF' : '#475569'}
                />
                <Text
                  style={[
                    styles.tabBtnText,
                    active && styles.tabBtnTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {activeTab === 'lookup' && (
            <>
              <Text style={styles.label}>
                Liste déroulante des codes & requêtes
              </Text>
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
                    {selectedOption?.label ||
                      'Sélectionner un EAN / ISBN / texte'}
                  </Text>
                </View>
                <Ionicons name="chevron-down" size={20} color="#334155" />
              </TouchableOpacity>

              <Text style={styles.label}>
                Ou saisir / coller / scanner un code ou nom libre
              </Text>
              <View style={styles.inputWithScanRow}>
                <View style={styles.apiInputRow}>
                  <TextInput
                    style={styles.apiInput}
                    value={customBarcode}
                    onChangeText={setCustomBarcode}
                    placeholder={
                      selectedCode ||
                      'Ex: 5410138001216 ou DOUWE EGBERTS grains dessert 500g'
                    }
                    placeholderTextColor="#94A3B8"
                    keyboardType={
                      isTextQuery
                        ? 'default'
                        : Platform.OS === 'ios'
                        ? 'number-pad'
                        : 'numeric'
                    }
                  />
                  {customBarcode.length > 0 && (
                    <TouchableOpacity
                      style={styles.apiClearBtn}
                      onPress={() => setCustomBarcode('')}
                    >
                      <Ionicons
                        name="close-circle"
                        size={18}
                        color="#94A3B8"
                      />
                    </TouchableOpacity>
                  )}
                </View>
                {onOpenScannerForBarcode && (
                  <TouchableOpacity
                    style={styles.scanActionBtn}
                    onPress={() => handleScanInto('lookup')}
                    accessibilityLabel="Scanner un code-barres"
                  >
                    <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[
                  styles.runBtn,
                  (!activeQuery || loading) && styles.runBtnDisabled,
                ]}
                onPress={handleRunLookup}
                disabled={!activeQuery || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="search" size={18} color="#FFFFFF" />
                    <Text style={styles.runBtnText} numberOfLines={1}>
                      Interroger ({activeQuery || '—'})
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {report && (
                <View style={styles.reportSection}>
                  <View style={styles.reportMetaRow}>
                    <Text style={styles.reportTitle} numberOfLines={1}>
                      Résultat · {report.barcode}
                    </Text>
                    <Text style={styles.reportTime}>{report.testedAt}</Text>
                  </View>

                  {renderSourceCard(report.orchestrated, 'orchestrated')}

                  <Text style={styles.subSectionTitle}>Détail par service</Text>
                  {report.sources.map((src, idx) =>
                    renderSourceCard(src, `source-${idx}-${src.id}`)
                  )}

                  <View style={styles.jsonActionsRow}>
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
                        {showRawJson ? 'Masquer JSON' : 'Afficher JSON'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.shareJsonBtn}
                      onPress={handleShareJson}
                    >
                      <Ionicons
                        name="share-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                      <Text style={styles.shareJsonBtnText}>
                        Partager .json
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {showRawJson && (
                    <View style={styles.jsonBox}>
                      <Text style={styles.jsonText} selectable>
                        {rawJsonString}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </>
          )}

          {activeTab === 'apis' && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionCardTitle}>
                Tests directs API & Aperçu fiche
              </Text>
              <Text style={styles.sectionCardSub}>
                Appelle directement chaque enseigne et ouvre la fiche en aperçu
                sans écrire dans Firestore.
              </Text>

              <Text style={styles.label}>
                Code-barres (EAN) ou texte à tester
              </Text>
              <View style={styles.inputWithScanRow}>
                <View style={styles.apiInputRow}>
                  <TextInput
                    style={styles.apiInput}
                    value={apiTestQuery}
                    onChangeText={setApiTestQuery}
                    placeholder="Vide = valeurs par défaut (EAN / ibuprof eg)"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                  />
                  {apiTestQuery.length > 0 && (
                    <TouchableOpacity
                      style={styles.apiClearBtn}
                      onPress={() => setApiTestQuery('')}
                    >
                      <Ionicons
                        name="close-circle"
                        size={18}
                        color="#94A3B8"
                      />
                    </TouchableOpacity>
                  )}
                </View>
                {onOpenScannerForBarcode && (
                  <TouchableOpacity
                    style={styles.scanActionBtn}
                    onPress={() => handleScanInto('api')}
                    accessibilityLabel="Scanner un code-barres"
                  >
                    <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.delhaizeTestBtn}
                onPress={handleTestDelhaizeApi}
                disabled={testingDelhaize}
              >
                {testingDelhaize ? (
                  <ActivityIndicator size="small" color="#4338CA" />
                ) : (
                  <Ionicons name="flask-outline" size={16} color="#4338CA" />
                )}
                <Text style={styles.delhaizeTestBtnText} numberOfLines={1}>
                  {testingDelhaize
                    ? 'Test Delhaize en cours...'
                    : `Tester Delhaize (${trimmedApiQuery || '3256549996602'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.carrefourTestBtn}
                onPress={handleTestCarrefourApi}
                disabled={testingCarrefour}
              >
                {testingCarrefour ? (
                  <ActivityIndicator size="small" color="#1D4ED8" />
                ) : (
                  <Ionicons name="flask-outline" size={16} color="#1D4ED8" />
                )}
                <Text style={styles.carrefourTestBtnText} numberOfLines={1}>
                  {testingCarrefour
                    ? 'Test Carrefour.be en cours...'
                    : `Tester Carrefour.be (${trimmedApiQuery || '3256549996602'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.carrefourFrTestBtn}
                onPress={handleTestCarrefourFrApi}
                disabled={testingCarrefourFr}
              >
                {testingCarrefourFr ? (
                  <ActivityIndicator size="small" color="#0369A1" />
                ) : (
                  <Ionicons name="flask-outline" size={16} color="#0369A1" />
                )}
                <Text style={styles.carrefourFrTestBtnText} numberOfLines={1}>
                  {testingCarrefourFr
                    ? 'Test Carrefour.fr en cours...'
                    : `Tester Carrefour.fr (${trimmedApiQuery || '3256540000698'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.newpharmaTestBtn}
                onPress={handleTestNewpharmaApi}
                disabled={testingNewpharma}
              >
                {testingNewpharma ? (
                  <ActivityIndicator size="small" color="#0F766E" />
                ) : (
                  <Ionicons name="medkit-outline" size={16} color="#0F766E" />
                )}
                <Text style={styles.newpharmaTestBtnText} numberOfLines={1}>
                  {testingNewpharma
                    ? 'Test Newpharma en cours...'
                    : `Tester Newpharma (${trimmedApiQuery || 'ibuprof eg'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.carrefourTestBtn}
                onPress={handleTestActionBeApi}
                disabled={testingActionBe}
              >
                {testingActionBe ? (
                  <ActivityIndicator size="small" color="#003399" />
                ) : (
                  <Ionicons name="pricetag-outline" size={16} color="#003399" />
                )}
                <Text style={[styles.carrefourTestBtnText, { color: '#003399' }]} numberOfLines={1}>
                  {testingActionBe
                    ? 'Test Action.be en cours...'
                    : `Tester Action.be (${trimmedApiQuery || 'spray'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.carrefourTestBtn,
                  { backgroundColor: '#FEFCE8', borderColor: '#FDE047' },
                ]}
                onPress={handleTestHuboApi}
                disabled={testingHubo}
              >
                {testingHubo ? (
                  <ActivityIndicator size="small" color="#A16207" />
                ) : (
                  <Ionicons name="construct-outline" size={16} color="#A16207" />
                )}
                <Text style={[styles.carrefourTestBtnText, { color: '#854D0E' }]} numberOfLines={1}>
                  {testingHubo
                    ? 'Test Hubo.be en cours...'
                    : `Tester Hubo.be (${trimmedApiQuery || '5410439076470'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.carrefourTestBtn,
                  { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
                ]}
                onPress={handleTestVandenBorreApi}
                disabled={testingVandenBorre}
              >
                {testingVandenBorre ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <Ionicons name="hardware-chip-outline" size={16} color="#DC2626" />
                )}
                <Text style={[styles.carrefourTestBtnText, { color: '#B91C1C' }]} numberOfLines={1}>
                  {testingVandenBorre
                    ? 'Test Vanden Borre en cours...'
                    : `Tester Vanden Borre (${trimmedApiQuery || '3221616093096'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.carrefourTestBtn,
                  { backgroundColor: '#F0F9FF', borderColor: '#BAE6FD' },
                ]}
                onPress={handleTestCoolblueApi}
                disabled={testingCoolblue}
              >
                {testingCoolblue ? (
                  <ActivityIndicator size="small" color="#0090E3" />
                ) : (
                  <Ionicons name="cube-outline" size={16} color="#0090E3" />
                )}
                <Text style={[styles.carrefourTestBtnText, { color: '#0369A1' }]} numberOfLines={1}>
                  {testingCoolblue
                    ? 'Test Coolblue.be en cours...'
                    : `Tester Coolblue.be (${trimmedApiQuery || '8806097827481'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.carrefourTestBtn,
                  { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
                ]}
                onPress={handleTestGeorgesApi}
                disabled={testingGeorges}
              >
                {testingGeorges ? (
                  <ActivityIndicator size="small" color="#C2410C" />
                ) : (
                  <Ionicons name="hammer-outline" size={16} color="#C2410C" />
                )}
                <Text style={[styles.carrefourTestBtnText, { color: '#9A3412' }]} numberOfLines={1}>
                  {testingGeorges
                    ? 'Test Georges.be en cours...'
                    : `Tester Georges.be (${trimmedApiQuery || 'vis bois'})`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.carrefourTestBtn,
                  { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
                ]}
                onPress={handleTestMrBricolageApi}
                disabled={testingMrBricolage}
              >
                {testingMrBricolage ? (
                  <ActivityIndicator size="small" color="#E30613" />
                ) : (
                  <Ionicons name="construct-outline" size={16} color="#E30613" />
                )}
                <Text style={[styles.carrefourTestBtnText, { color: '#B91C1C' }]} numberOfLines={1}>
                  {testingMrBricolage
                    ? 'Test Mr.Bricolage en cours...'
                    : `Tester Mr.Bricolage (${trimmedApiQuery || '5410439551830'})`}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === 'account' && (
            <>
              {onChangeDebugProOverride && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionCardTitle}>
                    Simulation de plan (Free / Pro)
                  </Text>
                  <Text style={styles.sectionCardSub}>
                    Plan effectif actuel :{' '}
                    <Text style={{ fontWeight: '700', color: '#0F172A' }}>
                      {isPro ? 'PRO' : 'FREE'}
                    </Text>{' '}
                    ({plan})
                  </Text>

                  <View style={styles.debugPlanRow}>
                    {[
                      { label: 'Auto', value: null },
                      { label: 'Free', value: false },
                      { label: 'Pro', value: true },
                    ].map((opt) => {
                      const active = debugProOverride === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.label}
                          style={[
                            styles.debugPlanBtn,
                            active && styles.debugPlanBtnActive,
                          ]}
                          onPress={() => onChangeDebugProOverride(opt.value)}
                        >
                          <Text
                            style={[
                              styles.debugPlanBtnText,
                              active && styles.debugPlanBtnTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {onOpenLinkingGuest && !user?.isAnonymous && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionCardTitle}>
                    Actions compte (Debug)
                  </Text>
                  <TouchableOpacity
                    style={styles.accountActionBtn}
                    onPress={() => {
                      onClose();
                      onOpenLinkingGuest();
                    }}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={18}
                      color="#16A34A"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.accountActionTitle}>
                        Lier un mot de passe (Debug)
                      </Text>
                      <Text style={styles.accountActionSub}>
                        Ajouter une connexion email à {user?.email || '—'}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#94A3B8"
                    />
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.sectionCard}>
                <Text style={styles.sectionCardTitle}>Infos session</Text>
                <Text style={styles.sessionMeta}>
                  Version : WeShoppy v{appVersion || '—'}
                </Text>
                <Text style={styles.sessionMeta}>
                  Utilisateur :{' '}
                  {user?.isAnonymous ? 'Invité anonyme' : user?.email || '—'}
                </Text>
                <Text style={styles.sessionMeta}>
                  UID : {user?.uid || '—'}
                </Text>
                <Text style={styles.sessionMeta}>
                  Langue : {String(language || 'fr').toUpperCase()} · Catalogue
                  perso : {extraEntries?.length || 0} fiche(s)
                </Text>
              </View>
            </>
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
                <Text style={styles.pickerTitle}>Choisir un test</Text>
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
    paddingHorizontal: 14,
  },
  runBtnDisabled: { opacity: 0.5 },
  runBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  reportSection: { marginTop: 14, gap: 10 },
  reportMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reportTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', flex: 1 },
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
    gap: 8,
  },
  sourceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  sourceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  sourceHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durationText: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  miniJsonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
  },
  miniJsonBtnText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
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
  sourceJsonBox: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    padding: 10,
    gap: 8,
  },
  sourceJsonToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sourceJsonTitle: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  miniShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F766E',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  miniShareBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  jsonActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  jsonToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E2E8F0',
    paddingVertical: 10,
    borderRadius: 10,
  },
  jsonToggleText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  shareJsonBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0F766E',
    paddingVertical: 10,
    borderRadius: 10,
  },
  shareJsonBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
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
  tabBar: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  tabBtnActive: {
    backgroundColor: '#113127',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    flexShrink: 1,
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  sectionCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionCardSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 4,
  },
  inputWithScanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  apiInputRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  apiInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: '#0F172A',
  },
  apiClearBtn: {
    paddingLeft: 6,
    paddingVertical: 4,
  },
  scanActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#113127',
    alignItems: 'center',
    justifyContent: 'center',
  },
  delhaizeTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  delhaizeTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
    flexShrink: 1,
  },
  carrefourTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  carrefourTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
    flexShrink: 1,
  },
  carrefourFrTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  carrefourFrTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
    flexShrink: 1,
  },
  newpharmaTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  newpharmaTestBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
    flexShrink: 1,
  },
  debugPlanRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  debugPlanBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  debugPlanBtnActive: {
    backgroundColor: '#113127',
  },
  debugPlanBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  debugPlanBtnTextActive: {
    color: '#FFFFFF',
  },
  accountActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    padding: 12,
  },
  accountActionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#16A34A',
  },
  accountActionSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 1,
  },
  sessionMeta: {
    fontSize: 12,
    color: '#334155',
  },
});