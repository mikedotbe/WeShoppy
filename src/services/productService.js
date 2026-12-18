import {
  lookupCollectAndGoBarcodeWithDebug,
  searchCollectAndGo,
} from './collectAndGoService';
import {
  lookupCarrefourBeByBarcode,
  searchCarrefourBe,
} from './carrefourBeService';
import {
  lookupCarrefourFrByBarcode,
  searchCarrefourFr,
} from './carrefourFrService';
import {
  lookupDelhaizeByBarcode,
  searchDelhaize,
} from './delhaizeService';

const MEALDB_BASE = 'https://www.themealdb.com/images/ingredients';

const OFF_ENDPOINTS = [
  'https://world.openfoodfacts.org',
  'https://world.openbeautyfacts.org',
  'https://world.openproductsfacts.org',
];

const GENERIC_OFF_TAGS = new Set([
  'en:plant-based-foods-and-beverages',
  'en:plant-based-foods',
  'en:foods',
  'en:groceries',
]);

// Codes courts des sources produit
export const SOURCE_CODES = {
  COLLECT_AND_GO: 'cag',
  CARREFOUR_BE: 'cbe',
  CARREFOUR_FR: 'cfr',
  DELHAIZE: 'del',
  OPEN_FACTS: 'off',
};

const PRICE_HISTORY_MAX_ENTRIES = 12;

// Correspondance entre les rayons Collect & Go (parentCatgroup_id_search) et les catégories de l'app
const COLLECT_AND_GO_DEPT_RULES = {
  '72024': {
    offTags: ['en:beverages', 'en:juices-and-nectars', 'en:waters', 'en:sodas'],
    catHints: ['boisson', 'boissons', 'beverage', 'beverages', 'drank', 'dranken', 'eau', 'jus'],
  },
  '72025': {
    offTags: ['en:beverages', 'en:alcoholic-beverages', 'en:beers', 'en:wines'],
    catHints: ['boisson', 'boissons', 'beverage', 'beverages', 'drank', 'dranken', 'alcool', 'biere', 'vin'],
  },
  '20001': {
    offTags: ['en:fruits-and-vegetables', 'en:fruits', 'en:vegetables'],
    catHints: ['fruit', 'fruits', 'legume', 'legumes', 'vegetable', 'vegetables', 'groenten'],
  },
  '20002': {
    offTags: ['en:meats', 'en:fishes', 'en:seafood', 'en:prepared-meats'],
    catHints: ['viande', 'viandes', 'poisson', 'poissons', 'charcuterie', 'meat', 'fish', 'vlees', 'vis'],
  },
  '20007': {
    offTags: ['en:breads', 'en:cereals-and-potatoes', 'en:breakfast-cereals', 'en:pastries'],
    catHints: ['pain', 'boulangerie', 'cereales', 'patisserie', 'bread', 'bakery', 'brood'],
  },
  '20008': {
    offTags: ['en:spreads', 'en:sweet-spreads', 'en:jams'],
    catHints: ['epicerie', 'petit dejeuner', 'tartinade', 'confiture', 'grocery', 'spreads'],
  },
  '20010': {
    offTags: ['en:snacks', 'en:sweet-snacks', 'en:biscuits-and-cakes', 'en:chocolates'],
    catHints: ['biscuit', 'biscuits', 'chocolat', 'snack', 'snacks', 'sucrerie', 'confiserie', 'koekjes'],
  },
  '20011': {
    offTags: ['en:condiments', 'en:sauces', 'en:spices', 'en:fats'],
    catHints: ['epicerie', 'condiment', 'condiments', 'sauce', 'sauces', 'epices', 'huile', 'grocery', 'kruiden'],
  },
  '20013': {
    offTags: ['en:canned-foods'],
    catHints: ['conserve', 'conserves', 'epicerie', 'canned', 'grocery'],
  },
  '20014': {
    offTags: ['en:frozen-foods'],
    catHints: ['surgele', 'surgeles', 'frozen', 'diepvries'],
  },
  '20015': {
    offTags: ['en:baby-foods'],
    catHints: ['bebe', 'baby'],
  },
  '20016': {
    offTags: ['en:hygiene', 'en:cosmetics', 'en:personal-care'],
    catHints: ['hygiene', 'soin', 'soins', 'sante', 'beaute', 'cosmetique', 'health', 'beauty', 'verzorging'],
  },
  '20017': {
    offTags: ['en:cleaning-products', 'en:household'],
    catHints: ['entretien', 'menage', 'nettoyage', 'maison', 'cleaning', 'household', 'huishouden'],
  },
  '20019': {
    offTags: ['en:household'],
    catHints: ['maison', 'entretien', 'household', 'huishouden'],
  },
};

