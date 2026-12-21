// Gestion saisonnière des visuels festifs WeShoppy
// Actif automatiquement du 1er décembre au 6 janvier inclus.
// Passer à `true` ou `false` pour forcer l'état hors période.
export const SEASONAL_CHRISTMAS_OVERRIDE = null;

export const CHRISTMAS_STICKER_VARIANTS = {
  mint: require('../../assets/weshoppy-christmas-mint.png'),
  outline: require('../../assets/weshoppy-christmas-outline.png'),
  pale: require('../../assets/weshoppy-christmas-pale.png'),
  dark: require('../../assets/weshoppy-christmas-dark.png'),
};

export const CHRISTMAS_STICKER_SOURCE = CHRISTMAS_STICKER_VARIANTS.mint;

export function isChristmasSeason(date = new Date()) {
  if (typeof SEASONAL_CHRISTMAS_OVERRIDE === 'boolean') {
    return SEASONAL_CHRISTMAS_OVERRIDE;
  }
  const month = date.getMonth(); // 0 = janvier, 11 = décembre
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}
