export const CATEGORIES_SCHEMA_VERSION = 5;

export const DEFAULT_CATEGORIES = [
  {
    id: 'Fruits & Légumes',
    labels: { fr: 'Fruits & Légumes', nl: 'Groenten & Fruit', en: 'Fruits & Vegetables' },
    icon: 'food-apple-outline',
    iconSet: 'mci',
    color: '#16A34A',
    offTags: ['fruits-and-vegetables', 'fruits', 'vegetables'],
    words: {
      fr: [
        'pomme', 'banane', 'poire', 'orange', 'citron', 'fraise', 'tomate',
        'carotte', 'salade', 'courgette', 'oignon', 'ail', 'pomme de terre',
        'patate', 'poivron', 'concombre', 'avocat', 'raisin', 'kiwi', 'mandarine',
        'brocoli', 'chou', 'champignon', 'haricot', 'persil', 'basilic', 'fruit',
        'légume', 'chicon', 'endive', 'poireau', 'céleri', 'radis', 'épinard',
      ],
      nl: [
        'appel', 'banaan', 'peer', 'sinaasappel', 'citroen', 'aardbei', 'tomaat',
        'wortel', 'sla', 'courgette', 'ui', 'knoflook', 'aardappel', 'paprika',
        'komkommer', 'avocado', 'druiven', 'kiwi', 'mandarijn', 'broccoli',
        'kool', 'champignon', 'boon', 'peterselie', 'basilicum', 'fruit',
        'groente', 'witloof', 'prei', 'selder', 'radijs', 'spinazie',
      ],
      en: [
        'apple', 'banana', 'pear', 'orange', 'lemon', 'strawberry', 'tomato',
        'carrot', 'lettuce', 'salad', 'zucchini', 'onion', 'garlic', 'potato',
        'pepper', 'cucumber', 'avocado', 'grape', 'kiwi', 'mandarin', 'broccoli',
        'cabbage', 'mushroom', 'bean', 'parsley', 'basil', 'fruit', 'vegetable',
        'chicory', 'leek', 'celery', 'radish', 'spinach',
      ],
    },
  },
  {
    id: 'Frais & Crémerie',
    labels: { fr: 'Frais & Crémerie', nl: 'Zuivel & Eieren', en: 'Dairy & Eggs' },
    icon: 'cheese',
    iconSet: 'mci',
    color: '#0284C7',
    offTags: ['dairies', 'cheeses', 'milks', 'yogurts', 'eggs', 'margarines', 'plant-based-spreads'],
    words: {
      fr: [
        'lait', 'beurre', 'margarine', 'planta', 'fromage', 'yaourt', 'yogourt',
        'crème', 'oeuf', 'œuf', 'gruyère', 'emmental', 'mozzarella', 'camembert',
        'pizza', 'houmous',
      ],
      nl: [
        'melk', 'boter', 'margarine', 'planta', 'kaas', 'yoghurt', 'room',
        'ei', 'eieren', 'gruyere', 'emmental', 'mozzarella', 'camembert',
        'pizza', 'hummus',
      ],
      en: [
        'milk', 'butter', 'margarine', 'planta', 'cheese', 'yogurt', 'cream',
        'egg', 'eggs', 'gruyere', 'emmental', 'mozzarella', 'camembert',
        'pizza', 'hummus',
      ],
    },
  },
  {
    id: 'Viandes',
    labels: { fr: 'Viandes', nl: 'Vlees', en: 'Meat' },
    icon: 'food-steak',
    iconSet: 'mci',
    color: '#DC2626',
    offTags: ['meats', 'poultry', 'beef', 'pork'],
    words: {
      fr: [
        'poulet', 'boeuf', 'bœuf', 'porc', 'steak', 'haché', 'saucisse',
        'filet', 'escalope', 'viande', 'boulette', 'carbonnade', 'côtelette',
        'rôti', 'canard', 'dinde', 'agneau', 'merguez', 'chipolata', 'brochette',
      ],
      nl: [
        'kip', 'rund', 'rundvlees', 'varkensvlees', 'steak', 'gehakt', 'worst',
        'filet', 'schnitzel', 'vlees', 'balletjes', 'stoofvlees', 'kotelet',
        'gebraad', 'eend', 'kalkoen', 'lamsvlees', 'merguez', 'chipolata', 'brochette',
      ],
      en: [
        'chicken', 'beef', 'pork', 'steak', 'minced', 'sausage', 'fillet',
        'meat', 'meatball', 'stew', 'chop', 'roast', 'duck', 'turkey', 'lamb',
      ],
    },
  },
  {
    id: 'Poissons',
    labels: { fr: 'Poissons', nl: 'Vis & Zeevruchten', en: 'Fish & Seafood' },
    icon: 'fish',
    iconSet: 'mci',
    color: '#0369A1',
    offTags: ['fishes', 'seafood', 'fish-roes', 'caviar'],
    words: {
      fr: [
        'saumon', 'thon', 'cabillaud', 'crevette', 'poisson', 'truite',
        'moules', 'scampi', 'calamar', 'colin', 'sole', 'lieu', 'surimi',
        'sardine', 'maquereau', 'hareng', 'crabe', 'homard',
        'oeuf de lompe', 'oeufs de lompe', 'œuf de lompe', 'œufs de lompe',
        'oeuf de truite', 'oeufs de truite', 'œuf de truite', 'œufs de truite',
        'oeuf de saumon', 'oeufs de saumon', 'œuf de saumon', 'œufs de saumon',
        'huevas de lumpo', 'caviar', 'tarama',
      ],
      nl: [
        'zalm', 'tonijn', 'kabeljauw', 'garnaal', 'garnalen', 'vis', 'forel',
        'mosselen', 'scampi', 'inktvis', 'koolvis', 'tong', 'surimi',
        'sardine', 'makreel', 'haring', 'krab', 'kreeft', 'snotolfkaviaar', 'kaviaar',
      ],
      en: [
        'salmon', 'tuna', 'cod', 'shrimp', 'prawn', 'fish', 'trout',
        'mussels', 'squid', 'sole', 'surimi', 'sardine', 'mackerel', 'herring',
        'crab', 'lobster', 'lumpfish roe', 'fish roe', 'caviar',
      ],
    },
  },
  {
    id: 'Charcuterie',
    labels: { fr: 'Charcuterie', nl: 'Charcuterie', en: 'Deli Meats' },
    icon: 'sausage',
    iconSet: 'mci',
    color: '#BE185D',
    offTags: ['charcuterie', 'deli-meats', 'hams', 'sausages'],
    words: {
      fr: [
        'lard', 'lardon', 'boudin', 'jambon', 'cervelas', 'pâté', 'rillettes',
        'salami', 'chorizo', 'rosette', 'bacon', 'filet américain', 'américain',
        'saucisson', 'charcuterie', 'mortadelle', 'coppa', 'pancetta',
      ],
      nl: [
        'spek', 'spekjes', 'bloedworst', 'ham', 'hesp', 'cervela', 'pate',
        'salami', 'chorizo', 'bacon', 'americain', 'preparé', 'droge worst',
        'charcuterie', 'mortadella', 'coppa', 'pancetta',
      ],
      en: [
        'bacon', 'lardons', 'black pudding', 'ham', 'pate', 'rillettes',
        'salami', 'chorizo', 'steak tartare', 'dry sausage', 'deli meat',
        'mortadella', 'coppa', 'pancetta',
      ],
    },
  },
  {
    id: 'Boulangerie',
    labels: { fr: 'Boulangerie', nl: 'Bakkerij', en: 'Bakery' },
    icon: 'baguette',
    iconSet: 'mci',
    color: '#D97706',
    offTags: ['breads', 'bakery', 'pastries'],
    words: {
      fr: [
        'pain', 'baguette', 'croissant', 'brioche', 'pistolet', 'sandwich',
        'toast', 'viennoiserie', 'couque', 'tarte', 'gâteau', 'crêpe', 'gaufre',
      ],
      nl: [
        'brood', 'stokbrood', 'croissant', 'brioche', 'pistolet', 'sandwich',
        'toast', 'koffiekoek', 'taart', 'cake', 'pannenkoek', 'wafel',
      ],
      en: [
        'bread', 'baguette', 'croissant', 'brioche', 'roll', 'sandwich',
        'toast', 'pastry', 'pie', 'cake', 'pancake', 'waffle',
      ],
    },
  },
  {
    id: 'Épicerie',
    labels: { fr: 'Épicerie', nl: 'Kruidenierswaren', en: 'Pantry' },
    icon: 'basket-outline',
    iconSet: 'mci',
    color: '#7C3AED',
    offTags: ['groceries', 'pasta', 'rices', 'sauces', 'biscuits', 'chocolates', 'cereals'],
    words: {
      fr: [
        'pâtes', 'riz', 'farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre',
        'sauce', 'ketchup', 'mayonnaise', 'moutarde', 'biscuit', 'chocolat',
        'céréales', 'confiture', 'nutella', 'chips', 'conserve', 'lentilles',
        'pois', 'speculoos', 'spéculoos', 'sirop de liège', 'cassonade', 'prince',
      ],
      nl: [
        'pasta', 'rijst', 'bloem', 'suiker', 'zout', 'peper', 'olie', 'azijn',
        'saus', 'ketchup', 'mayonaise', 'mosterd', 'koekjes', 'chocolade',
        'ontbijtgranen', 'confituur', 'nutella', 'chips', 'conserven', 'linzen',
        'erwten', 'speculoos', 'luikse siroop', 'bruine suiker', 'prince',
      ],
      en: [
        'pasta', 'rice', 'flour', 'sugar', 'salt', 'pepper', 'oil', 'vinegar',
        'sauce', 'ketchup', 'mayonnaise', 'mustard', 'biscuit', 'cookie',
        'chocolate', 'cereal', 'jam', 'nutella', 'chips', 'crisps', 'canned',
        'lentils', 'peas', 'speculoos', 'brown sugar', 'prince',
      ],
    },
  },
  {
    id: 'Boissons',
    labels: { fr: 'Boissons', nl: 'Dranken', en: 'Beverages' },
    icon: 'cup-water',
    iconSet: 'mci',
    color: '#2563EB',
    offTags: ['beverages', 'boissons', 'waters', 'sodas', 'juices', 'beers', 'wines'],
    words: {
      fr: [
        'eau', 'jus', 'coca', 'soda', 'bière', 'vin', 'café', 'thé', 'sirop',
        'limonade', 'ice tea', 'perrier', 'spa', 'sprite', 'fanta', 'lait chocolaté',
      ],
      nl: [
        'water', 'sap', 'fruitsap', 'cola', 'frisdrank', 'bier', 'wijn', 'koffie',
        'thee', 'siroop', 'limonade', 'ice tea', 'perrier', 'spa', 'sprite',
        'fanta', 'chocomelk',
      ],
      en: [
        'water', 'juice', 'coke', 'cola', 'soda', 'beer', 'wine', 'coffee',
        'tea', 'syrup', 'lemonade', 'ice tea', 'perrier', 'spa', 'sprite',
        'fanta', 'chocolate milk',
      ],
    },
  },
  {
    id: 'Hygiène & Maison',
    labels: { fr: 'Hygiène & Maison', nl: 'Hygiëne & Huishouden', en: 'Household & Care' },
    icon: 'spray-bottle',
    iconSet: 'mci',
    color: '#0D9488',
    offTags: ['hygiene', 'cleaning-products', 'laundry-detergents', 'soaps', 'shampoos', 'toothpastes'],
    words: {
      fr: [
        'savon', 'shampoing', 'shampooing', 'dentifrice', 'papier toilette', 'pq',
        'essuie-tout', 'sopalin', 'lessive', 'liquide vaisselle', 'éponge',
        'sac poubelle', 'déodorant', 'gel douche', 'javel', 'mouchoir', 'coton',
        'adoucissant', 'nettoyant', 'désinfectant', 'détartrant', 'gel wc', 'bloc wc',
        'woolite', 'harpic', 'dettol', 'finish', 'vanish', 'ariel', 'dash', 'lenor', 'soupline',
      ],
      nl: [
        'zeep', 'shampoo', 'tandpasta', 'toiletpapier', 'wc-papier',
        'keukenrol', 'wasmiddel', 'afwasmiddel', 'spons', 'vuilniszak',
        'deodorant', 'douchegel', 'bleekwater', 'zakdoek', 'watten',
        'wasverzachter', 'reiniger', 'allesreiniger', 'ontkalker', 'wc-gel', 'wc-blok',
        'woolite', 'harpic', 'dettol', 'finish', 'vanish', 'ariel', 'dash', 'lenor', 'robijn',
      ],
      en: [
        'soap', 'shampoo', 'toothpaste', 'toilet paper', 'kitchen roll',
        'paper towel', 'detergent', 'dish soap', 'sponge', 'trash bag',
        'deodorant', 'shower gel', 'bleach', 'tissue', 'cotton',
        'fabric softener', 'cleaner', 'disinfectant', 'descaler', 'toilet cleaner',
        'woolite', 'harpic', 'dettol', 'finish', 'vanish', 'ariel', 'dash', 'lenor',
      ],
    },
  },
  {
    id: 'Autres',
    labels: { fr: 'Autres', nl: 'Overige', en: 'Other' },
    icon: 'tag-outline',
    iconSet: 'mci',
    color: '#64748B',
    offTags: [],
    words: { fr: [], nl: [], en: [] },
  },
];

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
  if (typeof category === 'string') {
    const found = DEFAULT_CATEGORIES.find((c) => c.id === category);
    return found?.labels?.[lang] || found?.labels?.en || category;
  }
  return category.labels?.[lang] || category.labels?.en || category.id;
}