// Extended multilingual ingredient catalog (EN / FR / NL) verified against TheMealDB
const GENERIC_INGREDIENTS = [
  // =========================================================================
  // BUTCHERY & DELI MEATS
  // =========================================================================
  {
    ingredient: 'Black Pudding',
    keywords: ['boudin noir', 'bloedworst', 'black pudding'],
  },
  {
    ingredient: 'Sausages',
    keywords: [
      'boudin', 'boudin blanc', 'saucisse', 'saucisses', 'chipolata',
      'merguez', 'cervelas', 'francfort', 'knack', 'worst', 'worsten',
      'witte worst', 'sausage', 'sausages',
    ],
  },
  {
    ingredient: 'Bacon',
    keywords: ['lard', 'lardon', 'lardons', 'poitrine fumee', 'spek', 'spekblokjes', 'bacon'],
  },
  {
    ingredient: 'Ham',
    keywords: ['jambon', 'jambon cuit', 'jambon fume', 'jambon de parme', 'hesp', 'ham'],
  },
  {
    ingredient: 'Prosciutto',
    keywords: ['prosciutto', 'jambon cru', 'jambon italien', 'parmaham'],
  },
  {
    ingredient: 'Chorizo',
    keywords: ['chorizo', 'saucisson'],
  },
  {
    ingredient: 'Chicken',
    keywords: ['poulet', 'blanc de poulet', 'filet de poulet', 'cuisse de poulet', 'kip', 'kipfilet', 'chicken'],
  },
  {
    ingredient: 'Chicken Breast',
    keywords: ['escalope de poulet', 'aiguillette de poulet', 'chicken breast'],
  },
  {
    ingredient: 'Turkey',
    keywords: ['dinde', 'escalope de dinde', 'filet de dinde', 'kalkoen', 'turkey'],
  },
  {
    ingredient: 'Duck',
    keywords: ['canard', 'magret', 'magret de canard', 'eend', 'duck'],
  },
  {
    ingredient: 'Beef',
    keywords: ['boeuf', 'bœuf', 'steak', 'entrecote', 'carbonnade', 'roti de boeuf', 'rundvlees', 'biefstuk', 'beef'],
  },
  {
    ingredient: 'Minced Beef',
    keywords: ['hache', 'viande hachee', 'americain', 'filet americain', 'tartare', 'gehakt', 'minced beef'],
  },
  {
    ingredient: 'Pork',
    keywords: ['porc', 'cote de porc', 'filet mignon', 'roti de porc', 'varkensvlees', 'kotelet', 'pork'],
  },
  {
    ingredient: 'Lamb',
    keywords: ['agneau', 'gigot', 'cotelette d agneau', 'lamsvlees', 'lamb'],
  },
  {
    ingredient: 'Veal',
    keywords: ['veau', 'escalope de veau', 'blanquette', 'kalfsvlees', 'veal'],
  },

  // =========================================================================
  // FISH & SEAFOOD
  // =========================================================================
  {
    ingredient: 'Salmon',
    keywords: ['saumon', 'pave de saumon', 'filet de saumon', 'zalm', 'salmon'],
  },
  {
    ingredient: 'Smoked Salmon',
    keywords: ['saumon fume', 'gerookte zalm', 'smoked salmon'],
  },
  {
    ingredient: 'Trout',
    keywords: ['truite', 'truites', 'filet de truite', 'forel', 'trout'],
  },
  {
    ingredient: 'Cod',
    keywords: ['cabillaud', 'dos de cabillaud', 'filet de cabillaud', 'kabeljauw', 'cod'],
  },
  {
    ingredient: 'Tuna',
    keywords: ['thon', 'boite de thon', 'tonijn', 'tuna'],
  },
  {
    ingredient: 'Mackerel',
    keywords: ['maquereau', 'maquereaux', 'makreel', 'mackerel'],
  },
  {
    ingredient: 'Sardines',
    keywords: ['sardine', 'sardines', 'sardienen'],
  },
  {
    ingredient: 'Haddock',
    keywords: ['eglefin', 'haddock', 'schelvis'],
  },
  {
    ingredient: 'Prawns',
    keywords: ['crevette', 'crevettes', 'scampi', 'gambas', 'garnalen', 'prawns', 'shrimp'],
  },
  {
    ingredient: 'Mussels',
    keywords: ['moule', 'moules', 'mosselen', 'mussels'],
  },
  {
    ingredient: 'Squid',
    keywords: ['calamar', 'calamars', 'encornet', 'inktvis', 'squid'],
  },

  // =========================================================================
  // FRUITS & VEGETABLES
  // =========================================================================
  {
    ingredient: 'Apples',
    keywords: ['pomme', 'pommes', 'appel', 'appels', 'appelen', 'apple', 'apples'],
  },
  {
    ingredient: 'Pears',
    keywords: ['poire', 'poires', 'peer', 'peren', 'pear', 'pears'],
  },
  {
    ingredient: 'Banana',
    keywords: ['banane', 'bananes', 'banaan', 'bananen', 'banana', 'bananas'],
  },
  {
    ingredient: 'Oranges',
    keywords: ['orange', 'oranges', 'clementine', 'mandarine', 'sinaasappel', 'sinaasappelen', 'mandarijn'],
  },
  {
    ingredient: 'Lemons',
    keywords: ['citron', 'citrons', 'citron jaune', 'citroen', 'citroenen', 'lemon', 'lemons'],
  },
  {
    ingredient: 'Lime',
    keywords: ['citron vert', 'limette', 'limoen', 'lime'],
  },
  {
    ingredient: 'Strawberries',
    keywords: ['fraise', 'fraises', 'aardbei', 'aardbeien', 'strawberry', 'strawberries'],
  },
  {
    ingredient: 'Raspberries',
    keywords: ['framboise', 'framboises', 'framboos', 'frambozen', 'raspberry', 'raspberries'],
  },
  {
    ingredient: 'Blueberries',
    keywords: ['myrtille', 'myrtilles', 'blauwe bes', 'blauwe bessen', 'blueberry', 'blueberries'],
  },
  {
    ingredient: 'Grapes',
    keywords: ['raisin', 'raisins', 'druif', 'druiven', 'grape', 'grapes'],
  },
  {
    ingredient: 'Pineapple',
    keywords: ['ananas', 'pineapple'],
  },
  {
    ingredient: 'Mango',
    keywords: ['mangue', 'mangues', 'mango'],
  },
  {
    ingredient: 'Kiwi',
    keywords: ['kiwi', 'kiwis'],
  },
  {
    ingredient: 'Peach',
    keywords: ['peche', 'peches', 'nectarine', 'perzik', 'peach'],
  },
  {
    ingredient: 'Apricot',
    keywords: ['abricot', 'abricots', 'abrikoos', 'abrikozen', 'apricot'],
  },
  {
    ingredient: 'Cherries',
    keywords: ['cerise', 'cerises', 'kers', 'kersen', 'cherry', 'cherries'],
  },
  {
    ingredient: 'Watermelon',
    keywords: ['pasteque', 'melon', 'watermeloen', 'meloen', 'watermelon'],
  },
  {
    ingredient: 'Tomatoes',
    keywords: ['tomate', 'tomates', 'tomaat', 'tomaten', 'tomato', 'tomatoes'],
  },
  {
    ingredient: 'Cherry Tomatoes',
    keywords: ['tomate cerise', 'tomates cerises', 'kerstomaat', 'kerstomaten', 'cherry tomatoes'],
  },
  {
    ingredient: 'Potatoes',
    keywords: ['pomme de terre', 'pommes de terre', 'patate', 'patates', 'grenailles', 'aardappel', 'aardappelen', 'potato', 'potatoes'],
  },
  {
    ingredient: 'Sweet Potato',
    keywords: ['patate douce', 'patates douces', 'zoete aardappel', 'sweet potato'],
  },
  {
    ingredient: 'Onions',
    keywords: ['oignon', 'oignons', 'ui', 'uien', 'onion', 'onions'],
  },
  {
    ingredient: 'Red Onions',
    keywords: ['oignon rouge', 'oignons rouges', 'rode ui', 'rode uien', 'red onion', 'red onions'],
  },
  {
    ingredient: 'Shallots',
    keywords: ['echalote', 'echalotes', 'sjalot', 'sjalotten', 'shallot', 'shallots'],
  },
  {
    ingredient: 'Garlic',
    keywords: ['ail', 'gousse d ail', 'knoflook', 'garlic'],
  },
  {
    ingredient: 'Carrots',
    keywords: ['carotte', 'carottes', 'wortel', 'wortelen', 'carrot', 'carrots'],
  },
  {
    ingredient: 'Leek',
    keywords: ['poireau', 'poireaux', 'prei', 'leek', 'leeks'],
  },
  {
    ingredient: 'Celery',
    keywords: ['celeri', 'celeri branche', 'celeri rave', 'selder', 'selderij', 'celery'],
  },
  {
    ingredient: 'Mushrooms',
    keywords: ['champignon', 'champignons', 'paddenstoel', 'paddenstoelen', 'mushroom', 'mushrooms'],
  },
  {
    ingredient: 'Lettuce',
    keywords: ['salade', 'laitue', 'chicon', 'chicons', 'endive', 'sla', 'kropsla', 'witloof', 'lettuce'],
  },
  {
    ingredient: 'Cucumber',
    keywords: ['concombre', 'komkommer', 'cucumber'],
  },
  {
    ingredient: 'Zucchini',
    keywords: ['courgette', 'courgettes', 'zucchini'],
  },
  {
    ingredient: 'Eggplant',
    keywords: ['aubergine', 'aubergines', 'eggplant'],
  },
  {
    ingredient: 'Red Pepper',
    keywords: ['poivron', 'poivrons', 'poivron rouge', 'paprika', 'rode paprika', 'red pepper'],
  },
  {
    ingredient: 'Green Pepper',
    keywords: ['poivron vert', 'groene paprika', 'green pepper'],
  },
  {
    ingredient: 'Yellow Pepper',
    keywords: ['poivron jaune', 'gele paprika', 'yellow pepper'],
  },
  {
    ingredient: 'Broccoli',
    keywords: ['brocoli', 'brocolis', 'broccoli'],
  },
  {
    ingredient: 'Cauliflower',
    keywords: ['chou fleur', 'bloemkool', 'cauliflower'],
  },
  {
    ingredient: 'Cabbage',
    keywords: ['chou', 'chou vert', 'chou blanc', 'chou rouge', 'kool', 'witte kool', 'rode kool', 'cabbage'],
  },
  {
    ingredient: 'Brussels Sprouts',
    keywords: ['chou de bruxelles', 'choux de bruxelles', 'spruiten', 'spruitjes', 'brussels sprouts'],
  },
  {
    ingredient: 'Spinach',
    keywords: ['epinard', 'epinards', 'spinazie', 'spinach'],
  },
  {
    ingredient: 'Green Beans',
    keywords: ['haricot vert', 'haricots verts', 'princesse', 'sperziebonen', 'prinsessenbonen', 'green beans'],
  },
  {
    ingredient: 'Peas',
    keywords: ['petit pois', 'petits pois', 'pois', 'erwten', 'doperwten', 'peas'],
  },
  {
    ingredient: 'Asparagus',
    keywords: ['asperge', 'asperges', 'asparagus'],
  },
  {
    ingredient: 'Avocado',
    keywords: ['avocat', 'avocats', 'avocado'],
  },
  {
    ingredient: 'Sweetcorn',
    keywords: ['mais', 'mais doux', 'sweetcorn', 'corn'],
  },
  {
    ingredient: 'Ginger',
    keywords: ['gingembre', 'gember', 'ginger'],
  },
  {
    ingredient: 'Parsley',
    keywords: ['persil', 'peterselie', 'parsley'],
  },
  {
    ingredient: 'Basil',
    keywords: ['basilic', 'basilicum', 'basil'],
  },
  {
    ingredient: 'Coriander',
    keywords: ['coriandre', 'koriander', 'coriander'],
  },
  {
    ingredient: 'Mint',
    keywords: ['menthe', 'munt', 'mint'],
  },

  // =========================================================================
  // DAIRY & EGGS
  // =========================================================================
  {
    ingredient: 'Milk',
    keywords: ['lait', 'lait demi ecreme', 'lait entier', 'lait ecreme', 'melk', 'milk'],
  },
  {
    ingredient: 'Butter',
    keywords: ['beurre', 'beurre doux', 'beurre sale', 'margarine', 'boter', 'butter'],
  },
  {
    ingredient: 'Eggs',
    keywords: ['oeuf', 'oeufs', 'œuf', 'œufs', 'ei', 'eieren', 'egg', 'eggs'],
  },
  {
    ingredient: 'Cheese',
    keywords: ['fromage', 'fromage rape', 'gruyere', 'emmental', 'comte', 'cheddar', 'kaas', 'cheese'],
  },
  {
    ingredient: 'Gouda Cheese',
    keywords: ['gouda', 'gouda cheese'],
  },
  {
    ingredient: 'Parmesan',
    keywords: ['parmesan', 'parmigiano', 'parmezaan'],
  },
  {
    ingredient: 'Mozzarella',
    keywords: ['mozzarella', 'burrata'],
  },
  {
    ingredient: 'Feta',
    keywords: ['feta'],
  },
  {
    ingredient: 'Goat Cheese',
    keywords: ['chevre', 'fromage de chevre', 'geitenkaas', 'goat cheese'],
  },
  {
    ingredient: 'Brie',
    keywords: ['brie', 'camembert'],
  },
  {
    ingredient: 'Cream Cheese',
    keywords: ['philadelphia', 'fromage frais', 'st moret', 'boursin', 'roomkaas', 'cream cheese'],
  },
  {
    ingredient: 'Yogurt',
    keywords: ['yaourt', 'yaourts', 'yoghourt', 'fromage blanc', 'yoghurt', 'yogurt'],
  },
  {
    ingredient: 'Greek Yogurt',
    keywords: ['yaourt grec', 'griekse yoghurt', 'greek yogurt'],
  },
  {
    ingredient: 'Double Cream',
    keywords: ['creme', 'creme fraiche', 'creme liquide', 'chantilly', 'room', 'slagroom', 'cream'],
  },

  // =========================================================================
  // BAKERY, PASTRY & SWEETS
  // =========================================================================
  {
    ingredient: 'Bread',
    keywords: ['pain', 'baguette', 'pistolet', 'pain gris', 'pain blanc', 'pain complet', 'brioche', 'brood', 'stokbrood', 'bread'],
  },
  {
    ingredient: 'Tortillas',
    keywords: ['wrap', 'wraps', 'tortilla', 'tortillas', 'galette'],
  },
  {
    ingredient: 'Flour',
    keywords: ['farine', 'farine fermentante', 'bloem', 'meel', 'flour'],
  },
  {
    ingredient: 'Sugar',
    keywords: ['sucre', 'sucre fin', 'sucre impalpable', 'suiker', 'sugar'],
  },
  {
    ingredient: 'Brown Sugar',
    keywords: ['cassonade', 'sucre roux', 'sucre brun', 'bruine suiker', 'brown sugar'],
  },
  {
    ingredient: 'Honey',
    keywords: ['miel', 'honing', 'honey'],
  },
  {
    ingredient: 'Maple Syrup',
    keywords: ['sirop d erable', 'sirop de liege', 'sirop', 'stroop', 'ahornsiroop', 'maple syrup'],
  },
  {
    ingredient: 'Jam',
    keywords: ['confiture', 'gelee', 'marmelade', 'confituur', 'jam'],
  },
  {
    ingredient: 'Peanut Butter',
    keywords: ['beurre de cacahuete', 'pate a tartiner', 'pindakaas', 'peanut butter'],
  },
  {
    ingredient: 'Chocolate',
    keywords: ['chocolat', 'chocolat noir', 'chocolat au lait', 'pralines', 'chocolade', 'chocolate'],
  },
  {
    ingredient: 'Biscuits',
    keywords: ['biscuit', 'biscuits', 'speculoos', 'gateau', 'cookies', 'koekjes', 'biscuits'],
  },
  {
    ingredient: 'Oats',
    keywords: ['flocons d avoine', 'avoine', 'muesli', 'havermout', 'oats'],
  },

  // =========================================================================
  // PANTRY, CANNED GOODS & CONDIMENTS
  // =========================================================================
  {
    ingredient: 'Rice',
    keywords: ['riz', 'riz basmati', 'riz jasmin', 'riz rond', 'rijst', 'rice'],
  },
  {
    ingredient: 'Spaghetti',
    keywords: ['pates', 'spaghetti', 'capellini', 'pasta'],
  },
  {
    ingredient: 'Penne Rigate',
    keywords: ['penne', 'macaroni', 'fusilli', 'farfalle', 'coquillettes'],
  },
  {
    ingredient: 'Lasagne Sheets',
    keywords: ['lasagne', 'lasagnes', 'feuilles de lasagne', 'lasagnebladen'],
  },
  {
    ingredient: 'Couscous',
    keywords: ['couscous', 'semoule'],
  },
  {
    ingredient: 'Lentils',
    keywords: ['lentille', 'lentilles', 'linzen', 'lentils'],
  },
  {
    ingredient: 'Chickpeas',
    keywords: ['pois chiche', 'pois chiches', 'kikkererwten', 'chickpeas'],
  },
  {
    ingredient: 'Kidney Beans',
    keywords: ['haricots rouges', 'rode bonen', 'kidney beans'],
  },
  {
    ingredient: 'Passata',
    keywords: ['passata', 'coulis de tomate', 'sauce tomate', 'tomatensaus'],
  },
  {
    ingredient: 'Tomato Puree',
    keywords: ['concentre de tomate', 'tomatenpuree', 'tomato puree'],
  },
  {
    ingredient: 'Olive Oil',
    keywords: ['huile', 'huile d olive', 'huile de tournesol', 'olijfolie', 'olie', 'olive oil'],
  },
  {
    ingredient: 'Vinegar',
    keywords: ['vinaigre', 'vinaigre balsamique', 'azijn', 'vinegar'],
  },
  {
    ingredient: 'Salt',
    keywords: ['sel', 'gros sel', 'fleur de sel', 'zout', 'salt'],
  },
  {
    ingredient: 'Black Pepper',
    keywords: ['poivre', 'poivre noir', 'peper', 'pepper'],
  },
  {
    ingredient: 'Mustard',
    keywords: ['moutarde', 'moutarde de dijon', 'mosterd', 'mustard'],
  },
  {
    ingredient: 'Mayonnaise',
    keywords: ['mayonnaise', 'mayo', 'andalouse', 'tartare'],
  },
  {
    ingredient: 'Ketchup',
    keywords: ['ketchup'],
  },
  {
    ingredient: 'Soy Sauce',
    keywords: ['sauce soja', 'sojasaus', 'soy sauce'],
  },
  {
    ingredient: 'Pesto',
    keywords: ['pesto'],
  },
  {
    ingredient: 'Olives',
    keywords: ['olive', 'olives', 'olijven', 'olives'],
  },
  {
    ingredient: 'Almonds',
    keywords: ['amande', 'amandes', 'amandelen', 'almonds'],
  },
  {
    ingredient: 'Walnuts',
    keywords: ['noix', 'cerneaux de noix', 'walnoten', 'walnuts'],
  },
  {
    ingredient: 'Peanuts',
    keywords: ['cacahuete', 'cacahuetes', 'pinda', 'pindas', 'peanuts'],
  },

  // =========================================================================
  // BEVERAGES & CELLAR
  // =========================================================================
  {
    ingredient: 'Water',
    keywords: ['eau', 'eau plate', 'eau petillante', 'spa', 'water'],
  },
  {
    ingredient: 'Orange Juice',
    keywords: ['jus d orange', 'jus de fruit', 'jus de pomme', 'fruitsap', 'sinaasappelsap', 'orange juice'],
  },
  {
    ingredient: 'Coffee',
    keywords: ['cafe', 'grains de cafe', 'capsules cafe', 'dosettes', 'koffie', 'coffee'],
  },
  {
    ingredient: 'Tea',
    keywords: ['the', 'tisane', 'infusion', 'thee', 'tea'],
  },
  {
    ingredient: 'White Wine',
    keywords: ['vin blanc', 'witte wijn', 'white wine', 'chardonnay', 'sauvignon'],
  },
  {
    ingredient: 'Red Wine',
    keywords: ['vin rouge', 'vin', 'rode wijn', 'wijn', 'red wine', 'wine', 'merlot', 'cabernet'],
  },
  {
    ingredient: 'Beer',
    keywords: ['biere', 'bieres', 'jupiler', 'leffe', 'pils', 'bier', 'beer'],
  },
  {
    ingredient: 'Coconut Milk',
    keywords: ['lait de coco', 'creme de coco', 'kokosmelk', 'coconut milk'],
  },
];

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SORTED_KEYWORD_INDEX = GENERIC_INGREDIENTS.flatMap((entry) =>
  entry.keywords.map((kw) => ({
    normKw: normalizeText(kw),
    ingredient: entry.ingredient,
  }))
)
  .filter((item) => item.normKw.length > 0)
  .sort((a, b) => b.normKw.length - a.normKw.length);

