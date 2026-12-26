export const STORE_CATEGORIES = [
  { id: 'all', labelKey: 'storeCatAll' },
  { id: 'supermarket', labelKey: 'storeCatSupermarket' },
  { id: 'diy_home', labelKey: 'storeCatDiyHome' },
  { id: 'tech_leisure', labelKey: 'storeCatTechLeisure' },
  { id: 'fashion_health', labelKey: 'storeCatFashionHealth' },
  { id: 'pharmacy', labelKey: 'storeCatPharmacy' },
];

// Domaines métier (types courts et explicites) pour les listes et le Catalogue Personnel
export const DOMAIN_TYPES = [
  { id: 'grocery', labelKey: 'domainGrocery', isolated: false },
  { id: 'butcher', labelKey: 'domainButcher', isolated: false },
  { id: 'picard', labelKey: 'domainPicard', isolated: true },
  { id: 'diy', labelKey: 'domainDiy', isolated: false },
  { id: 'garden', labelKey: 'domainGarden', isolated: false },
  { id: 'home', labelKey: 'domainHome', isolated: false },
  { id: 'ikea', labelKey: 'domainIkea', isolated: true },
  { id: 'action', labelKey: 'domainAction', isolated: true },
  { id: 'bofrost', labelKey: 'domainBofrost', isolated: true, selectableForLists: false },
  { id: 'drugstore', labelKey: 'domainDrugstore', isolated: false },
  { id: 'pharmacy', labelKey: 'domainPharmacy', isolated: false },
  { id: 'beauty', labelKey: 'domainBeauty', isolated: false },
  { id: 'toys', labelKey: 'domainToys', isolated: false },
  { id: 'pets', labelKey: 'domainPets', isolated: false },
  { id: 'library', labelKey: 'domainLibrary', isolated: true },
  { id: 'tech', labelKey: 'domainTech', isolated: false },
  { id: 'restaurant', labelKey: 'domainRestaurant', isolated: false },
  { id: 'ecommerce', labelKey: 'domainEcommerce', isolated: false },
  { id: 'sport', labelKey: 'domainSport', isolated: false },
  { id: 'fashion', labelKey: 'domainFashion', isolated: false },
  { id: 'fuel', labelKey: 'domainFuel', isolated: false, selectableForLists: false },
];

export const ISOLATED_DOMAIN_TYPES = new Set(
  DOMAIN_TYPES.filter((d) => d.isolated).map((d) => d.id)
);

const XTRA_PARTNER_STORE_IDS = [
  'colruyt',
  'bioplanet',
  'okay',
  'collectandgo',
  'comarche',
  'spar',
  'dreamland',
  'newpharma',
  'dats24',
];

// Réseaux de cartes de fidélité multi-enseignes (liaison bidirectionnelle automatique)
export const LOYALTY_NETWORKS = {
  xtra: {
    id: 'xtra',
    name: 'Xtra',
    canonicalCardStoreId: 'xtra',
    partnerStoreIds: XTRA_PARTNER_STORE_IDS,
    color: '#005F7F',
    secondaryColor: '#E35205',
  },
};

