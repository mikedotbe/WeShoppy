import { t } from '../i18n/translations';

export const CATEGORIES_SCHEMA_VERSION = 7;

export const LEGACY_CATEGORY_ID_MAP = {
  'Fruits & Légumes': 'catFruitsVeg',
  Livres: 'catBook',
  bookCat: 'catBook',
  'Frais & Crémerie': 'catDairyEggs',
  Viandes: 'catMeat',
  Poissons: 'catFish',
  Charcuterie: 'catDeli',
  Boulangerie: 'catBakery',
  'Épicerie': 'catPantry',
  Boissons: 'catBeverages',
  'Hygiène & Maison': 'catHousehold',
  Autres: 'catOther',
};

export function normalizeCategoryId(rawId) {
  if (!rawId) return 'catOther';
  const clean = String(rawId).trim();
  return LEGACY_CATEGORY_ID_MAP[clean] || clean;
}

export const DEFAULT_CATEGORIES = [
  {
    id: 'catFruitsVeg',
    icon: 'food-apple-outline',
    iconSet: 'mci',
    color: '#16A34A',
    offTags: ['fruits-and-vegetables', 'fruits', 'vegetables'],
  },
  {
    id: 'catBook',
    icon: 'book-outline',
    color: '#4338CA',
    offTags: ['books', 'comics', 'magazines', 'newspapers', 'press'],
  },
  {
    id: 'catDairyEggs',
    icon: 'cheese',
    iconSet: 'mci',
    color: '#0284C7',
    offTags: ['dairies', 'cheeses', 'milks', 'yogurts', 'eggs', 'margarines', 'plant-based-spreads'],
  },
  {
    id: 'catMeat',
    icon: 'food-steak',
    iconSet: 'mci',
    color: '#DC2626',
    offTags: ['meats', 'poultry', 'beef', 'pork'],
  },
  {
    id: 'catFish',
    icon: 'fish',
    iconSet: 'mci',
    color: '#0369A1',
    offTags: ['fishes', 'seafood', 'fish-roes', 'caviar'],
  },
  {
    id: 'catDeli',
    icon: 'sausage',
    iconSet: 'mci',
    color: '#BE185D',
    offTags: ['charcuterie', 'deli-meats', 'hams', 'sausages'],
  },
  {
    id: 'catBakery',
    icon: 'baguette',
    iconSet: 'mci',
    color: '#D97706',
    offTags: ['breads', 'bakery', 'pastries'],
  },
  {
    id: 'catPantry',
    icon: 'basket-outline',
    iconSet: 'mci',
    color: '#7C3AED',
    offTags: ['groceries', 'pasta', 'rices', 'sauces', 'biscuits', 'chocolates', 'cereals'],
  },
  {
    id: 'catBeverages',
    icon: 'cup-water',
    iconSet: 'mci',
    color: '#2563EB',
    offTags: ['beverages', 'boissons', 'waters', 'sodas', 'juices', 'beers', 'wines'],
  },
  {
    id: 'catHousehold',
    icon: 'spray-bottle',
    iconSet: 'mci',
    color: '#0D9488',
    offTags: ['hygiene', 'cleaning-products', 'laundry-detergents', 'soaps', 'shampoos', 'toothpastes'],
  },
  {
    id: 'catOther',
    icon: 'tag-outline',
    iconSet: 'mci',
    color: '#64748B',
    offTags: [],
  },
];