export function getGenericImageUrl(productName) {
  const clean = normalizeText(productName);
  if (!clean) return null;

  const exact = SORTED_KEYWORD_INDEX.find((item) => item.normKw === clean);
  if (exact) {
    return `${MEALDB_BASE}/${encodeURIComponent(exact.ingredient)}-Small.png`;
  }

  const words = clean.split(' ');
  const partial = SORTED_KEYWORD_INDEX.find((item) => {
    if (item.normKw.includes(' ')) {
      return ` ${clean} `.includes(` ${item.normKw} `);
    }
    return words.includes(item.normKw);
  });

  if (partial) {
    return `${MEALDB_BASE}/${encodeURIComponent(partial.ingredient)}-Small.png`;
  }

  return null;
}

export async function fetchGenericProductImage(queryText) {
  return getGenericImageUrl(queryText) || null;
}

function scoreTextAgainstKeywords(cleanText, textWords, keywords, multiplier = 1) {
  if (!cleanText) return 0;
  let score = 0;

  for (const kw of keywords) {
    const normKw = normalizeText(kw);
    if (!normKw) continue;

    if (cleanText === normKw) {
      score += 20 * multiplier;
    } else if (normKw.includes(' ') && ` ${cleanText} `.includes(` ${normKw} `)) {
      score += (14 + Math.min(normKw.length, 12)) * multiplier;
    } else if (textWords.includes(normKw)) {
      score += (6 + Math.min(normKw.length, 8)) * multiplier;
    } else if (normKw.length >= 5 && cleanText.includes(normKw)) {
      score += 4 * multiplier;
    }
  }

  return score;
}