export const KNOWN_STORES = [
  // --- CARTES RÉSEAU MULTI-ENSEIGNES (Wallet uniquement, pas une enseigne de liste) ---
  {
    id: 'xtra',
    name: 'Xtra',
    category: 'supermarket',
    type: null,
    domain: 'monxtra.be',
    color: '#005F7F',
    secondaryColor: '#E35205',
    loyaltyProgram: 'Xtra',
    isLoyaltyNetwork: true,
    loyaltyNetworkId: 'xtra',
    partnerStoreIds: XTRA_PARTNER_STORE_IDS,
    showInLists: false,
    showInWallet: true,
    walletOnly: true,
    shortLabel: 'XT',
    keywords: ['xtra', 'colruyt group'],
  },

  // --- GRANDE DISTRIBUTION, ALIMENTATION & RESTAURATION ---
  {
    id: 'colruyt',
    name: 'Colruyt',
    category: 'supermarket',
    type: 'grocery',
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
    type: 'grocery',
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
    type: 'grocery',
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
    type: 'grocery',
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
    type: 'grocery',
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
    type: 'grocery',
    domain: 'delhaize.be',
    color: '#E30613',
    secondaryColor: '#991B1B',
    loyaltyProgram: 'SuperPlus',
    shortLabel: 'DE',
    keywords: ['delhaize', 'ad delhaize', 'proxy delhaize', 'shop & go', 'superplus'],
  },
  {
    id: 'carrefour',
    name: 'Carrefour',
    category: 'supermarket',
    type: 'grocery',
    country: 'BE',
    domain: 'carrefour.be',
    color: '#004E9E',
    secondaryColor: '#E30613',
    loyaltyProgram: 'Carrefour Bonus Card',
    shortLabel: 'CA',
    keywords: [
      'carrefour',
      'carrefour be',
      'carrefour market',
      'carrefour express',
      'carrefour hyper',
      'bonus card',
    ],
  },
  {
    id: 'carrefour_fr',
    name: 'Carrefour (FR)',
    category: 'supermarket',
    type: 'grocery',
    country: 'FR',
    domain: 'carrefour.fr',
    color: '#004E9E',
    secondaryColor: '#E30613',
    loyaltyProgram: 'Carte Carrefour',
    showInLists: false, // Sélectionné via la pastille pays BE / FR sur Carrefour
    showInWallet: true,
    shortLabel: 'CA',
    keywords: ['carrefour france', 'carrefour fr'],
  },
  {
    id: 'aldi',
    name: 'Aldi',
    category: 'supermarket',
    type: 'grocery',
    domain: 'aldi.be',
    color: '#00205B',
    secondaryColor: '#00A3E0',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'AL',
    keywords: ['aldi'],
  },
  {
    id: 'lidl',
    name: 'Lidl',
    category: 'supermarket',
    type: 'grocery',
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
    type: 'grocery',
    domain: 'intermarche.be',
    color: '#E2001A',
    secondaryColor: '#1E293B',
    loyaltyProgram: 'Carte de fidélité Intermarché',
    shortLabel: 'IM',
    keywords: ['intermarche', 'intermarché', 'mestdagh'],
  },
  {
    id: 'spar',
    name: 'Spar',
    category: 'supermarket',
    type: 'grocery',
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
    type: 'grocery',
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
    type: 'restaurant',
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
    type: 'restaurant',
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
    type: 'grocery',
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
    type: 'grocery',
    domain: 'e.leclerc',
    color: '#0066B3',
    secondaryColor: '#F97316',
    loyaltyProgram: 'Carte E.Leclerc',
    shortLabel: 'EL',
    keywords: ['leclerc', 'e.leclerc'],
  },
  {
    id: 'jumbo',
    name: 'Jumbo',
    category: 'supermarket',
    type: 'grocery',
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
    type: 'picard',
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
    type: 'bofrost',
    lockDomains: true,
    domain: 'bofrost.be',
    color: '#004A99',
    secondaryColor: '#0284C7',
    showInWallet: false, // Pas de carte de fidélité (mode bofrost* isolé & verrouillé)
    shortLabel: 'BF',
    keywords: ['bofrost'],
  },
  {
    id: 'renmans',
    name: 'Renmans',
    category: 'supermarket',
    type: 'butcher',
    domain: 'renmans.be',
    color: '#B91C1C',
    secondaryColor: '#7F1D1D',
    loyaltyProgram: 'Carte Privilège',
    shortLabel: 'RE',
    keywords: ['renmans'],
  },

  // --- BRICOLAGE, JARDIN, MAISON & DÉCO ---
  {
    id: 'hubo',
    name: 'Hubo',
    category: 'diy_home',
    type: 'diy',
    defaultSecondaryTypes: ['garden'],
    lockDomains: true,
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
    type: 'diy',
    defaultSecondaryTypes: ['garden'],
    lockDomains: true,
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
    type: 'diy',
    defaultSecondaryTypes: ['garden'],
    lockDomains: true,
    domain: 'brico.be',
    color: '#ffd600',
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
    type: 'diy',
    defaultSecondaryTypes: ['garden'],
    lockDomains: true,
    domain: 'leroymerlin.fr',
    color: '#78BE20',
    secondaryColor: '#14532D',
    loyaltyProgram: 'Maison Leroy Merlin',
    shortLabel: 'LM',
    keywords: ['leroy merlin', 'leroy', 'merlin'],
  },
  {
    id: 'mrbricolage',
    name: 'Mr.Bricolage',
    category: 'diy_home',
    type: 'diy',
    defaultSecondaryTypes: ['garden'],
    lockDomains: true,
    domain: 'mr-bricolage.be',
    color: '#E30613',
    secondaryColor: '#003D7C',
    loyaltyProgram: 'Carte de fidélité Mr.Bricolage',
    showInLists: true,
    showInWallet: true,
    shortLabel: 'MB',
    keywords: [
      'mr bricolage',
      'mr.bricolage',
      'mr. bricolage',
      'mrbricolage',
      'monsieur bricolage',
    ],
  },
  {
    id: 'ikea',
    name: 'IKEA',
    category: 'diy_home',
    type: 'ikea',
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
    type: 'home',
    domain: 'weba.be',
    color: '#009DE2',
    secondaryColor: '#0F172A',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'WE',
    keywords: ['weba'],
  },
  {
    id: 'action',
    name: 'Action',
    category: 'diy_home',
    type: 'action',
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
    type: 'home',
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
    type: 'home',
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
    type: 'home',
    domain: 'maisonsdumonde.com',
    color: '#1E293B',
    secondaryColor: '#D97706',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'MM',
    keywords: ['maisons du monde', 'maison du monde'],
  },
  {
    id: 'jysk',
    name: 'JYSK',
    category: 'diy_home',
    type: 'home',
    domain: 'jysk.be',
    color: '#003C71',
    secondaryColor: '#38BDF8',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'JY',
    keywords: ['jysk'],
  },
  {
    id: 'ava',
    name: 'AVA',
    category: 'diy_home',
    type: 'home',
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
    type: 'garden',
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
    type: 'garden',
    domain: 'ohgreen.be',
    color: '#15803D',
    secondaryColor: '#84CC16',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'OG',
    keywords: ["oh'green", 'ohgreen', 'oh green'],
  },
  {
    id: 'dats24',
    name: 'DATS 24',
    category: 'diy_home',
    type: 'fuel',
    domain: 'dats24.be',
    color: '#00AAD5',
    secondaryColor: '#90BD3C',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    showInLists: false,
    showInWallet: true,
    walletOnly: true,
    shortLabel: 'D2',
    keywords: ['dats 24', 'dats24', 'dats'],
  },

  // --- TECH, CULTURE, LIBRAIRIE, JOUETS, ANIMAUX & E-COMMERCE ---
  {
    id: 'club',
    name: 'Club',
    category: 'tech_leisure',
    type: 'library',
    lockDomains: true,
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
    type: 'tech',
    domain: 'selexion.be',
    color: '#E30613',
    secondaryColor: '#1E293B',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'SE',
    keywords: ['selexion'],
  },
  {
    id: 'vandenborre',
    name: 'Vanden Borre',
    category: 'tech_leisure',
    type: 'tech',
    domain: 'vandenborre.be',
    color: '#E30613',
    secondaryColor: '#0F172A',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'VB',
    keywords: ['vanden borre', 'vandenborre', 'borre'],
  },
  {
    id: 'mediamarkt',
    name: 'MediaMarkt',
    category: 'tech_leisure',
    type: 'tech',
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
    type: 'tech',
    domain: 'coolblue.be',
    color: '#0090E3',
    secondaryColor: '#FF6600',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'CB',
    keywords: ['coolblue'],
  },
  {
    id: 'fnac',
    name: 'Fnac',
    category: 'tech_leisure',
    type: 'tech',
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
    type: 'tech',
    domain: 'krefel.be',
    color: '#01A6F9',
    secondaryColor: '#F6A109',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'KR',
    keywords: ['krefel', 'krëfel'],
  },
  {
    id: 'lego',
    name: 'LEGO',
    category: 'tech_leisure',
    type: 'toys',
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
    type: 'toys',
    domain: 'broze.be',
    color: '#E30613',
    secondaryColor: '#FFCC00',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'BZ',
    keywords: ['broze'],
  },
  {
    id: 'dreamland',
    name: 'DreamLand',
    category: 'tech_leisure',
    type: 'toys',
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
    type: 'pets',
    lockDomains: true,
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
    type: 'pets',
    lockDomains: true,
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
    type: 'ecommerce',
    domain: 'amazon.com.be',
    color: '#FF9900',
    secondaryColor: '#232F3E',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'AZ',
    keywords: ['amazon'],
  },
  {
    id: 'bol',
    name: 'bol.com',
    category: 'tech_leisure',
    type: 'ecommerce',
    domain: 'bol.com',
    color: '#0000A4',
    secondaryColor: '#38BDF8',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'BO',
    keywords: ['bol', 'bol.com'],
  },

  // --- PHARMACIE (hors médicaments sous prescription) ---
  {
    id: 'newpharma',
    name: 'Newpharma',
    category: 'pharmacy',
    type: 'pharmacy',
    lockDomains: true,
    domain: 'newpharma.be',
    color: '#213163',
    secondaryColor: '#6DBF51',
    loyaltyProgram: 'Xtra',
    loyaltyNetworkId: 'xtra',
    shortLabel: 'NP',
    keywords: ['newpharma'],
  },
  {
    id: 'farmaline',
    name: 'Farmaline',
    category: 'pharmacy',
    type: 'pharmacy',
    lockDomains: true,
    domain: 'farmaline.be',
    color: '#ED0334',
    secondaryColor: '#1E293B',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'FA',
    keywords: ['farmaline'],
  },
  {
    id: 'multipharma',
    name: 'Multipharma',
    category: 'pharmacy',
    type: 'pharmacy',
    lockDomains: true,
    domain: 'multipharma.be',
    color: '#009A44',
    secondaryColor: '#004B87',
    loyaltyProgram: 'Carte Multipharma',
    shortLabel: 'MP',
    keywords: ['multipharma'],
  },

  // --- MODE, SPORT, DROGUERIE & BEAUTÉ ---
  {
    id: 'iciparisxl',
    name: 'ICI PARIS XL',
    category: 'fashion_health',
    type: 'beauty',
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
    type: 'sport',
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
    type: 'drugstore',
    domain: 'kruidvat.be',
    color: '#E30613',
    secondaryColor: '#FFCC00',
    loyaltyProgram: 'Jouw extravoordeelkaart',
    shortLabel: 'KV',
    keywords: ['kruidvat'],
  },
  {
    id: 'di',
    name: 'Di',
    category: 'fashion_health',
    type: 'drugstore',
    domain: 'di.be',
    color: '#111827',
    secondaryColor: '#EC4899',
    loyaltyProgram: 'Di Beauty Club',
    shortLabel: 'DI',
    keywords: ['di', 'di beauté', 'di beaute'],
  },
  {
    id: 'rituals',
    name: 'Rituals',
    category: 'fashion_health',
    type: 'beauty',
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
    type: 'fashion',
    domain: 'zeeman.com',
    color: '#005CA9',
    secondaryColor: '#FFDD00',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'ZE',
    keywords: ['zeeman'],
  },
  {
    id: 'primark',
    name: 'Primark',
    category: 'fashion_health',
    type: 'fashion',
    domain: 'primark.com',
    color: '#00A3E0',
    secondaryColor: '#0F172A',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'PR',
    keywords: ['primark'],
  },
  {
    id: 'zara',
    name: 'Zara',
    category: 'fashion_health',
    type: 'fashion',
    domain: 'zara.com',
    color: '#0F172A',
    secondaryColor: '#475569',
    showInWallet: false, // Pas de carte de fidélité connue
    shortLabel: 'ZA',
    keywords: ['zara'],
  },
  {
    id: 'hm',
    name: 'H&M',
    category: 'fashion_health',
    type: 'fashion',
    domain: 'hm.com',
    color: '#E50010',
    secondaryColor: '#111827',
    loyaltyProgram: 'H&M Member',
    shortLabel: 'HM',
    keywords: ['h&m', 'hm'],
  },
];