// Rayons dédiés au domaine Tech (Vanden Borre, Coolblue, MediaMarkt, Fnac, Krëfel, Selexion, listes tech)
export const TECH_CATEGORIES = [
  {
    id: 'catTechPhone',
    icon: 'cellphone',
    iconSet: 'mci',
    color: '#2563EB',
    offTags: [],
  },
  {
    id: 'catTechComputer',
    icon: 'laptop',
    iconSet: 'mci',
    color: '#4F46E5',
    offTags: [],
  },
  {
    id: 'catTechTvAudio',
    icon: 'television',
    iconSet: 'mci',
    color: '#7C3AED',
    offTags: [],
  },
  {
    id: 'catTechGaming',
    icon: 'controller-classic-outline',
    iconSet: 'mci',
    color: '#9333EA',
    offTags: [],
  },
  {
    id: 'catTechLargeAppliances',
    icon: 'washing-machine',
    iconSet: 'mci',
    color: '#0284C7',
    offTags: [],
  },
  {
    id: 'catTechSmallAppliances',
    icon: 'vacuum-outline',
    iconSet: 'mci',
    color: '#0D9488',
    offTags: [],
  },
  {
    id: 'catTechAccessories',
    icon: 'power-plug-outline',
    iconSet: 'mci',
    color: '#D97706',
    offTags: [],
  },
  {
    id: 'catOther',
    icon: 'tag-outline',
    iconSet: 'mci',
    color: '#64748B',
    offTags: [],
  },
];

// Rayons dédiés au domaine Bricolage & Jardin (Hubo, Brico, Gamma, Leroy Merlin, Aveve, Oh'Green)
export const DIY_CATEGORIES = [
  {
    id: 'catDiyHardware',
    icon: 'screw-flat-top',
    iconSet: 'mci',
    color: '#475569',
    offTags: [],
  },
  {
    id: 'catDiyTools',
    icon: 'hammer-wrench',
    iconSet: 'mci',
    color: '#D97706',
    offTags: [],
  },
  {
    id: 'catDiyPaint',
    icon: 'format-paint',
    iconSet: 'mci',
    color: '#EC4899',
    offTags: [],
  },
  {
    id: 'catDiyElectricity',
    icon: 'flash-outline',
    color: '#CA8A04',
    offTags: [],
  },
  {
    id: 'catDiyPlumbing',
    icon: 'pipe-wrench',
    iconSet: 'mci',
    color: '#0284C7',
    offTags: [],
  },
  {
    id: 'catDiyBuilding',
    icon: 'wall',
    iconSet: 'mci',
    color: '#B45309',
    offTags: [],
  },
  {
    id: 'catDiyGarden',
    icon: 'flower-outline',
    iconSet: 'mci',
    color: '#16A34A',
    offTags: [],
  },
  {
    id: 'catOther',
    icon: 'tag-outline',
    iconSet: 'mci',
    color: '#64748B',
    offTags: [],
  },
];

export const TECH_CATEGORY_IDS = new Set(
  TECH_CATEGORIES.map((c) => c.id).filter((id) => id !== 'catOther')
);

export const DIY_CATEGORY_IDS = new Set(
  DIY_CATEGORIES.map((c) => c.id).filter((id) => id !== 'catOther')
);

/**
 * Retourne la liste des rayons adaptés au domaine principal (`primaryType`) de la liste active.
 * - `tech` -> TECH_CATEGORIES
 * - `diy` / `garden` -> DIY_CATEGORIES
 * - Tous les autres domaines (alimentaire / défaut) -> baseCategories fusionné avec DEFAULT_CATEGORIES.
 */
export function getCategoriesForDomain(primaryType = null, baseCategories = null) {
  const cleanType = String(primaryType || '')
    .trim()
    .toLowerCase();

  if (cleanType === 'tech') {
    return TECH_CATEGORIES;
  }
  if (cleanType === 'diy' || cleanType === 'garden') {
    return DIY_CATEGORIES;
  }

  const base =
    Array.isArray(baseCategories) && baseCategories.length
      ? baseCategories
      : DEFAULT_CATEGORIES || [];
  const existingIds = new Set(base.map((c) => c.id));
  const missing = (DEFAULT_CATEGORIES || []).filter(
    (def) => !existingIds.has(def.id)
  );
  if (!missing.length) return base;

  const othersIdx = base.findIndex(
    (c) => c.id === 'catOther' || c.id === 'Autres'
  );
  if (othersIdx === -1) return [...base, ...missing];
  return [...base.slice(0, othersIdx), ...missing, ...base.slice(othersIdx)];
}

