import React from 'react';
import { Image } from 'react-native';
import {
  CHRISTMAS_STICKER_VARIANTS,
  isChristmasSeason,
} from '../utils/seasonalTheme';

export default function ChristmasSticker({
  variant = 'mint',
  size = 48,
  style = null,
  forceShow = false,
}) {
  if (!forceShow && !isChristmasSeason()) return null;

  const source =
    CHRISTMAS_STICKER_VARIANTS[variant] || CHRISTMAS_STICKER_VARIANTS.mint;

  return (
    <Image
      source={source}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
    />
  );
}