export const BELGIAN_STORES = KNOWN_STORES;

const STORE_ID_ALIASES = {
  carrefour_be: 'carrefour',
  'carrefour-be': 'carrefour',
  'carrefour-fr': 'carrefour_fr',
  mr_bricolage: 'mrbricolage',
  'mr-bricolage': 'mrbricolage',
  mrb: 'mrbricolage',
};

export const DEFAULT_CARREFOUR_COUNTRY = 'BE';

export const CARREFOUR_COUNTRY_OPTIONS = [
  {
    id: 'BE',
    storeId: 'carrefour',
    shortLabel: 'BE',
    labelKey: 'carrefourCountryBe',
  },
  {
    id: 'FR',
    storeId: 'carrefour_fr',
    shortLabel: 'FR',
    labelKey: 'carrefourCountryFr',
  },
];

export function isCarrefourStoreId(storeId) {
  const canonical = normalizeStoreId(storeId);
  return canonical === 'carrefour' || canonical === 'carrefour_fr';
}

export function getCarrefourCountry(storeId) {
  const canonical = normalizeStoreId(storeId);
  if (canonical === 'carrefour_fr') return 'FR';
  if (canonical === 'carrefour') return 'BE';
  return null;
}

export function getCarrefourStoreIdForCountry(country = DEFAULT_CARREFOUR_COUNTRY) {
  return String(country || '').trim().toUpperCase() === 'FR'
    ? 'carrefour_fr'
    : 'carrefour';
}

