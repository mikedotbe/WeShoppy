export const STORE_CATEGORIES = [
  { id: 'all', label: 'Tout' },
  { id: 'supermarket', label: 'Supermarchés' },
  { id: 'diy_home', label: 'Brico & Maison' },
  { id: 'tech_leisure', label: 'Tech, Jouets & Animaux' },
  { id: 'fashion_health', label: 'Mode, Sport & Beauté' },
];

export const KNOWN_STORES = [
  // --- GRANDE DISTRIBUTION & ALIMENTATION ---
  {
    id: 'colruyt',
    name: 'Colruyt',
    category: 'supermarket',
    domain: 'colruyt.be',
    color: '#E35205',
    shortLabel: 'CO',
    keywords: ['colruyt', 'okay', 'collect', 'bio-planet', 'bioplanet'],
  },
  {
    id: 'delhaize',
    name: 'Delhaize',
    category: 'supermarket',
    domain: 'delhaize.be',
    color: '#E30613',
    shortLabel: 'DE',
    keywords: ['delhaize', 'ad delhaize', 'proxy', 'shop & go'],
  },
  {
    id: 'carrefour',
    name: 'Carrefour',
    category: 'supermarket',
    domain: 'carrefour.be',
    color: '#004E9E',
    shortLabel: 'CA',
    keywords: ['carrefour', 'market', 'express', 'hyper'],
  },
  {
    id: 'aldi',
    name: 'Aldi',
    category: 'supermarket',
    domain: 'aldi.be',
    color: '#00205B',
    shortLabel: 'AL',
    keywords: ['aldi'],
  },
  {
    id: 'lidl',
    name: 'Lidl',
    category: 'supermarket',
    domain: 'lidl.be',
    color: '#0050AA',
    shortLabel: 'LI',
    keywords: ['lidl'],
  },
  {
    id: 'intermarche',
    name: 'Intermarché',
    category: 'supermarket',
    domain: 'intermarche.be',
    color: '#E2001A',
    shortLabel: 'IM',
    keywords: ['intermarche', 'intermarché', 'mestdagh'],
  },
  {
    id: 'spar',
    name: 'Spar',
    category: 'supermarket',
    domain: 'spar.be',
    color: '#007A33',
    shortLabel: 'SP',
    keywords: ['spar'],
  },
  {
    id: 'ah',
    name: 'Albert Heijn',
    category: 'supermarket',
    domain: 'ah.be',
    color: '#00ADE6',
    shortLabel: 'AH',
    keywords: ['albert heijn', 'ah', 'heijn'],
  },
  {
    id: 'auchan',
    name: 'Auchan',
    category: 'supermarket',
    domain: 'auchan.fr',
    color: '#E0001A',
    shortLabel: 'AU',
    keywords: ['auchan'],
  },
  {
    id: 'leclerc',
    name: 'E.Leclerc',
    category: 'supermarket',
    domain: 'e.leclerc',
    color: '#0066B3',
    shortLabel: 'EL',
    keywords: ['leclerc', 'e.leclerc'],
  },
  {
    id: 'jumbo',
    name: 'Jumbo',
    category: 'supermarket',
    domain: 'jumbo.com',
    color: '#FDC500',
    shortLabel: 'JU',
    keywords: ['jumbo'],
  },
  {
    id: 'picard',
    name: 'Picard',
    category: 'supermarket',
    domain: 'picard.fr',
    color: '#003A70',
    shortLabel: 'PI',
    keywords: ['picard'],
  },
  {
    id: 'bofrost',
    name: 'bofrost*',
    category: 'supermarket',
    domain: 'bofrost.be',
    color: '#004A99',
    shortLabel: 'BF',
    keywords: ['bofrost'],
  },
  {
    id: 'renmans',
    name: 'Renmans',
    category: 'supermarket',
    domain: 'renmans.be',
    color: '#B91C1C',
    shortLabel: 'RE',
    keywords: ['renmans', 'boucherie'],
  },

  // --- BRICOLAGE, JARDIN, MAISON & DÉCO ---
  {
    id: 'hubo',
    name: 'Hubo',
    category: 'diy_home',
    domain: 'hubo.be',
    color: '#FFCC00',
    shortLabel: 'HU',
    keywords: ['hubo'],
  },
  {
    id: 'gamma',
    name: 'Gamma',
    category: 'diy_home',
    domain: 'gamma.be',
    color: '#003B79',
    shortLabel: 'GA',
    keywords: ['gamma'],
  },
  {
    id: 'brico',
    name: 'Brico / BricoPlanit',
    category: 'diy_home',
    domain: 'brico.be',
    color: '#E30613',
    shortLabel: 'BR',
    keywords: ['brico', 'bricoplanit', 'bricocity'],
  },
  {
    id: 'leroymerlin',
    name: 'Leroy Merlin',
    category: 'diy_home',
    domain: 'leroymerlin.fr',
    color: '#78BE20',
    shortLabel: 'LM',
    keywords: ['leroy merlin', 'leroy', 'merlin'],
  },
  {
    id: 'ikea',
    name: 'IKEA',
    category: 'diy_home',
    domain: 'ikea.com',
    color: '#0058A3',
    shortLabel: 'IK',
    keywords: ['ikea'],
  },
  {
    id: 'weba',
    name: 'WEBA',
    category: 'diy_home',
    domain: 'weba.be',
    color: '#E30613',
    shortLabel: 'WE',
    keywords: ['weba'],
  },
  {
    id: 'action',
    name: 'Action',
    category: 'diy_home',
    domain: 'action.com',
    color: '#003399',
    shortLabel: 'AC',
    keywords: ['action'],
  },
  {
    id: 'trafic',
    name: 'Trafic',
    category: 'diy_home',
    domain: 'trafic.com',
    color: '#E2001A',
    shortLabel: 'TR',
    keywords: ['trafic'],
  },
  {
    id: 'hema',
    name: 'HEMA',
    category: 'diy_home',
    domain: 'hema.com',
    color: '#E30613',
    shortLabel: 'HE',
    keywords: ['hema'],
  },
  {
    id: 'maisondu',
    name: 'Maisons du Monde',
    category: 'diy_home',
    domain: 'maisonsdumonde.com',
    color: '#1E293B',
    shortLabel: 'MM',
    keywords: ['maisons du monde', 'maison du monde'],
  },
  {
    id: 'jysk',
    name: 'JYSK',
    category: 'diy_home',
    domain: 'jysk.be',
    color: '#003C71',
    shortLabel: 'JY',
    keywords: ['jysk'],
  },
  {
    id: 'ava',
    name: 'AVA',
    category: 'diy_home',
    domain: 'ava.be',
    color: '#D91C5C',
    shortLabel: 'AV',
    keywords: ['ava'],
  },
  {
    id: 'aveve',
    name: 'Aveve',
    category: 'diy_home',
    domain: 'aveve.be',
    color: '#65A30D',
    shortLabel: 'AE',
    keywords: ['aveve'],
  },
  {
    id: 'ohgreen',
    name: "Oh'Green",
    category: 'diy_home',
    domain: 'ohgreen.be',
    color: '#15803D',
    shortLabel: 'OG',
    keywords: ["oh'green", 'ohgreen', 'oh green'],
  },

  // --- TECH, ÉLECTROMÉNAGER, JOUETS, ANIMAUX & E-COMMERCE ---
  {
    id: 'selexion',
    name: 'Selexion',
    category: 'tech_leisure',
    domain: 'selexion.be',
    color: '#E30613',
    shortLabel: 'SE',
    keywords: ['selexion'],
  },
  {
    id: 'vandenborre',
    name: 'Vanden Borre',
    category: 'tech_leisure',
    domain: 'vandenborre.be',
    color: '#E30613',
    shortLabel: 'VB',
    keywords: ['vanden borre', 'vandenborre', 'borre'],
  },
  {
    id: 'mediamarkt',
    name: 'MediaMarkt',
    category: 'tech_leisure',
    domain: 'mediamarkt.be',
    color: '#DF0000',
    shortLabel: 'MK',
    keywords: ['mediamarkt', 'media markt'],
  },
  {
    id: 'coolblue',
    name: 'Coolblue',
    category: 'tech_leisure',
    domain: 'coolblue.be',
    color: '#0090E3',
    shortLabel: 'CB',
    keywords: ['coolblue'],
  },
  {
    id: 'fnac',
    name: 'Fnac',
    category: 'tech_leisure',
    domain: 'fnac.be',
    color: '#E1A900',
    shortLabel: 'FN',
    keywords: ['fnac'],
  },
  {
    id: 'krefel',
    name: 'Krëfel',
    category: 'tech_leisure',
    domain: 'krefel.be',
    color: '#003876',
    shortLabel: 'KR',
    keywords: ['krefel', 'krëfel'],
  },
  {
    id: 'lego',
    name: 'LEGO',
    category: 'tech_leisure',
    domain: 'lego.com',
    color: '#D01012',
    shortLabel: 'LG',
    keywords: ['lego'],
  },
  {
    id: 'broze',
    name: 'Broze',
    category: 'tech_leisure',
    domain: 'broze.be',
    color: '#0284C7',
    shortLabel: 'BZ',
    keywords: ['broze'],
  },
  {
    id: 'dreamland',
    name: 'DreamLand',
    category: 'tech_leisure',
    domain: 'dreamland.be',
    color: '#1D4ED8',
    shortLabel: 'DL',
    keywords: ['dreamland'],
  },
  {
    id: 'tomandco',
    name: 'Tom&Co',
    category: 'tech_leisure',
    domain: 'tomandco.com',
    color: '#E11D48',
    shortLabel: 'TC',
    keywords: ['tom&co', 'tom & co', 'tomandco', 'tom and co'],
  },
  {
    id: 'maxi_zoo',
    name: 'Maxi Zoo',
    category: 'tech_leisure',
    domain: 'maxizoo.be',
    color: '#15803D',
    shortLabel: 'MZ',
    keywords: ['maxi zoo', 'maxizoo'],
  },
  {
    id: 'amazon',
    name: 'Amazon',
    category: 'tech_leisure',
    domain: 'amazon.com.be',
    color: '#FF9900',
    shortLabel: 'AZ',
    keywords: ['amazon'],
  },
  {
    id: 'bol',
    name: 'bol.com',
    category: 'tech_leisure',
    domain: 'bol.com',
    color: '#0000A4',
    shortLabel: 'BO',
    keywords: ['bol', 'bol.com'],
  },

  // --- MODE, SPORT & BEAUTÉ ---
  {
    id: 'decathlon',
    name: 'Decathlon',
    category: 'fashion_health',
    domain: 'decathlon.be',
    color: '#0082C3',
    shortLabel: 'DC',
    keywords: ['decathlon'],
  },
  {
    id: 'kruidvat',
    name: 'Kruidvat',
    category: 'fashion_health',
    domain: 'kruidvat.be',
    color: '#E30613',
    shortLabel: 'KV',
    keywords: ['kruidvat'],
  },
  {
    id: 'di',
    name: 'Di',
    category: 'fashion_health',
    domain: 'di.be',
    color: '#111827',
    shortLabel: 'DI',
    keywords: ['di ', 'di beauté'],
  },
  {
    id: 'rituals',
    name: 'Rituals',
    category: 'fashion_health',
    domain: 'rituals.com',
    color: '#1C1917',
    shortLabel: 'RI',
    keywords: ['rituals'],
  },
  {
    id: 'zeeman',
    name: 'Zeeman',
    category: 'fashion_health',
    domain: 'zeeman.com',
    color: '#005CA9',
    shortLabel: 'ZE',
    keywords: ['zeeman'],
  },
  {
    id: 'primark',
    name: 'Primark',
    category: 'fashion_health',
    domain: 'primark.com',
    color: '#00A3E0',
    shortLabel: 'PR',
    keywords: ['primark'],
  },
  {
    id: 'zara',
    name: 'Zara',
    category: 'fashion_health',
    domain: 'zara.com',
    color: '#0F172A',
    shortLabel: 'ZA',
    keywords: ['zara'],
  },
  {
    id: 'hm',
    name: 'H&M',
    category: 'fashion_health',
    domain: 'hm.com',
    color: '#E50010',
    shortLabel: 'HM',
    keywords: ['h&m', 'hm'],
  },
];

