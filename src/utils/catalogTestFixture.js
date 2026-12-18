import { serializeCatalogEntriesForFixture } from '../services/catalogService';

// Colle ici ton set d'articles (doublons + solo) exporté depuis la modale en mode Debug
export const CATALOG_TEST_FIXTURE = [];

export function buildCatalogFixtureExport(entries = []) {
  const serialized = serializeCatalogEntriesForFixture(entries);
  return JSON.stringify(serialized, null, 2);
}