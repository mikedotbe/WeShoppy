export const PLAN_TYPES = {
  FREE: 'free',
  PRO: 'pro',
};

export const FEATURES = {
  UNLIMITED_LISTS: 'unlimited_lists',
  SHARE_LISTS: 'share_lists',
  SHARED_LOYALTY_CARDS: 'shared_loyalty_cards',
  AI_UNIT_CONVERSION: 'ai_unit_conversion',
  CUSTOM_TAG_COLORS: 'custom_tag_colors',
  BOFROST_MODE: 'bofrost_mode',
  PERSONAL_CATALOG: 'personal_catalog',
};

export const FREE_LIMITS = {
  maxLists: 3,
  maxLoyaltyCards: 3,
  maxCustomTags: 5,
};

// Fonctionnalités accessibles uniquement avec le flag Pro
// Note : SHARE_LISTS et AI_UNIT_CONVERSION (SmartUnits) sont accessibles en Free.
const PRO_ONLY_FEATURES = new Set([
  FEATURES.UNLIMITED_LISTS,
  FEATURES.SHARED_LOYALTY_CARDS,
  FEATURES.CUSTOM_TAG_COLORS,
  FEATURES.BOFROST_MODE,
  FEATURES.PERSONAL_CATALOG,
]);

export function canUseFeature(isPro, featureKey) {
  if (isPro) return true;
  return !PRO_ONLY_FEATURES.has(featureKey);
}