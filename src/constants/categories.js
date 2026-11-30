export const CATEGORIES_SCHEMA_VERSION = 2;

export const DEFAULT_CATEGORIES = [
  {
    id: 'Fruits & Légumes',
    icon: 'leaf-outline',
    color: '#16A34A',
    words: [
      'pomme', 'banane', 'poire', 'orange', 'citron', 'fraise', 'tomate',
      'carotte', 'salade', 'courgette', 'oignon', 'ail', 'pomme de terre',
      'patate', 'poivron', 'concombre', 'avocat', 'raisin', 'kiwi', 'mandarine',
      'brocoli', 'chou', 'champignon', 'haricot', 'persil', 'basilic', 'fruit',
      'légume', 'chicon', 'endive', 'poireau', 'céleri', 'radis', 'épinard',
    ],
  },
  {
    id: 'Frais & Crémerie',
    icon: 'snow-outline',
    color: '#0284C7',
    words: [
      'lait', 'beurre', 'fromage', 'yaourt', 'yogourt', 'crème', 'oeuf', 'œuf',
      'gruyère', 'emmental', 'mozzarella', 'camembert', 'pizza', 'houmous',
    ],
  },
  {
    id: 'Viandes',
    icon: 'restaurant-outline',
    color: '#DC2626',
    words: [
      'poulet', 'boeuf', 'bœuf', 'porc', 'steak', 'haché', 'saucisse',
      'filet', 'escalope', 'viande', 'boulette', 'carbonnade', 'côtelette',
      'rôti', 'canard', 'dinde', 'agneau', 'merguez', 'chipolata', 'brochette',
    ],
  },
  {
    id: 'Poissons',
    icon: 'fish-outline',
    color: '#0369A1',
    words: [
      'saumon', 'thon', 'cabillaud', 'crevette', 'poisson', 'truite',
      'moules', 'scampi', 'calamar', 'colin', 'sole', 'lieu', 'surimi',
      'sardine', 'maquereau', 'hareng', 'crabe', 'homard',
    ],
  },
  {
    id: 'Charcuterie',
    icon: 'nutrition-outline',
    color: '#BE185D',
    words: [
      'lard', 'lardon', 'boudin', 'jambon', 'cervelas', 'pâté', 'rillettes',
      'salami', 'chorizo', 'rosette', 'bacon', 'filet américain', 'américain',
      'saucisson', 'charcuterie', 'mortadelle', 'coppa', 'pancetta',
    ],
  },
  {
    id: 'Boulangerie',
    icon: 'cafe-outline',
    color: '#D97706',
    words: [
      'pain', 'baguette', 'croissant', 'brioche', 'pistolet', 'sandwich',
      'toast', 'viennoiserie', 'couque', 'tarte', 'gâteau', 'crêpe', 'gaufre',
    ],
  },
  {
    id: 'Épicerie',
    icon: 'basket-outline',
    color: '#7C3AED',
    words: [
      'pâtes', 'riz', 'farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre',
      'sauce', 'ketchup', 'mayonnaise', 'moutarde', 'biscuit', 'chocolat',
      'céréales', 'confiture', 'nutella', 'chips', 'conserve', 'lentilles',
      'pois', 'speculoos', 'spéculoos', 'sirop de liège', 'cassonade',
    ],
  },
  {
    id: 'Boissons',
    icon: 'water-outline',
    color: '#2563EB',
    words: [
      'eau', 'jus', 'coca', 'soda', 'bière', 'vin', 'café', 'thé', 'sirop',
      'limonade', 'ice tea', 'perrier', 'spa', 'sprite', 'fanta', 'lait chocolaté',
    ],
  },
  {
    id: 'Hygiène & Maison',
    icon: 'sparkles-outline',
    color: '#0D9488',
    words: [
      'savon', 'shampoing', 'shampooing', 'dentifrice', 'papier toilette', 'pq',
      'essuie-tout', 'sopalin', 'lessive', 'liquide vaisselle', 'éponge',
      'sac poubelle', 'déodorant', 'gel douche', 'javel', 'mouchoir', 'coton',
    ],
  },
  {
    id: 'Autres',
    icon: 'pricetag-outline',
    color: '#64748B',
    words: [],
  },
];

export const GENERIC_IMAGES = [
  {
    words: ['lard', 'bacon', 'pancetta'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f953.png',
  },
  {
    words: ['boudin', 'saucisse', 'cervelas', 'merguez', 'chipolata', 'saucisson'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f32d.png',
  },
  {
    words: ['jambon', 'viande', 'steak', 'boeuf', 'bœuf', 'porc', 'rôti', 'côtelette'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f969.png',
  },
  {
    words: ['poulet', 'dinde', 'canard', 'escalope'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f357.png',
  },
  {
    words: ['saumon', 'thon', 'cabillaud', 'poisson', 'truite', 'colin', 'sole'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f41f.png',
  },
  {
    words: ['crevette', 'scampi', 'homard', 'crabe'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f990.png',
  },
  {
    words: ['lait'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f95b.png',
  },
  {
    words: ['beurre'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9c8.png',
  },
  {
    words: ['fromage', 'gruyère', 'emmental', 'mozzarella', 'camembert'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9c0.png',
  },
  {
    words: ['oeuf', 'œuf'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f95a.png',
  },
  {
    words: ['pain', 'baguette', 'pistolet', 'sandwich', 'toast'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f956.png',
  },
  {
    words: ['croissant', 'brioche', 'couque', 'viennoiserie'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f950.png',
  },
  {
    words: ['pomme de terre', 'patate'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f954.png',
  },
  {
    words: ['pomme'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f34e.png',
  },
  {
    words: ['banane'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f34c.png',
  },
  {
    words: ['tomate'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f345.png',
  },
  {
    words: ['carotte'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f955.png',
  },
  {
    words: ['salade', 'chicon', 'endive', 'épinard'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f96c.png',
  },
  {
    words: ['eau', 'perrier', 'spa'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f4a7.png',
  },
  {
    words: ['café'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/2615.png',
  },
  {
    words: ['bière'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f37a.png',
  },
  {
    words: ['vin'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f377.png',
  },
  {
    words: ['pâtes'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f35d.png',
  },
  {
    words: ['riz'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f35a.png',
  },
  {
    words: ['chocolat', 'nutella'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f36b.png',
  },
  {
    words: ['papier toilette', 'pq'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9fb.png',
  },
  {
    words: ['savon', 'gel douche', 'shampoing'],
    imageUrl: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f9fc.png',
  },
];