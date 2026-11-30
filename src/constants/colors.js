export const PERSON_COLOR_OPTIONS = [
  { label: 'Ardoise (défaut Moi)', hex: '#0F172A' },
  { label: 'Indigo', hex: '#4338CA' },
  { label: 'Bleu océan', hex: '#0284C7' },
  { label: 'Sarcelle', hex: '#0D9488' },
  { label: 'Vert forêt', hex: '#16A34A' },
  { label: 'Jaune ocre', hex: '#CA8A04' },
  { label: 'Orange vif', hex: '#EA580C' },
  { label: 'Rouge rubis', hex: '#DC2626' },
  { label: 'Rose framboise', hex: '#DB2777' },
  { label: 'Violet', hex: '#7C3AED' },
  { label: 'Gris clair', hex: '#CBD5E1' },
];

export const PERSON_COLORS = PERSON_COLOR_OPTIONS.map((c) => c.hex);

export function getColorLabel(hexColor) {
  if (!hexColor) return 'Choisir une couleur';
  const found = PERSON_COLOR_OPTIONS.find(
    (c) => c.hex.toLowerCase() === hexColor.toLowerCase()
  );
  return found ? found.label : hexColor;
}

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