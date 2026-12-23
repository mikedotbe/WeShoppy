import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FEATURES } from '../constants/features';
import {
  sanitizeBarcode,
  searchCatalogEntries,
  findExactCatalogMatches,
  upsertCatalogEntryDoc,
  updateCatalogEntryDoc,
  mergeCatalogEntriesDoc,
  linkBarcodeInCatalogDoc,
  resetCatalogEntryToSourceDefaultsDoc,
  deleteCatalogEntryDoc,
  importSharedItemsToCatalogDoc,
} from '../services/catalogService';

export default function usePersonalCatalog({ user, hasFeature }) {
  const uid = user?.uid || null;
  const catalogEnabled = Boolean(
    uid && hasFeature && hasFeature(FEATURES.PERSONAL_CATALOG)
  );

  const [catalogEntries, setCatalogEntries] = useState([]);
  const [catalogReady, setCatalogReady] = useState(!catalogEnabled);

  useEffect(() => {
    if (!catalogEnabled || !uid) {
      setCatalogEntries([]);
      setCatalogReady(true);
      return;
    }

    setCatalogReady(false);
    const catalogRef = collection(db, 'users', uid, 'catalog');

    const unsub = onSnapshot(
      catalogRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
        setCatalogEntries(list);
        setCatalogReady(true);
      },
      () => {
        setCatalogEntries([]);
        setCatalogReady(true);
      }
    );

    return unsub;
  }, [uid, catalogEnabled]);

  const catalogByBarcode = useMemo(() => {
    const map = new Map();
    for (const entry of catalogEntries) {
      const clean = sanitizeBarcode(entry?.barcode || '');
      if (clean) {
        map.set(clean, entry);
      }
    }
    return map;
  }, [catalogEntries]);

  const findCatalogByBarcode = useCallback(
    (barcode) => {
      if (!catalogEnabled) return null;
      const clean = sanitizeBarcode(barcode);
      return clean ? catalogByBarcode.get(clean) || null : null;
    },
    [catalogEnabled, catalogByBarcode]
  );

  const searchCatalog = useCallback(
    (queryText, options) => {
      if (!catalogEnabled) return [];
      return searchCatalogEntries(catalogEntries, queryText, options);
    },
    [catalogEnabled, catalogEntries]
  );

  const findExactMatches = useCallback(
    (rawName) => {
      if (!catalogEnabled) return [];
      return findExactCatalogMatches(catalogEntries, rawName);
    },
    [catalogEnabled, catalogEntries]
  );

  const saveCatalogEntry = useCallback(
    async (payload) => {
      if (!catalogEnabled || !uid) return null;
      return upsertCatalogEntryDoc(uid, payload);
    },
    [catalogEnabled, uid]
  );

  // Point d'extension image (galerie compressée, caméra ou recherche encadrée)
  const updateCatalogEntryImage = useCallback(
    async (entryId, imageUriOrBase64) => {
      if (!catalogEnabled || !uid || !entryId) return null;
      return updateCatalogEntryDoc(uid, entryId, {
        image: imageUriOrBase64 || null,
      });
    },
    [catalogEnabled, uid]
  );

  const mergeCatalogEntries = useCallback(
    async (targetEntry, sourceEntry, overrides = {}) => {
      if (!catalogEnabled || !uid) return null;
      return mergeCatalogEntriesDoc(uid, targetEntry, sourceEntry, overrides);
    },
    [catalogEnabled, uid]
  );

  const linkBarcodeToCatalog = useCallback(
    async (params) => {
      if (!catalogEnabled || !uid) return null;
      return linkBarcodeInCatalogDoc(uid, params);
    },
    [catalogEnabled, uid]
  );

  const resetCatalogBarcode = useCallback(
    async (barcode, freshDefaults = null) => {
      if (!catalogEnabled || !uid) return null;
      return resetCatalogEntryToSourceDefaultsDoc(uid, barcode, freshDefaults);
    },
    [catalogEnabled, uid]
  );

  const deleteCatalogEntry = useCallback(
    async (entryId) => {
      if (!catalogEnabled || !uid) return;
      return deleteCatalogEntryDoc(uid, entryId);
    },
    [catalogEnabled, uid]
  );

  const syncSharedItemsIntoCatalog = useCallback(
    async (listItems = [], context = {}) => {
      if (!catalogEnabled || !uid || !catalogReady) return 0;
      return importSharedItemsToCatalogDoc(uid, listItems, catalogEntries, context);
    },
    [catalogEnabled, uid, catalogReady, catalogEntries]
  );

  return {
    catalogEnabled,
    catalogReady,
    catalogEntries,
    findCatalogByBarcode,
    searchCatalog,
    findExactMatches,
    saveCatalogEntry,
    updateCatalogEntryImage,
    mergeCatalogEntries,
    linkBarcodeToCatalog,
    resetCatalogBarcode,
    deleteCatalogEntry,
    syncSharedItemsIntoCatalog,
  };
}