export function normalizeStoreSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function normalizeStoreId(storeId) {
  if (!storeId) return null;
  const raw = String(storeId).trim();
  const lower = raw.toLowerCase();
  if (STORE_ID_ALIASES[lower]) return STORE_ID_ALIASES[lower];
  return raw;
}

export function getStoreById(storeId) {
  const canonical = normalizeStoreId(storeId);
  if (!canonical) return null;
  return KNOWN_STORES.find((s) => s.id === canonical) || null;
}

export function getStoreDomainType(storeId) {
  const store = getStoreById(storeId);
  return store?.type || null;
}

export function getStoreDefaultSecondaryTypes(storeId) {
  const store = getStoreById(storeId);
  return Array.isArray(store?.defaultSecondaryTypes)
    ? [...store.defaultSecondaryTypes]
    : [];
}

export function isStoreDomainLocked(storeId) {
  const store = getStoreById(storeId);
  return Boolean(store?.lockDomains);
}

export function getDomainTypeConfig(typeId) {
  if (!typeId) return null;
  const clean = String(typeId).trim().toLowerCase();
  return DOMAIN_TYPES.find((d) => d.id === clean) || null;
}

export function isIsolatedDomainType(typeId) {
  if (!typeId) return false;
  return ISOLATED_DOMAIN_TYPES.has(String(typeId).trim().toLowerCase());
}