export function detectCategory(productName, categories = [], apiTags = []) {
  if (!Array.isArray(categories) || categories.length === 0) {
    return 'Autres';
  }

  const cleanName = normalizeText(productName);
  const nameWords = cleanName ? cleanName.split(' ') : [];

  const normalizedApiTags = [];
  const cgDeptIds = [];
  const extraHintTexts = [];

  if (Array.isArray(apiTags)) {
    for (const raw of apiTags) {
      const str = String(raw || '').trim();
      if (!str) continue;

      if (str.startsWith('cg-dept:')) {
        const deptId = str.slice('cg-dept:'.length).trim();
        if (deptId) cgDeptIds.push(deptId);
      } else if (str.startsWith('cg-func:')) {
        const norm = normalizeText(str.slice('cg-func:'.length));
        if (norm) extraHintTexts.push({ text: norm, words: norm.split(' '), weight: 1.3 });
      } else if (str.startsWith('store-cat:')) {
        const norm = normalizeText(str.slice('store-cat:'.length));
        if (norm) extraHintTexts.push({ text: norm, words: norm.split(' '), weight: 1.25 });
      } else if (!str.startsWith('cg-facet:')) {
        const lower = str.toLowerCase();
        if (/^[a-z]{2}:/.test(lower)) {
          if (!GENERIC_OFF_TAGS.has(lower)) {
            normalizedApiTags.push(lower);
          }
        } else {
          const norm = normalizeText(str);
          if (norm) extraHintTexts.push({ text: norm, words: norm.split(' '), weight: 1.2 });
        }
      }
    }
  }

  let bestCatId = 'Autres';
  let bestScore = 0;

  for (const cat of categories) {
    let score = 0;

    const multilingualWords = cat.words
      ? [
          ...(Array.isArray(cat.words.en) ? cat.words.en : []),
          ...(Array.isArray(cat.words.fr) ? cat.words.fr : []),
          ...(Array.isArray(cat.words.nl) ? cat.words.nl : []),
        ]
      : [];
    const legacyKeywords = Array.isArray(cat.keywords) ? cat.keywords : [];
    const offTags = Array.isArray(cat.offTags) ? cat.offTags : [];
    const keywords = [...multilingualWords, ...legacyKeywords];

    // 1. Priorité forte au rayon Collect & Go s'il est identifié
    for (const deptId of cgDeptIds) {
      const rule = COLLECT_AND_GO_DEPT_RULES[deptId];
      if (!rule) continue;

      const matchesOff = offTags.some((rawTag) => {
        const cleanTag = String(rawTag || '').toLowerCase().trim();
        return rule.offTags.some(
          (rTag) =>
            rTag === cleanTag ||
            cleanTag.endsWith(`:${rTag.replace(/^[a-z]{2}:/, '')}`)
        );
      });

      const normCatId = normalizeText(cat.id);
      const normKeywords = keywords.map(normalizeText);
      const matchesHint = rule.catHints.some(
        (h) => normCatId.includes(h) || normKeywords.includes(h)
      );

      if (matchesOff || matchesHint) {
        score += 80;
      }
    }

    // 2. Score sur les tags OFF
    for (const rawTag of offTags) {
      const cleanTag = String(rawTag || '').toLowerCase().trim();
      if (!cleanTag) continue;

      const tagIdx = normalizedApiTags.findIndex(
        (apiTag) =>
          apiTag === cleanTag ||
          apiTag.endsWith(`:${cleanTag.replace(/^[a-z]{2}:/, '')}`)
      );

      if (tagIdx !== -1) {
        score += 15 + tagIdx * 2;
      }
    }

    // 3. Score sur les mots-clés (nom du produit + rayons Carrefour/Delhaize/C&G)
    score += scoreTextAgainstKeywords(cleanName, nameWords, keywords, 1);

    for (const hint of extraHintTexts) {
      score += scoreTextAgainstKeywords(hint.text, hint.words, keywords, hint.weight);
    }

    if (score > bestScore) {
      bestScore = score;
      bestCatId = cat.id;
    }
  }

  return bestCatId;
}

