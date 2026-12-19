import { getLocales } from 'expo-localization';
import en from './en';
import fr from './fr';
import nl from './nl';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'nl', label: 'Nederlands' },
];

export const TRANSLATIONS = {
  en,
  fr,
  nl,
};

export function detectDeviceLanguage() {
  try {
    const locales = getLocales();
    const langCode = locales?.[0]?.languageCode?.toLowerCase();
    if (langCode === 'fr') return 'fr';
    if (langCode === 'nl') return 'nl';
  } catch (err) {}
  return 'en';
}

export function t(lang = 'en', key, params = {}) {
  const raw = TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;
  return Object.entries(params).reduce(
    (acc, [paramKey, paramValue]) =>
      acc.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramValue ?? '')),
    raw
  );
}

export function getAllCategoryWords(categoryId) {
  if (!categoryId) return [];
  return Object.values(TRANSLATIONS).flatMap((dict) =>
    Array.isArray(dict?.categoryWords?.[categoryId])
      ? dict.categoryWords[categoryId]
      : []
  );
}

export function getAllIngredientWords() {
  const entries = [];
  for (const dict of Object.values(TRANSLATIONS)) {
    const map = dict?.ingredientWords;
    if (!map || typeof map !== 'object') continue;
    for (const [ingredient, words] of Object.entries(map)) {
      if (!Array.isArray(words)) continue;
      for (const kw of words) {
        if (kw) entries.push({ ingredient, kw });
      }
    }
  }
  return entries;
}