export const STORE_CATEGORIES = [
  { id: 'all', label: 'Tout' },
  { id: 'supermarket', label: 'Supermarchés & Resto' },
  { id: 'diy_home', label: 'Brico & Maison' },
  { id: 'tech_leisure', label: 'Tech, Culture, Jouets & Animaux' },
  { id: 'fashion_health', label: 'Mode, Sport & Beauté' },
];

// Réseaux de cartes de fidélité multi-enseignes (liaison bidirectionnelle automatique)
export const LOYALTY_NETWORKS = {
  xtra: {
    id: 'xtra',
    name: 'Xtra',
    canonicalCardStoreId: 'xtra',
    color: '#005F7F',
    secondaryColor: '#E35205',
  },
};

export const KNOWN_STORES = [
  // --- CARTES RÉSEAU MULTI-ENSEIGNES (Wallet uniquement) ---
  {
    id: 'xtra',
    name: 'Xtra',
    category: 'supermarket',
    domain: 'monxtra.be',
    color: '#005F7F',
    secondaryColor: '#E35205',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    walletOnly: true,
    shortLabel: 'XT',
    keywords: ['xtra', 'colruyt group'],
  },

  // --- GRANDE DISTRIBUTION, ALIMENTATION & RESTAURATION ---
  {
    id: 'colruyt',
    name: 'Colruyt',
    category: 'supermarket',
    domain: 'colruyt.be',
    color: '#E35205',
    secondaryColor: '#003A70',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'CO',
    keywords: ['colruyt'],
  },
  {
    id: 'bioplanet',
    name: 'Bio-Planet',
    category: 'supermarket',
    domain: 'bioplanet.be',
    color: '#3F7D20',
    secondaryColor: '#1E3F10',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'BP',
    keywords: ['bio-planet', 'bioplanet'],
  },
  {
    id: 'okay',
    name: 'OKay',
    category: 'supermarket',
    domain: 'okay.be',
    color: '#0F54A3',
    secondaryColor: '#F17E00',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'OK',
    keywords: ['okay', 'okay compact'],
  },
  {
    id: 'collectandgo',
    name: 'Collect&Go',
    category: 'supermarket',
    domain: 'collectandgo.be',
    color: '#005A9C',
    secondaryColor: '#E35205',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'CG',
    keywords: ['collect&go', 'collect & go', 'collectandgo', 'collect and go'],
  },
  {
    id: 'comarche',
    name: 'CoMarché',
    category: 'supermarket',
    domain: 'comarche.be',
    color: '#1B8357',
    secondaryColor: '#FF5000',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'CM',
    keywords: ['comarche', 'comarché', 'co marche'],
  },
  {
    id: 'delhaize',
    name: 'Delhaize',
    category: 'supermarket',
    domain: 'delhaize.be',
    color: '#E30613',
    secondaryColor: '#991B1B',
    loyaltyProgram: 'SuperPlus',
    shortLabel: 'DE',
    keywords: ['delhaize', 'ad delhaize', 'proxy', 'shop & go', 'superplus'],
  },
  {
    id: 'carrefour',
    name: 'Carrefour',
    category: 'supermarket',
    domain: 'carrefour.be',
    color: '#004E9E',
    secondaryColor: '#E30613',
    loyaltyProgram: 'Carrefour Bonus Card',
    shortLabel: 'CA',
    keywords: ['carrefour', 'market', 'express', 'hyper', 'bonus card'],
  },
  {
    id: 'aldi',
    name: 'Aldi',
    category: 'supermarket',
    domain: 'aldi.be',
    color: '#00205B',
    secondaryColor: '#00A3E0',
    shortLabel: 'AL',
    keywords: ['aldi'],
  },
  {
    id: 'lidl',
    name: 'Lidl',
    category: 'supermarket',
    domain: 'lidl.be',
    color: '#0050AA',
    secondaryColor: '#FFF000',
    loyaltyProgram: 'Lidl Plus',
    shortLabel: 'LI',
    keywords: ['lidl'],
  },
  {
    id: 'intermarche',
    name: 'Intermarché',
    category: 'supermarket',
    domain: 'intermarche.be',
    color: '#E2001A',
    secondaryColor: '#1E293B',
    shortLabel: 'IM',
    keywords: ['intermarche', 'intermarché', 'mestdagh'],
  },
  {
    id: 'spar',
    name: 'Spar',
    category: 'supermarket',
    domain: 'spar.be',
    color: '#007A33',
    secondaryColor: '#E30613',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'SP',
    keywords: ['spar'],
  },
  {
    id: 'ah',
    name: 'Albert Heijn',
    category: 'supermarket',
    domain: 'ah.be',
    color: '#00ADE6',
    secondaryColor: '#005A8C',
    loyaltyProgram: 'Bonuskaart',
    shortLabel: 'AH',
    keywords: ['albert heijn', 'ah', 'heijn'],
  },
  {
    id: 'lunchgarden',
    name: 'Lunch Garden',
    category: 'supermarket',
    domain: 'lunchgarden.be',
    color: '#008F67',
    secondaryColor: '#F59E0B',
    loyaltyProgram: 'My Lunch Garden',
    shortLabel: 'LG',
    keywords: ['lunch garden', 'lunchgarden'],
  },
  {
    id: 'exki',
    name: 'EXKi',
    category: 'supermarket',
    domain: 'exki.com',
    color: '#30741F',
    secondaryColor: '#B5C630',
    loyaltyProgram: 'EXKi Club',
    shortLabel: 'EX',
    keywords: ['exki'],
  },
  {
    id: 'auchan',
    name: 'Auchan',
    category: 'supermarket',
    domain: 'auchan.fr',
    color: '#E0001A',
    secondaryColor: '#16A34A',
    loyaltyProgram: 'Waaoh!',
    shortLabel: 'AU',
    keywords: ['auchan'],
  },
  {
    id: 'leclerc',
    name: 'E.Leclerc',
    category: 'supermarket',
    domain: 'e.leclerc',
    color: '#0066B3',
    secondaryColor: '#F97316',
    shortLabel: 'EL',
    keywords: ['leclerc', 'e.leclerc'],
  },
  {
    id: 'jumbo',
    name: 'Jumbo',
    category: 'supermarket',
    domain: 'jumbo.com',
    color: '#FDC500',
    secondaryColor: '#1E293B',
    loyaltyProgram: 'Jumbo Extra’s',
    shortLabel: 'JU',
    keywords: ['jumbo'],
  },
  {
    id: 'picard',
    name: 'Picard',
    category: 'supermarket',
    domain: 'picard.fr',
    color: '#003A70',
    secondaryColor: '#38BDF8',
    loyaltyProgram: 'Picard & Nous',
    shortLabel: 'PI',
    keywords: ['picard'],
  },
  {
    id: 'bofrost',
    name: 'bofrost*',
    category: 'supermarket',
    domain: 'bofrost.be',
    color: '#004A99',
    secondaryColor: '#0284C7',
    shortLabel: 'BF',
    keywords: ['bofrost'],
  },
  {
    id: 'renmans',
    name: 'Renmans',
    category: 'supermarket',
    domain: 'renmans.be',
    color: '#B91C1C',
    secondaryColor: '#7F1D1D',
    loyaltyProgram: 'Carte Privilège',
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
    secondaryColor: '#111827',
    loyaltyProgram: 'Hubo Bonus',
    shortLabel: 'HU',
    keywords: ['hubo'],
  },
  {
    id: 'gamma',
    name: 'Gamma',
    category: 'diy_home',
    domain: 'gamma.be',
    color: '#003B79',
    secondaryColor: '#E30613',
    loyaltyProgram: 'GAMMAplus',
    shortLabel: 'GA',
    keywords: ['gamma'],
  },
  {
    id: 'brico',
    name: 'Brico / BricoPlanit',
    category: 'diy_home',
    domain: 'brico.be',
    color: '#ffd600',
    //color: '#E30613',
    secondaryColor: '#1E293B',
    loyaltyProgram: 'Brico Discount',
    shortLabel: 'BR',
    keywords: ['brico', 'bricoplanit', 'bricocity'],
    stickerScale: 1.3,
  },
  {
    id: 'leroymerlin',
    name: 'Leroy Merlin',
    category: 'diy_home',
    domain: 'leroymerlin.fr',
    color: '#78BE20',
    secondaryColor: '#14532D',
    loyaltyProgram: 'Maison Leroy Merlin',
    shortLabel: 'LM',
    keywords: ['leroy merlin', 'leroy', 'merlin'],
  },
  {
    id: 'ikea',
    name: 'IKEA',
    category: 'diy_home',
    domain: 'ikea.com',
    color: '#0058A3',
    secondaryColor: '#FFDB00',
    loyaltyProgram: 'IKEA Family',
    shortLabel: 'IK',
    keywords: ['ikea'],
  },
  {
    id: 'weba',
    name: 'WEBA',
    category: 'diy_home',
    domain: 'weba.be',
    color: '#009DE2',
    secondaryColor: '#0F172A',
    shortLabel: 'WE',
    keywords: ['weba'],
  },
  {
    id: 'action',
    name: 'Action',
    category: 'diy_home',
    domain: 'action.com',
    color: '#003399',
    secondaryColor: '#00A3E0',
    loyaltyProgram: 'My Action',
    shortLabel: 'AC',
    keywords: ['action'],
  },
  {
    id: 'trafic',
    name: 'Trafic',
    category: 'diy_home',
    domain: 'trafic.com',
    color: '#E2001A',
    secondaryColor: '#FACC15',
    loyaltyProgram: 'Trafic Family',
    shortLabel: 'TR',
    keywords: ['trafic'],
  },
  {
    id: 'hema',
    name: 'HEMA',
    category: 'diy_home',
    domain: 'hema.com',
    color: '#E30613',
    secondaryColor: '#111827',
    loyaltyProgram: 'more HEMA',
    shortLabel: 'HE',
    keywords: ['hema'],
  },
  {
    id: 'maisondu',
    name: 'Maisons du Monde',
    category: 'diy_home',
    domain: 'maisonsdumonde.com',
    color: '#1E293B',
    secondaryColor: '#D97706',
    shortLabel: 'MM',
    keywords: ['maisons du monde', 'maison du monde'],
  },
  {
    id: 'jysk',
    name: 'JYSK',
    category: 'diy_home',
    domain: 'jysk.be',
    color: '#003C71',
    secondaryColor: '#38BDF8',
    shortLabel: 'JY',
    keywords: ['jysk'],
  },
  {
    id: 'ava',
    name: 'AVA',
    category: 'diy_home',
    domain: 'ava.be',
    color: '#57BA5A',
    secondaryColor: '#166534',
    loyaltyProgram: 'AVA Family',
    shortLabel: 'AV',
    keywords: ['ava'],
  },
  {
    id: 'aveve',
    name: 'Aveve',
    category: 'diy_home',
    domain: 'aveve.be',
    color: '#0994DC',
    secondaryColor: '#FBC81E',
    loyaltyProgram: 'My Aveve',
    shortLabel: 'AE',
    keywords: ['aveve'],
  },
  {
    id: 'ohgreen',
    name: "Oh'Green",
    category: 'diy_home',
    domain: 'ohgreen.be',
    color: '#15803D',
    secondaryColor: '#84CC16',
    shortLabel: 'OG',
    keywords: ["oh'green", 'ohgreen', 'oh green'],
  },
  {
    id: 'dats24',
    name: 'DATS 24',
    category: 'diy_home',
    domain: 'dats24.be',
    color: '#00AAD5',
    secondaryColor: '#90BD3C',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    walletOnly: true,
    shortLabel: 'D2',
    keywords: ['dats 24', 'dats24', 'dats'],
  },

  // --- TECH, CULTURE, LIBRAIRIE, JOUETS, ANIMAUX & E-COMMERCE ---
  {
    id: 'club',
    name: 'Club',
    category: 'tech_leisure',
    domain: 'club.be',
    color: '#FFD100',
    secondaryColor: '#111827',
    loyaltyProgram: 'MyClub',
    shortLabel: 'CL',
    keywords: ['club', 'librairie club', 'myclub'],
  },
  {
    id: 'selexion',
    name: 'Selexion',
    category: 'tech_leisure',
    domain: 'selexion.be',
    color: '#E30613',
    secondaryColor: '#1E293B',
    shortLabel: 'SE',
    keywords: ['selexion'],
  },
  {
    id: 'vandenborre',
    name: 'Vanden Borre',
    category: 'tech_leisure',
    domain: 'vandenborre.be',
    color: '#E30613',
    secondaryColor: '#0F172A',
    shortLabel: 'VB',
    keywords: ['vanden borre', 'vandenborre', 'borre'],
  },
  {
    id: 'mediamarkt',
    name: 'MediaMarkt',
    category: 'tech_leisure',
    domain: 'mediamarkt.be',
    color: '#DF0000',
    secondaryColor: '#111827',
    loyaltyProgram: 'myMediaMarkt',
    shortLabel: 'MK',
    keywords: ['mediamarkt', 'media markt'],
  },
  {
    id: 'coolblue',
    name: 'Coolblue',
    category: 'tech_leisure',
    domain: 'coolblue.be',
    color: '#0090E3',
    secondaryColor: '#FF6600',
    shortLabel: 'CB',
    keywords: ['coolblue'],
  },
  {
    id: 'fnac',
    name: 'Fnac',
    category: 'tech_leisure',
    domain: 'fnac.be',
    color: '#E1A900',
    secondaryColor: '#1C1917',
    loyaltyProgram: 'Carte Fnac',
    shortLabel: 'FN',
    keywords: ['fnac'],
  },
  {
    id: 'krefel',
    name: 'Krëfel',
    category: 'tech_leisure',
    domain: 'krefel.be',
    color: '#01A6F9',
    secondaryColor: '#F6A109',
    shortLabel: 'KR',
    keywords: ['krefel', 'krëfel'],
  },
  {
    id: 'lego',
    name: 'LEGO',
    category: 'tech_leisure',
    domain: 'lego.com',
    color: '#D01012',
    secondaryColor: '#FFCF00',
    loyaltyProgram: 'LEGO Insiders',
    shortLabel: 'LE',
    keywords: ['lego'],
  },
  {
    id: 'broze',
    name: 'Broze',
    category: 'tech_leisure',
    domain: 'broze.be',
    color: '#E30613',
    secondaryColor: '#FFCC00',
    shortLabel: 'BZ',
    keywords: ['broze'],
  },
  {
    id: 'dreamland',
    name: 'DreamLand',
    category: 'tech_leisure',
    domain: 'dreamland.be',
    color: '#1D4ED8',
    secondaryColor: '#FACC15',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'DL',
    keywords: ['dreamland'],
  },
  {
    id: 'tomandco',
    name: 'Tom&Co',
    category: 'tech_leisure',
    domain: 'tomandco.com',
    color: '#00843D',
    secondaryColor: '#F59E0B',
    loyaltyProgram: 'Tom&Co Club',
    shortLabel: 'TC',
    keywords: ['tom&co', 'tom & co', 'tomandco', 'tom and co'],
  },
  {
    id: 'maxi_zoo',
    name: 'Maxi Zoo',
    category: 'tech_leisure',
    domain: 'maxizoo.be',
    color: '#15803D',
    secondaryColor: '#E30613',
    loyaltyProgram: 'Friends',
    shortLabel: 'MZ',
    keywords: ['maxi zoo', 'maxizoo'],
  },
  {
    id: 'amazon',
    name: 'Amazon',
    category: 'tech_leisure',
    domain: 'amazon.com.be',
    color: '#FF9900',
    secondaryColor: '#232F3E',
    shortLabel: 'AZ',
    keywords: ['amazon'],
  },
  {
    id: 'bol',
    name: 'bol.com',
    category: 'tech_leisure',
    domain: 'bol.com',
    color: '#0000A4',
    secondaryColor: '#38BDF8',
    shortLabel: 'BO',
    keywords: ['bol', 'bol.com'],
  },

  // --- MODE, SPORT & BEAUTÉ ---
  {
    id: 'iciparisxl',
    name: 'ICI PARIS XL',
    category: 'fashion_health',
    domain: 'iciparisxl.be',
    color: '#D6006E',
    secondaryColor: '#111827',
    loyaltyProgram: 'Beauty Member',
    shortLabel: 'IP',
    keywords: ['ici paris', 'ici paris xl', 'iciparisxl', 'paris xl'],
  },
  {
    id: 'decathlon',
    name: 'Decathlon',
    category: 'fashion_health',
    domain: 'decathlon.be',
    color: '#3643BA',
    secondaryColor: '#004B87',
    loyaltyProgram: 'Decathlon Membership',
    shortLabel: 'DC',
    keywords: ['decathlon'],
  },
  {
    id: 'kruidvat',
    name: 'Kruidvat',
    category: 'fashion_health',
    domain: 'kruidvat.be',
    color: '#E30613',
    secondaryColor: '#FFCC00',
    loyaltyProgram: 'Jouw extravoordeelkaart',
    shortLabel: 'KV',
    keywords: ['kruidvat'],
  },
  {
    id: 'newpharma',
    name: 'Newpharma',
    category: 'fashion_health',
    domain: 'newpharma.be',
    color: '#213163',
    secondaryColor: '#6DBF51',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'NP',
    keywords: ['newpharma', 'pharmacie'],
  },
  {
    id: 'farmaline',
    name: 'Farmaline',
    category: 'fashion_health',
    domain: 'farmaline.be',
    color: '#ED0334',
    secondaryColor: '#1E293B',
    shortLabel: 'FA',
    keywords: ['farmaline', 'pharmacie'],
  },
  {
    id: 'di',
    name: 'Di',
    category: 'fashion_health',
    domain: 'di.be',
    color: '#111827',
    secondaryColor: '#EC4899',
    loyaltyProgram: 'Di Beauty Club',
    shortLabel: 'DI',
    keywords: ['di ', 'di beauté'],
  },
  {
    id: 'rituals',
    name: 'Rituals',
    category: 'fashion_health',
    domain: 'rituals.com',
    color: '#1C1917',
    secondaryColor: '#B45309',
    loyaltyProgram: 'My Rituals',
    shortLabel: 'RI',
    keywords: ['rituals'],
  },
  {
    id: 'zeeman',
    name: 'Zeeman',
    category: 'fashion_health',
    domain: 'zeeman.com',
    color: '#005CA9',
    secondaryColor: '#FFDD00',
    shortLabel: 'ZE',
    keywords: ['zeeman'],
  },
  {
    id: 'primark',
    name: 'Primark',
    category: 'fashion_health',
    domain: 'primark.com',
    color: '#00A3E0',
    secondaryColor: '#0F172A',
    shortLabel: 'PR',
    keywords: ['primark'],
  },
  {
    id: 'zara',
    name: 'Zara',
    category: 'fashion_health',
    domain: 'zara.com',
    color: '#0F172A',
    secondaryColor: '#475569',
    shortLabel: 'ZA',
    keywords: ['zara'],
  },
  {
    id: 'hm',
    name: 'H&M',
    category: 'fashion_health',
    domain: 'hm.com',
    color: '#E50010',
    secondaryColor: '#111827',
    loyaltyProgram: 'H&M Member',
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

export function getListSelectableStores() {
  return KNOWN_STORES.filter((s) => !s.walletOnly);
}

export function getLoyaltyNetworkForStore(storeId) {
  const store = getStoreById(storeId);
  if (!store?.loyaltyNetworkId) return null;
  return LOYALTY_NETWORKS[store.loyaltyNetworkId] || null;
}

export function getLoyaltyCardStorageKey(storeId) {
  if (!storeId) return null;
  const network = getLoyaltyNetworkForStore(storeId);
  return network ? network.canonicalCardStoreId : storeId;
}

export function getLoyaltyNetworkMemberIds(networkId) {
  if (!networkId) return [];
  return KNOWN_STORES.filter((s) => s.loyaltyNetworkId === networkId).map(
    (s) => s.id
  );
}

export function getLoyaltyNetworkPartners(networkId) {
  const network = networkId ? LOYALTY_NETWORKS[networkId] : null;
  if (!network) return [];
  return KNOWN_STORES.filter(
    (s) =>
      s.loyaltyNetworkId === networkId &&
      s.id !== network.canonicalCardStoreId
  );
}

export function resolvePersonalLoyaltyCard(personalCards = {}, storeId) {
  if (!storeId || !personalCards || typeof personalCards !== 'object') {
    return null;
  }

  const network = getLoyaltyNetworkForStore(storeId);
  if (!network) {
    const direct = personalCards[storeId];
    return direct?.number
      ? { card: direct, storageKey: storeId, network: null }
      : null;
  }

  const canonicalKey = network.canonicalCardStoreId;
  if (personalCards[canonicalKey]?.number) {
    return {
      card: personalCards[canonicalKey],
      storageKey: canonicalKey,
      network,
    };
  }

  // Rétrocompatibilité : si une carte a déjà été enregistrée sur un partenaire (ex. colruyt / dreamland)
  const memberIds = getLoyaltyNetworkMemberIds(network.id);
  for (const memberId of memberIds) {
    if (personalCards[memberId]?.number) {
      return {
        card: personalCards[memberId],
        storageKey: memberId,
        network,
      };
    }
  }

  return null;
}

export function countUniquePersonalLoyaltyCards(personalCards = {}) {
  if (!personalCards || typeof personalCards !== 'object') return 0;
  const seenKeys = new Set();
  Object.entries(personalCards).forEach(([storeId, card]) => {
    if (!card?.number) return;
    seenKeys.add(getLoyaltyCardStorageKey(storeId) || storeId);
  });
  return seenKeys.size;
}

export function detectStoreFromListName(listName) {
  const cleanInput = normalizeText(listName);
  if (!cleanInput || cleanInput.length < 2) return null;

  const selectableStores = getListSelectableStores();

  for (const store of selectableStores) {
    const storeNameNorm = normalizeText(store.name);
    if (cleanInput.includes(storeNameNorm)) return store.id;
    if (store.keywords.some((kw) => cleanInput.includes(normalizeText(kw)))) {
      return store.id;
    }
  }

  const words = cleanInput.split(/[\s\-_'/]+/).filter((w) => w.length >= 3);
  for (const word of words) {
    const match = selectableStores.find((store) => {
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