function buildCollectAndGoTags(cgProduct) {
  const tags = [];

  if (Array.isArray(cgProduct?.categoryFacets)) {
    for (const facet of cgProduct.categoryFacets) {
      if (facet.id) {
        tags.push(`cg-dept:${facet.id}`);
        const rule = COLLECT_AND_GO_DEPT_RULES[facet.id];
        if (Array.isArray(rule?.offTags)) {
          rule.offTags.forEach((t) => {
            if (!tags.includes(t)) tags.push(t);
          });
        }
      }
    }
  }

  if (cgProduct?.functionalName) {
    tags.push(`cg-func:${cgProduct.functionalName}`);
  }

  return tags;
}

/**
 * Associe le storeId d'une liste WeShoppy au code court de source API correspondant.
 */
export function resolvePreferredSourceForStore(storeId) {
  const clean = String(storeId || '')
    .trim()
    .toLowerCase();
  if (!clean) return null;

  if (clean.includes('colruyt') || clean.includes('collect') || clean === 'cag') {
    return SOURCE_CODES.COLLECT_AND_GO;
  }
  if (clean === 'carrefour_fr' || clean === 'carrefour-fr' || clean === 'cfr') {
    return SOURCE_CODES.CARREFOUR_FR;
  }
  if (clean.includes('carrefour') || clean === 'cbe') {
    return SOURCE_CODES.CARREFOUR_BE;
  }
  if (clean.includes('delhaize') || clean === 'del') {
    return SOURCE_CODES.DELHAIZE;
  }
  return null;
}

