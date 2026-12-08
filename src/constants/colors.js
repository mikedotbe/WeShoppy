export const TAG_COLOR_OPTIONS = [
  {
    labels: { en: 'Slate (Me default)', fr: 'Ardoise (défaut Moi)', nl: 'Leisteen (standaard Ik)' },
    hex: '#0F172A',
  },
  {
    labels: { en: 'Indigo', fr: 'Indigo', nl: 'Indigo' },
    hex: '#4338CA',
  },
  {
    labels: { en: 'Ocean Blue', fr: 'Bleu océan', nl: 'Oceaanblauw' },
    hex: '#0284C7',
  },
  {
    labels: { en: 'Teal', fr: 'Sarcelle', nl: 'Blauwgroen' },
    hex: '#0D9488',
  },
  {
    labels: { en: 'Forest Green', fr: 'Vert forêt', nl: 'Bosgroen' },
    hex: '#16A34A',
  },
  {
    labels: { en: 'Ochre Yellow', fr: 'Jaune ocre', nl: 'Okergeel' },
    hex: '#CA8A04',
  },
  {
    labels: { en: 'Bright Orange', fr: 'Orange vif', nl: 'Fel oranje' },
    hex: '#EA580C',
  },
  {
    labels: { en: 'Ruby Red', fr: 'Rouge rubis', nl: 'Robijnrood' },
    hex: '#DC2626',
  },
  {
    labels: { en: 'Raspberry Pink', fr: 'Rose framboise', nl: 'Frambozenroze' },
    hex: '#DB2777',
  },
  {
    labels: { en: 'Violet', fr: 'Violet', nl: 'Paars' },
    hex: '#7C3AED',
  },
  {
    labels: { en: 'Light Gray', fr: 'Gris clair', nl: 'Lichtgrijs' },
    hex: '#CBD5E1',
  },
];

export const TAG_COLORS = TAG_COLOR_OPTIONS.map((c) => c.hex);

// Temporary aliases for backwards compatibility during refactor
export const PERSON_COLOR_OPTIONS = TAG_COLOR_OPTIONS;
export const PERSON_COLORS = TAG_COLORS;

export const LIST_COLOR_OPTIONS = [
  // Ligne 1 : Neutres & tons chauds (8 couleurs)
  {
    labels: { en: 'Slate Night (default)', fr: 'Ardoise nuit (défaut)', nl: 'Leisteennacht (standaard)' },
    hex: '#0F172A',
  },
  {
    labels: { en: 'Steel Gray', fr: 'Gris acier', nl: 'Staalgrijs' },
    hex: '#475569',
  },
  {
    labels: { en: 'Coffee Brown', fr: 'Brun café', nl: 'Koffiebruin' },
    hex: '#78350F',
  },
  {
    labels: { en: 'Burgundy', fr: 'Rouge bordeaux', nl: 'Bordeauxrood' },
    hex: '#991B1B',
  },
  {
    labels: { en: 'Ruby Red', fr: 'Rouge vif', nl: 'Robijnrood' },
    hex: '#DC2626',
  },
  {
    labels: { en: 'Bright Orange', fr: 'Orange', nl: 'Fel oranje' },
    hex: '#EA580C',
  },
  {
    labels: { en: 'Amber', fr: 'Ambre', nl: 'Amber' },
    hex: '#D97706',
  },
  {
    labels: { en: 'Ochre Yellow', fr: 'Jaune ocre', nl: 'Okergeel' },
    hex: '#CA8A04',
  },

  // Ligne 2 : Verts, bleus, violets & roses (8 couleurs bien espacées)
  {
    labels: { en: 'Olive Green', fr: 'Vert olive', nl: 'Olijfgroen' },
    hex: '#4D7C0F',
  },
  {
    labels: { en: 'Emerald Green', fr: 'Vert émeraude', nl: 'Smaragdgroen' },
    hex: '#059669',
  },
  {
    labels: { en: 'Teal', fr: 'Sarcelle', nl: 'Blauwgroen' },
    hex: '#0D9488',
  },
  {
    labels: { en: 'Ocean Blue', fr: 'Bleu azur', nl: 'Oceaanblauw' },
    hex: '#0284C7',
  },
  {
    labels: { en: 'Royal Blue', fr: 'Bleu royal', nl: 'Koningsblauw' },
    hex: '#1D4ED8',
  },
  {
    labels: { en: 'Indigo', fr: 'Indigo', nl: 'Indigo' },
    hex: '#4338CA',
  },
  {
    labels: { en: 'Violet', fr: 'Violet', nl: 'Paars' },
    hex: '#7C3AED',
  },
  {
    labels: { en: 'Raspberry Pink', fr: 'Rose magenta', nl: 'Frambozenroze' },
    hex: '#DB2777',
  },
];

export const LIST_COLORS = LIST_COLOR_OPTIONS.map((c) => c.hex);

export function getColorLabel(hexColor, lang = 'en') {
  const fallbackByLang = {
    en: 'Choose a color',
    fr: 'Choisir une couleur',
    nl: 'Kies een kleur',
  };
  if (!hexColor) return fallbackByLang[lang] || fallbackByLang.en;

  const allOptions = [...TAG_COLOR_OPTIONS, ...LIST_COLOR_OPTIONS];
  const found = allOptions.find(
    (c) => c.hex.toLowerCase() === hexColor.toLowerCase()
  );
  if (!found) return hexColor;
  return found.labels?.[lang] || found.labels?.en || hexColor;
}

export const getTagColorLabel = getColorLabel;

export function getContrastTextColor(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return '#FFFFFF';
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';

  const r = parseInt(clean.substr(0, 2), 16);
  const g = parseInt(clean.substr(2, 2), 16);
  const b = parseInt(clean.substr(4, 2), 16);

  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 145 ? '#0F172A' : '#FFFFFF';
}