export function getListSelectableDomainTypes() {
  return DOMAIN_TYPES.filter((d) => d.selectableForLists !== false);
}

export function getListSelectableStores() {
  return KNOWN_STORES.filter(
    (s) => s.showInLists !== false && !s.walletOnly && !s.isLoyaltyNetwork
  );
}

export function getWalletSelectableStores() {
  return KNOWN_STORES.filter((s) => s.showInWallet !== false);
}

export function getLoyaltyNetworkForStore(storeId) {
  const store = getStoreById(storeId);
  if (!store?.loyaltyNetworkId) return null;
  return LOYALTY_NETWORKS[store.loyaltyNetworkId] || null;
}

export function resolveLoyaltyCardKey(storeId) {
  const canonical = normalizeStoreId(storeId);
  if (!canonical) return null;
  const network = getLoyaltyNetworkForStore(canonical);
  return network ? network.canonicalCardStoreId : canonical;
}

// Alias conservé pour rétrocompatibilité
export const getLoyaltyCardStorageKey = resolveLoyaltyCardKey;

export function getLoyaltyNetworkMemberIds(networkId) {
  if (!networkId) return [];
  const network = LOYALTY_NETWORKS[networkId];
  if (Array.isArray(network?.partnerStoreIds)) {
    return Array.from(
      new Set([network.canonicalCardStoreId, ...network.partnerStoreIds])
    );
  }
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
  const canonical = normalizeStoreId(storeId);
  if (!canonical || !personalCards || typeof personalCards !== 'object') {
    return null;
  }

  const network = getLoyaltyNetworkForStore(canonical);
  if (!network) {
    const direct = personalCards[canonical] || personalCards[storeId];
    return direct?.number
      ? { card: direct, storageKey: canonical, network: null }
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
    seenKeys.add(resolveLoyaltyCardKey(storeId) || storeId);
  });
  return seenKeys.size;
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWithWordBoundaries(normalizedText, normalizedKeyword) {
  if (!normalizedText || !normalizedKeyword) return false;
  const re = new RegExp(
    `(?:^|[\\s\\-_'/.,!?])${escapeRegExp(normalizedKeyword)}(?:$|[\\s\\-_'/.,!?])`,
    'i'
  );
  return re.test(normalizedText);
}

export function detectStoreFromListName(listName) {
  const cleanInput = normalizeStoreSearchText(listName);
  if (!cleanInput || cleanInput.length < 2) return null;

  const selectableStores = getListSelectableStores();
  const carrefourFrStore = getStoreById('carrefour_fr');
  const detectionPool = carrefourFrStore
    ? [...selectableStores, carrefourFrStore]
    : selectableStores;

  // Tri des mots-clés les plus longs d'abord pour privilégier "carrefour france" avant "carrefour"
  const candidates = [];
  for (const store of detectionPool) {
    const terms = new Set([
      normalizeStoreSearchText(store.name),
      ...(store.keywords || []).map((kw) => normalizeStoreSearchText(kw)),
    ]);
    for (const term of terms) {
      if (term.length >= 2) {
        candidates.push({ storeId: store.id, term });
      }
    }
  }
  candidates.sort((a, b) => b.term.length - a.term.length);

  for (const { storeId, term } of candidates) {
    if (matchesWithWordBoundaries(cleanInput, term)) {
      return storeId;
    }
  }

  return null;
}

export function getStoreLogoUrl(store) {
  if (!store?.domain) return null;
  return `https://www.google.com/s2/favicons?domain=${store.domain}&sz=128`;
}