function scoreCandidateCompleteness(candidate) {
  if (!candidate || !candidate.name) return -1;
  let score = 0;
  if (candidate.image) score += 3;
  if (typeof candidate.price === 'number' && Number.isFinite(candidate.price)) score += 2;
  if (candidate.brand) score += 2;
  if (Array.isArray(candidate.categoriesTags) && candidate.categoriesTags.length > 0) {
    score += 1;
  }
  if (candidate.unitPrice || candidate.packaging) score += 1;
  return score;
}

/**
 * Fusionne les prix relevés dans un historique glissant (max 12 entrées).
 * N'ajoute une entrée que si le prix a réellement changé pour cette enseigne.
 */
export function mergePriceHistory(existingHistory = [], pricesByStore = {}) {
  const history = Array.isArray(existingHistory) ? [...existingHistory] : [];
  const todayIso = new Date().toISOString().slice(0, 10);

  Object.entries(pricesByStore || {}).forEach(([storeCode, info]) => {
    if (!info || typeof info.price !== 'number' || !Number.isFinite(info.price)) {
      return;
    }

    const roundedPrice = Math.round(info.price * 100) / 100;
    const lastForStore = [...history]
      .reverse()
      .find((entry) => entry?.store === storeCode);

    if (lastForStore && Number(lastForStore.price) === roundedPrice) {
      return;
    }

    history.push({
      store: storeCode,
      price: roundedPrice,
      date: todayIso,
    });
  });

  if (history.length > PRICE_HISTORY_MAX_ENTRIES) {
    return history.slice(history.length - PRICE_HISTORY_MAX_ENTRIES);
  }
  return history;
}

function normalizeCollectAndGoItem(cgProduct, fallbackBarcode = null) {
  if (!cgProduct?.name) return null;

  const cleanName = cgProduct.name.trim();
  const rawProduct = cgProduct.netWeight
    ? {
        product_quantity: cgProduct.netWeight.amount,
        product_quantity_unit: cgProduct.netWeight.unit,
        quantity: cgProduct.content || '',
      }
    : cgProduct.content
    ? { quantity: cgProduct.content }
    : null;

  const priceNum =
    typeof cgProduct.price === 'number' && Number.isFinite(cgProduct.price)
      ? cgProduct.price
      : null;

  const normalizedBarcode = cgProduct.barcode
    ? String(cgProduct.barcode).replace(/^0+(?=\d{13}$)/, '')
    : fallbackBarcode;

  return {
    source: SOURCE_CODES.COLLECT_AND_GO,
    externalId: String(cgProduct.uniqueId || cgProduct.partNumber || ''),
    barcode: normalizedBarcode || null,
    name: cleanName,
    brand: (cgProduct.brand || '').trim() || null,
    image: cgProduct.image || cgProduct.thumbnailUrl || null,
    price: priceNum,
    priceFormatted:
      priceNum !== null ? `${priceNum.toFixed(2).replace('.', ',')} €` : null,
    unitPrice: cgProduct.pricePerVolRaw ? `${cgProduct.pricePerVolRaw} €` : null,
    packaging: cgProduct.content || null,
    nutriscore: cgProduct.nutriscore || null,
    categoriesTags: buildCollectAndGoTags(cgProduct),
    rawProduct,
    fetchedAt: Date.now(),
  };
}

