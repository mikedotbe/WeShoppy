import { DEFAULT_CATEGORIES, GENERIC_IMAGES } from '../constants/categories';

export function getGenericImageUrl(productName = '') {
  const lower = productName.toLowerCase();
  const match = GENERIC_IMAGES.find((entry) =>
    entry.words.some((w) => lower.includes(w))
  );
  return match ? match.imageUrl : null;
}

export async function fetchGenericProductImage(productName) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    const url = `https://fr.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      productName
    )}&search_simple=1&action=process&json=1&page_size=3&fields=image_front_small_url,product_name_fr`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    const json = await res.json();

    if (Array.isArray(json.products)) {
      const withImg = json.products.find((p) => p.image_front_small_url);
      if (withImg) return withImg.image_front_small_url;
    }
  } catch (err) {
    // Hors-ligne ou délai dépassé
  }
  return null;
}

export function detectCategory(productName = '', categoriesList = DEFAULT_CATEGORIES, apiTags = []) {
  const haystack = `${productName} ${apiTags.join(' ')}`.toLowerCase();

  if (haystack.includes('beverages') || haystack.includes('boissons') || haystack.includes('waters')) {
    return 'Boissons';
  }
  if (haystack.includes('fruits-and-vegetables') || haystack.includes('fruits') || haystack.includes('vegetables')) {
    return 'Fruits & Légumes';
  }
  if (haystack.includes('dairies') || haystack.includes('cheeses') || haystack.includes('milks') || haystack.includes('yogurts')) {
    return 'Frais & Crémerie';
  }
  if (haystack.includes('fishes') || haystack.includes('seafood')) {
    return 'Poissons';
  }
  if (haystack.includes('charcuterie') || haystack.includes('deli-meats') || haystack.includes('hams') || haystack.includes('sausages')) {
    return 'Charcuterie';
  }
  if (haystack.includes('meats')) {
    return 'Viandes';
  }
  if (haystack.includes('breads') || haystack.includes('bakery')) {
    return 'Boulangerie';
  }

  for (const cat of categoriesList) {
    if (Array.isArray(cat.words) && cat.words.some((w) => haystack.includes(w.toLowerCase()))) {
      return cat.id;
    }
  }
  return 'Autres';
}