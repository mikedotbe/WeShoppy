import React, { useState, useEffect } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { getStoreById, getStoreLogoUrl } from '../constants/stores';
import { getContrastTextColor } from '../constants/colors';
import { getStoreSvgComponent } from './StoreStickerWatermark';

// Scanne automatiquement les icônes carrées locales dans assets/icons/ (PNG/JPG/WEBP/SVG)
// Séparé volontairement de assets/logos/ (logos grand format réservés aux stickers des cartes de fidélité)
const iconContext = require.context(
  '../../assets/icons',
  false,
  /\.(png|jpe?g|webp|svg)$/i
);

const STORE_ICON_SVGS = {};
const STORE_ICON_IMAGES = {};

iconContext.keys().forEach((filePath) => {
  const isSvg = /\.svg$/i.test(filePath);
  const key = filePath
    .replace(/^\.\//, '')
    .replace(/\.(png|jpe?g|webp|svg)$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const mod = iconContext(filePath);
  if (isSvg) {
    STORE_ICON_SVGS[key] = mod.default || mod;
  } else {
    STORE_ICON_IMAGES[key] = mod.default || mod;
  }
});

const ICON_ALIASES = {
  carrefourfr: 'carrefour',
  albertheijn: 'ah',
  eleclerc: 'leclerc',
  maisonsdumonde: 'maisondu',
};

function resolveLocalIcon(storeId) {
  if (!storeId) return null;
  const normalized = String(storeId).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized) return null;

  const candidates = [normalized];
  if (ICON_ALIASES[normalized]) candidates.push(ICON_ALIASES[normalized]);

  for (const key of candidates) {
    if (STORE_ICON_SVGS[key]) return { type: 'svg', asset: STORE_ICON_SVGS[key] };
    if (STORE_ICON_IMAGES[key]) return { type: 'image', asset: STORE_ICON_IMAGES[key] };
  }
  return null;
}

function buildShortLabel(rawName, storeId) {
  const candidate = String(rawName || storeId || '')
    .replace(/^custom[_-]?/i, '')
    .trim();
  if (!candidate) return '?';
  const words = candidate.split(/[\s\-_/]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return candidate.slice(0, 2).toUpperCase();
}

export default function StoreLogo({
  storeId,
  size = 24,
  fallbackName = '',
  fallbackColor = null,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const cleanStoreId =
    typeof storeId === 'string' ? storeId.trim() : String(storeId || '').trim();

  const store =
    getStoreById(cleanStoreId) ||
    (cleanStoreId.toLowerCase() === 'carrefour_fr'
      ? getStoreById('carrefour')
      : null);

  useEffect(() => {
    setImgFailed(false);
  }, [cleanStoreId]);

  if (!cleanStoreId) return null;

  const localIcon = resolveLocalIcon(cleanStoreId);
  const SvgLogoFallback = getStoreSvgComponent(cleanStoreId);
  const innerSize = Math.round(size * 0.74);

  // 1. Icône locale dédiée dans assets/icons/ (instantanée, lisible en petit format, 100 % hors-ligne)
  if (localIcon) {
    if (localIcon.type === 'svg') {
      const IconSvg = localIcon.asset;
      return (
        <View
          style={[
            styles.badge,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#FFFFFF',
            },
          ]}
        >
          <IconSvg width={innerSize} height={innerSize} />
        </View>
      );
    }

    return (
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#FFFFFF',
          },
        ]}
      >
        <Image
          source={localIcon.asset}
          style={{
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          }}
          resizeMode="contain"
        />
      </View>
    );
  }

  // Enseigne personnalisée ("Autre") ou non encore référencée dans KNOWN_STORES
  if (!store) {
    if (SvgLogoFallback) {
      const svgInner = Math.round(size * 0.72);
      return (
        <View
          style={[
            styles.badge,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#FFFFFF',
            },
          ]}
        >
          <SvgLogoFallback width={svgInner} height={svgInner} />
        </View>
      );
    }
    if (!fallbackName && !fallbackColor) return null;
    const bgColor = fallbackColor || '#113127';
    const initials = buildShortLabel(fallbackName, cleanStoreId);
    return (
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: bgColor,
          },
        ]}
      >
        <Text
          style={[
            styles.fallbackText,
            {
              fontSize: Math.max(9, size * 0.4),
              color: getContrastTextColor(bgColor),
            },
          ]}
        >
          {initials}
        </Text>
      </View>
    );
  }

  // 2. Repli en ligne (favicon Google S2) si aucune icône locale n'existe encore dans assets/icons/
  // 3. Repli hors-ligne sur le SVG grand format (assets/logos/), puis initiales colorées
  const logoUrl = getStoreLogoUrl(store);
  const useFavicon = Boolean(logoUrl && !imgFailed);
  const useSvgFallback = !useFavicon && Boolean(SvgLogoFallback);
  const badgeColor = store.color || fallbackColor || '#113127';
  const labelText =
    store.shortLabel || buildShortLabel(store.name || fallbackName, cleanStoreId);
  const svgInnerSize = Math.round(size * 0.72);

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: useFavicon || useSvgFallback ? '#FFFFFF' : badgeColor,
        },
      ]}
    >
      {useFavicon ? (
        <Image
          source={{ uri: logoUrl }}
          style={{
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          }}
          resizeMode="contain"
          onError={() => setImgFailed(true)}
        />
      ) : useSvgFallback ? (
        <SvgLogoFallback width={svgInnerSize} height={svgInnerSize} />
      ) : (
        <Text
          style={[
            styles.fallbackText,
            {
              fontSize: Math.max(9, size * 0.4),
              color: getContrastTextColor(badgeColor),
            },
          ]}
        >
          {labelText}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
  },
  fallbackText: {
    fontWeight: 'bold',
  },
});