function pickAndMergeCandidates(candidates, preferredSource, lang, debugLines) {
  if (!candidates.length) return null;

  const unknownBrandFallback = {
    en: 'Unknown brand',
    fr: 'Marque inconnue',
    nl: 'Onbekend merk',
  };

  let primary =
    (preferredSource && candidates.find((c) => c.source === preferredSource)) ||
    null;

  if (!primary) {
    primary = [...candidates].sort(
      (a, b) => scoreCandidateCompleteness(b) - scoreCandidateCompleteness(a)
    )[0];
  }

  const pricesByStore = {};
  candidates.forEach((c) => {
    if (typeof c.price === 'number' && Number.isFinite(c.price)) {
      pricesByStore[c.source] = {
        price: Math.round(c.price * 100) / 100,
        priceFormatted:
          c.priceFormatted || `${c.price.toFixed(2).replace('.', ',')} €`,
        unitPrice: c.unitPrice || null,
        updatedAt: c.fetchedAt || Date.now(),
      };
    }
  });

  const fallbackImage =
    primary.image ||
    candidates.find((c) => c.image)?.image ||
    getGenericImageUrl(primary.name) ||
    null;

  const fallbackBrand =
    primary.brand ||
    candidates.find((c) => c.brand)?.brand ||
    unknownBrandFallback[lang] ||
    unknownBrandFallback.en;

  const fallbackRawProduct =
    primary.rawProduct || candidates.find((c) => c.rawProduct)?.rawProduct || null;

  const mergedCategoriesTags = Array.from(
    new Set([
      ...(Array.isArray(primary.categoriesTags) ? primary.categoriesTags : []),
      ...candidates.flatMap((c) =>
        Array.isArray(c.categoriesTags) ? c.categoriesTags : []
      ),
    ])
  );

  const primaryPrice =
    typeof primary.price === 'number' && Number.isFinite(primary.price)
      ? primary.price
      : null;

  return {
    name: primary.name,
    brand: fallbackBrand,
    image: fallbackImage,
    barcode: primary.barcode || candidates.find((c) => c.barcode)?.barcode || null,
    categoriesTags: mergedCategoriesTags,
    source: primary.source,
    sourcesFound: candidates.map((c) => c.source),
    price: primaryPrice,
    priceFormatted: primary.priceFormatted || null,
    unitPrice: primary.unitPrice || null,
    packaging: primary.packaging || null,
    nutriscore: primary.nutriscore || null,
    pricesByStore,
    collectAndGoDebug: debugLines.join('\n'),
    rawProduct: fallbackRawProduct,
  };
}

/**
 * Recherche un produit par code-barres EAN.
 * - Par défaut (Belgique) : interroge cag + cbe + del EN PARALLÈLE.
 * - Si storeId === 'carrefour_fr' (ou country === 'FR') : interroge cfr seul (hors groupe BE).
 * - Si aucune enseigne ne répond : fallback sur Open Food / Beauty / Products Facts (off).
 */
export async function lookupBarcode(barcode, lang = 'en', options = {}) {
  const cleanCode = String(barcode || '').trim();
  if (!cleanCode) return null;

  const unknownBrandFallback = {
    en: 'Unknown brand',
    fr: 'Marque inconnue',
    nl: 'Onbekend merk',
  };

  const preferredSource = resolvePreferredSourceForStore(options?.storeId);
  const useFranceOnly =
    preferredSource === SOURCE_CODES.CARREFOUR_FR ||
    String(options?.country || '').toUpperCase() === 'FR';

  const debugLines = [];
  const candidates = [];

  if (useFranceOnly) {
    try {
      const cfrProduct = await lookupCarrefourFrByBarcode(cleanCode);
      if (cfrProduct?.name) {
        candidates.push(cfrProduct);
        debugLines.push(cfrProduct.debug || 'cfr: OK');
      } else {
        debugLines.push('cfr: introuvable');
      }
    } catch (err) {
      debugLines.push(`cfr: erreur (${err?.message || String(err)})`);
    }
  } else {
    const [cgSettled, cbeSettled, delSettled] = await Promise.allSettled([
      lookupCollectAndGoBarcodeWithDebug(cleanCode, lang),
      lookupCarrefourBeByBarcode(cleanCode, lang),
      lookupDelhaizeByBarcode(cleanCode, lang),
    ]);

    if (cgSettled.status === 'fulfilled') {
      const cgRes = cgSettled.value;
      const cgCandidate = normalizeCollectAndGoItem(cgRes?.product, cleanCode);
      if (cgCandidate) {
        candidates.push(cgCandidate);
        debugLines.push(
          `cag: OK (${cgCandidate.priceFormatted || 'sans prix'})`
        );
      } else {
        debugLines.push(`cag: ${cgRes?.debugReason || 'introuvable'}`);
      }
    } else {
      debugLines.push(
        `cag: erreur (${cgSettled.reason?.message || String(cgSettled.reason)})`
      );
    }

    if (cbeSettled.status === 'fulfilled' && cbeSettled.value?.name) {
      candidates.push(cbeSettled.value);
      debugLines.push(cbeSettled.value.debug || 'cbe: OK');
    } else if (cbeSettled.status === 'rejected') {
      debugLines.push(
        `cbe: erreur (${cbeSettled.reason?.message || String(cbeSettled.reason)})`
      );
    } else {
      debugLines.push('cbe: introuvable');
    }

    if (delSettled.status === 'fulfilled' && delSettled.value?.name) {
      candidates.push(delSettled.value);
      debugLines.push(delSettled.value.debug || 'del: OK');
    } else if (delSettled.status === 'rejected') {
      debugLines.push(
        `del: erreur (${delSettled.reason?.message || String(delSettled.reason)})`
      );
    } else {
      debugLines.push('del: introuvable');
    }
  }

  if (candidates.length > 0) {
    return pickAndMergeCandidates(candidates, preferredSource, lang, debugLines);
  }

  // Fallback sur les bases Open Food / Beauty / Products Facts (off)
  for (const baseUrl of OFF_ENDPOINTS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const url = `${baseUrl}/api/v2/product/${encodeURIComponent(
        cleanCode
      )}.json?fields=product_name,product_name_en,product_name_fr,product_name_nl,brands,image_front_small_url,image_small_url,image_url,categories_tags,quantity,product_quantity,product_quantity_unit`;

      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'WeShoppy/1.0 (Android; contact@weshoppy.app)',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) continue;
      const json = await res.json();
      if (json.status !== 1 || !json.product) continue;

      const p = json.product;
      const name =
        p[`product_name_${lang}`] ||
        p.product_name_en ||
        p.product_name_fr ||
        p.product_name_nl ||
        p.product_name ||
        '';

      if (!name.trim()) continue;

      debugLines.push('off: OK');

      return {
        name: name.trim(),
        brand:
          (p.brands || '').split(',')[0].trim() ||
          unknownBrandFallback[lang] ||
          unknownBrandFallback.en,
        image: p.image_front_small_url || p.image_small_url || p.image_url || null,
        barcode: cleanCode,
        categoriesTags: Array.isArray(p.categories_tags) ? p.categories_tags : [],
        source: SOURCE_CODES.OPEN_FACTS,
        sourcesFound: [SOURCE_CODES.OPEN_FACTS],
        price: null,
        pricesByStore: {},
        collectAndGoDebug: debugLines.join('\n'),
        rawProduct: p,
      };
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return {
    notFound: true,
    collectAndGoDebug: debugLines.join('\n'),
  };
}