export const GENERIC_IMAGES = [
  {
    words: ['oeuf de lompe', 'oeufs de lompe', 'œuf de lompe', 'œufs de lompe', 'huevas de lumpo', 'caviar', 'tarama', 'snotolfkaviaar', 'fish roe'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f363.png',
  },
  {
    words: ['lard', 'bacon', 'pancetta', 'spek'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f953.png',
  },
  {
    words: ['boudin', 'saucisse', 'cervelas', 'merguez', 'chipolata', 'saucisson', 'worst', 'sausage'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f32d.png',
  },
  {
    words: ['jambon', 'viande', 'steak', 'boeuf', 'bœuf', 'porc', 'rôti', 'côtelette', 'ham', 'vlees', 'beef', 'pork', 'meat'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f969.png',
  },
  {
    words: ['poulet', 'dinde', 'canard', 'escalope', 'kip', 'kalkoen', 'chicken', 'turkey'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f357.png',
  },
  {
    words: ['saumon', 'thon', 'cabillaud', 'poisson', 'truite', 'colin', 'sole', 'zalm', 'vis', 'salmon', 'tuna', 'fish'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f41f.png',
  },
  {
    words: ['crevette', 'scampi', 'homard', 'crabe', 'garnaal', 'shrimp', 'prawn'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f990.png',
  },
  {
    words: ['lait', 'melk', 'milk'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f95b.png',
  },
  {
    words: ['beurre', 'margarine', 'planta', 'boter', 'butter'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9c8.png',
  },
  {
    words: ['fromage', 'gruyère', 'emmental', 'mozzarella', 'camembert', 'kaas', 'cheese'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9c0.png',
  },
  {
    words: ['oeuf', 'œuf', 'ei', 'eieren', 'egg'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f95a.png',
  },
  {
    words: ['pain', 'baguette', 'pistolet', 'sandwich', 'toast', 'brood', 'bread'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f956.png',
  },
  {
    words: ['croissant', 'brioche', 'couque', 'viennoiserie', 'koffiekoek'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f950.png',
  },
  {
    words: ['pomme de terre', 'patate', 'aardappel', 'potato'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f954.png',
  },
  {
    words: ['pomme', 'appel', 'apple'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f34e.png',
  },
  {
    words: ['banane', 'banaan', 'banana'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f34c.png',
  },
  {
    words: ['tomate', 'tomaat', 'tomato'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f345.png',
  },
  {
    words: ['carotte', 'wortel', 'carrot'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f955.png',
  },
  {
    words: ['salade', 'chicon', 'endive', 'épinard', 'sla', 'witloof', 'lettuce'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f96c.png',
  },
  {
    words: ['eau', 'perrier', 'spa', 'water'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f4a7.png',
  },
  {
    words: ['café', 'koffie', 'coffee'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/2615.png',
  },
  {
    words: ['bière', 'bier', 'beer'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f37a.png',
  },
  {
    words: ['vin', 'wijn', 'wine'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f377.png',
  },
  {
    words: ['pâtes', 'pasta'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f35d.png',
  },
  {
    words: ['riz', 'rijst', 'rice'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f35a.png',
  },
  {
    words: ['chocolat', 'nutella', 'chocolade', 'chocolate'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f36b.png',
  },
  {
    words: ['papier toilette', 'pq', 'toiletpapier', 'toilet paper'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9fb.png',
  },
  {
    words: ['savon', 'gel douche', 'shampoing', 'lessive', 'woolite', 'zeep', 'shampoo', 'soap'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9fc.png',
  },
];

export function getCategoryLabel(category, lang = 'en') {
  if (!category) return '';
  const rawId = typeof category === 'string' ? category : category.id;
  const canonicalId = normalizeCategoryId(rawId);

  const translated = t(lang, canonicalId);
  if (translated && translated !== canonicalId) {
    return translated;
  }

  return (
    (typeof category === 'object' && (category.labels?.[lang] || category.labels?.en)) ||
    rawId ||
    ''
  );
}