export const BELGIAN_STORES = KNOWN_STORES;

function normalizeText(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getStoreById(storeId) {
  if (!storeId) return null;
  return KNOWN_STORES.find((s) => s.id === storeId) || null;
}

export function detectStoreFromListName(listName) {
  const cleanInput = normalizeText(listName);
  if (!cleanInput || cleanInput.length < 2) return null;

  // 1. Correspondance directe sur le nom complet ou un mot-clé de l'enseigne
  for (const store of KNOWN_STORES) {
    const storeNameNorm = normalizeText(store.name);
    if (cleanInput.includes(storeNameNorm)) return store.id;
    if (store.keywords.some((kw) => cleanInput.includes(normalizeText(kw)))) {
      return store.id;
    }
  }

  // 2. Correspondance partielle sur chaque mot significatif saisi (ex: "heijn" -> "Albert Heijn")
  const words = cleanInput.split(/[\s\-_'/]+/).filter((w) => w.length >= 3);
  for (const word of words) {
    const match = KNOWN_STORES.find((store) => {
      const storeNameNorm = normalizeText(store.name);
      return (
        storeNameNorm.includes(word) ||
        store.keywords.some((kw) => normalizeText(kw).includes(word))
      );
    });
    if (match) return match.id;
  }

  return null;
}

export function getStoreLogoUrl(store) {
  if (!store?.domain) return null;
  return `https://www.google.com/s2/favicons?domain=${store.domain}&sz=128`;
}