/**
 * Recherche en ligne déclenchée par la loupe d'AddItemPanelV2.
 * - Si la saisie est un code-barres (8 à 14 chiffres) : appelle lookupBarcode.
 * - Sinon : lance une recherche texte en parallèle (cag + cbe + del, ou cfr seul si France).
 */
export async function searchProductsOnline(query, lang = 'fr', options = {}) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) return [];

  // Cas 1 : code-barres tapé à la main
  if (/^\d{8,14}$/.test(cleanQuery)) {
    const found = await lookupBarcode(cleanQuery, lang, options);
    if (!found || found.notFound || !found.name) return [];
    return [
      {
        ...found,
        id: `online_${found.source}_${cleanQuery}`,
        barcode: cleanQuery,
        unit: 'p',
        _isOnlineResult: true,
        _isExactBarcode: true,
      },
    ];
  }

  // Cas 2 : recherche par texte
  const preferredSource = resolvePreferredSourceForStore(options?.storeId);
  const useFranceOnly =
    preferredSource === SOURCE_CODES.CARREFOUR_FR ||
    String(options?.country || '').toUpperCase() === 'FR';

  const perSourceLimit = options?.limitPerSource || 5;
  let buckets = [];

  if (useFranceOnly) {
    const cfrItems = await searchCarrefourFr(cleanQuery, {
      limit: perSourceLimit + 3,
    }).catch(() => []);
    buckets = [{ source: SOURCE_CODES.CARREFOUR_FR, items: cfrItems }];
  } else {
    const [cgSettled, cbeSettled, delSettled] = await Promise.allSettled([
      searchCollectAndGo(cleanQuery, {
        pageNumber: 1,
        pageSize: perSourceLimit,
        onlyInStock: false,
        language: lang,
      }),
      searchCarrefourBe(cleanQuery, lang, { limit: perSourceLimit }),
      searchDelhaize(cleanQuery, lang, { limit: perSourceLimit }),
    ]);

    const cagItems =
      cgSettled.status === 'fulfilled' && Array.isArray(cgSettled.value?.items)
        ? cgSettled.value.items
            .map((it) => normalizeCollectAndGoItem(it, null))
            .filter(Boolean)
        : [];
    const cbeItems =
      cbeSettled.status === 'fulfilled' && Array.isArray(cbeSettled.value)
        ? cbeSettled.value
        : [];
    const delItems =
      delSettled.status === 'fulfilled' && Array.isArray(delSettled.value)
        ? delSettled.value
        : [];

    buckets = [
      { source: SOURCE_CODES.COLLECT_AND_GO, items: cagItems },
      { source: SOURCE_CODES.CARREFOUR_BE, items: cbeItems },
      { source: SOURCE_CODES.DELHAIZE, items: delItems },
    ];

    // Met en tête les résultats de l'enseigne de la liste active
    if (preferredSource) {
      buckets.sort((a, b) => {
        if (a.source === preferredSource && b.source !== preferredSource) return -1;
        if (b.source === preferredSource && a.source !== preferredSource) return 1;
        return 0;
      });
    }
  }

  const allFormatted = [];
  const seenKeys = new Set();

  buckets.forEach((bucket) => {
    bucket.items.forEach((item, idx) => {
      if (!item?.name) return;
      const dedupeKey = `${item.source}:${item.externalId || item.barcode || item.name.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      const pricesByStore = {};
      if (typeof item.price === 'number' && Number.isFinite(item.price)) {
        pricesByStore[item.source] = {
          price: Math.round(item.price * 100) / 100,
          priceFormatted:
            item.priceFormatted || `${item.price.toFixed(2).replace('.', ',')} €`,
          unitPrice: item.unitPrice || null,
          updatedAt: item.fetchedAt || Date.now(),
        };
      }

      allFormatted.push({
        id: `online_${item.source}_${item.externalId || idx}_${Date.now()}`,
        barcode: item.barcode || null,
        name: item.name,
        brand: item.brand || null,
        image: item.image || null,
        unit: 'p',
        categoriesTags: Array.isArray(item.categoriesTags) ? item.categoriesTags : [],
        source: item.source,
        price: item.price ?? null,
        priceFormatted: item.priceFormatted || null,
        unitPrice: item.unitPrice || null,
        packaging: item.packaging || null,
        nutriscore: item.nutriscore || null,
        pricesByStore,
        priceHistory: mergePriceHistory([], pricesByStore),
        rawProduct: item.rawProduct || null,
        _isOnlineResult: true,
      });
    });
  });

  return allFormatted;
}