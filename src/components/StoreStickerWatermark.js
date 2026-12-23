/**
 * StoreStickerWatermark
 * ---------------------
 * Affiche un logo SVG façon "sticker" (contour blanc automatique) sur les cartes de fidélité.
 * Scanne automatiquement les fichiers `.svg` dans `assets/logos/` et fournit `getStoreSvgColor(storeId)`
 * comme couleur de secours si `color` est absent dans `stores.js`.
 *
 * Paramètres réglables manuellement dans ce fichier :
 * - `DEFAULT_STICKER_LAYOUT` : mode d'affichage par défaut (`'right'` | `'center'` | `'hidden'`).
 *   (Peut être surchargé via la prop `layout` depuis un écran parent / futur menu paramètres.)
 * - `STICKER_BORDER_RATIO`   : épaisseur du contour blanc en proportion du SVG (ex: `0.08` à `0.14`, défaut `0.1`).
 * - `stickerTransform`       : angle d'inclinaison du sticker (`rotate: '-10deg'`).
 * - `styles.wrapperRight`    : décalage par rapport au bord droit (`paddingRight: 4`).
 * - `styles.stickerRight`    : dimensions et opacité en mode droite (`width: 135`, `height: 135`, `opacity: 0.7`).
 * - `styles.wrapperCenter`   : espace sous le logo en mode centré (`marginBottom: 10`).
 * - `styles.stickerCenter`   : dimensions et opacité en mode centré (`width: 132`, `height: 82`, `opacity: 0.9`).
 *
 * Paramètre réglable par magasin dans `src/constants/stores.js` :
 * - `stickerScale`           : multiplicateur de taille individuel (ex: `1.3` = +30 %, `0.8` = -20 %, défaut `1`).
 */

import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  G,
  Circle,
  Defs,
  ClipPath,
  Mask,
  LinearGradient,
  RadialGradient,
  Pattern,
  Text as SvgText,
} from 'react-native-svg';
import { getStoreById } from '../constants/stores';

export const STICKER_LAYOUTS = {
  RIGHT: 'right',
  CENTER: 'center',
  HIDDEN: 'hidden',
};

// Flag de test : 'right', 'center' ou 'hidden'
export const DEFAULT_STICKER_LAYOUT = STICKER_LAYOUTS.RIGHT;

// Scanne automatiquement tous les .svg déposés dans assets/logos/
const logoContext = require.context('../../assets/logos', false, /\.svg$/i);

const STORE_SVGS = {};
logoContext.keys().forEach((filePath) => {
  const key = filePath
    .replace(/^\.\//, '')
    .replace(/\.svg$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const mod = logoContext(filePath);
  STORE_SVGS[key] = mod.default || mod;
});

// Alias explicites entre certains storeId et le nom normalisé du fichier SVG dans assets/logos/
const STORE_SVG_ALIASES = {
  carrefourbe: 'carrefour',
  carrefourfr: 'carrefour',
  ah: 'albertheijn',
  leclerc: 'eleclerc',
  maisondu: 'maisonsdumonde',
};

function resolveSvgKey(storeId) {
  if (!storeId) return '';
  const normalized = String(storeId).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized) return '';
  if (STORE_SVGS[normalized]) return normalized;
  return STORE_SVG_ALIASES[normalized] || normalized;
}

export function getStoreSvgComponent(storeId) {
  const resolvedKey = resolveSvgKey(storeId);
  return resolvedKey ? STORE_SVGS[resolvedKey] || null : null;
}

function buildFallbackMonogram(rawLabel, storeId) {
  const candidate = String(rawLabel || storeId || '')
    .replace(/^custom[_-]?/i, '')
    .trim();
  if (!candidate) return '★';
  const words = candidate.split(/[\s\-_/]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return candidate.slice(0, 2).toUpperCase();
}

// Épaisseur du contour blanc en proportion de la taille du SVG (0.08 à 0.14)
const STICKER_BORDER_RATIO = 0.1;

// Éléments techniques à ne pas transformer en contour blanc
const NON_DRAWABLE_TYPES = new Set([
  Defs,
  ClipPath,
  Mask,
  LinearGradient,
  RadialGradient,
  Pattern,
]);

const NEUTRAL_COLORS = new Set([
  'none',
  'transparent',
  'currentcolor',
  '#fff',
  '#ffffff',
  'white',
  '#000',
  '#000000',
  'black',
]);

function getSvgElement(Comp) {
  if (typeof Comp === 'function') return Comp({});
  if (Comp && typeof Comp.type === 'function') return Comp.type({});
  if (Comp && typeof Comp.render === 'function') return Comp.render({}, null);
  return null;
}

function parseViewBox(props = {}) {
  if (props.viewBox) {
    const nums = String(props.viewBox)
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (nums.length === 4 && nums.every((n) => !Number.isNaN(n))) {
      return nums;
    }
  }
  const w = parseFloat(props.width) || 100;
  const h = parseFloat(props.height) || 100;
  return [0, 0, w, h];
}

// Compense l'échelle si un groupe <G> contient un transform="scale(...)" ou matrix(...)
function getTransformScale(transform) {
  if (!transform) return 1;
  const str = String(transform);
  const scaleMatch = str.match(/scale\(\s*([+-]?[\d.]+)/i);
  if (scaleMatch) {
    const s = Math.abs(parseFloat(scaleMatch[1]));
    if (s > 0) return s;
  }
  const matrixMatch = str.match(/matrix\(\s*([+-]?[\d.]+)[\s,]+([+-]?[\d.]+)/i);
  if (matrixMatch) {
    const a = parseFloat(matrixMatch[1]);
    const b = parseFloat(matrixMatch[2]);
    const s = Math.hypot(a, b);
    if (s > 0) return s;
  }
  return 1;
}

function buildWhiteOutline(children, strokeWidth) {
  return React.Children.map(children, (child) => {
    if (!React.isValidElement(child)) return null;
    if (NON_DRAWABLE_TYPES.has(child.type)) return null;

    const props = child.props || {};
    const localScale = getTransformScale(props.transform);
    const adjustedStroke = strokeWidth / localScale;

    if (child.type === G) {
      return React.cloneElement(
        child,
        {
          fill: props.fill === 'none' ? 'none' : '#FFFFFF',
          stroke: '#FFFFFF',
          strokeWidth: adjustedStroke,
          strokeLinejoin: 'round',
          strokeLinecap: 'round',
          opacity: 1,
        },
        buildWhiteOutline(props.children, adjustedStroke)
      );
    }

    return React.cloneElement(child, {
      fill: props.fill === 'none' ? 'none' : '#FFFFFF',
      stroke: '#FFFFFF',
      strokeWidth: adjustedStroke,
      strokeLinejoin: 'round',
      strokeLinecap: 'round',
      opacity: 1,
      fillOpacity: 1,
      strokeOpacity: 1,
    });
  });
}

function parseHexColor(raw) {
  if (typeof raw !== 'string') return null;
  let s = raw.trim().toLowerCase();
  if (!s || NEUTRAL_COLORS.has(s) || s.startsWith('url(')) return null;
  if (/^#[0-9a-f]{3}$/.test(s)) {
    s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  if (!/^#[0-9a-f]{6}$/.test(s)) return null;
  const r = parseInt(s.slice(1, 3), 16) / 255;
  const g = parseInt(s.slice(3, 5), 16) / 255;
  const b = parseInt(s.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { hex: s, sat, l };
}

function collectChromaticFills(children, counts, meta) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (NON_DRAWABLE_TYPES.has(child.type)) return;

    const parsed = parseHexColor(child.props?.fill);
    if (parsed && parsed.l <= 0.85 && parsed.l >= 0.13 && parsed.sat >= 0.22) {
      counts[parsed.hex] = (counts[parsed.hex] || 0) + 1;
      if (!meta[parsed.hex]) {
        meta[parsed.hex] = parsed;
      }
    }

    if (child.props?.children) {
      collectChromaticFills(child.props.children, counts, meta);
    }
  });
}

function extractDominantColor(svgElement) {
  const counts = {};
  const meta = {};

  const rootParsed = parseHexColor(svgElement?.props?.fill);
  if (
    rootParsed &&
    rootParsed.l <= 0.85 &&
    rootParsed.l >= 0.13 &&
    rootParsed.sat >= 0.22
  ) {
    counts[rootParsed.hex] = (counts[rootParsed.hex] || 0) + 1;
    meta[rootParsed.hex] = rootParsed;
  }

  collectChromaticFills(svgElement?.props?.children, counts, meta);

  let bestHex = null;
  let bestCount = -1;
  Object.keys(counts).forEach((hex) => {
    const count = counts[hex];
    if (count > bestCount) {
      bestCount = count;
      bestHex = hex;
    }
  });
  return bestHex;
}

const colorCache = {};

export function getStoreSvgColor(storeId) {
  if (!storeId) return null;
  const resolvedKey = resolveSvgKey(storeId);
  if (!resolvedKey) return null;
  if (resolvedKey in colorCache) return colorCache[resolvedKey];

  const LogoComponent = STORE_SVGS[resolvedKey];
  if (!LogoComponent) {
    colorCache[resolvedKey] = null;
    return null;
  }

  const svgElement = getSvgElement(LogoComponent);
  const color = React.isValidElement(svgElement)
    ? extractDominantColor(svgElement)
    : null;

  colorCache[resolvedKey] = color;
  return color;
}

function AutoStickerSvg({ LogoComponent }) {
  const stickerElement = useMemo(() => {
    const svgElement = getSvgElement(LogoComponent);
    if (!React.isValidElement(svgElement)) return null;

    const [minX, minY, vbW, vbH] = parseViewBox(svgElement.props);
    const strokeWidth = Math.max(vbW, vbH) * STICKER_BORDER_RATIO;
    const pad = strokeWidth * 0.75;
    const expandedViewBox = `${minX - pad} ${minY - pad} ${vbW + pad * 2} ${vbH + pad * 2}`;

    const outlineLayer = buildWhiteOutline(svgElement.props.children, strokeWidth);

    return React.cloneElement(
      svgElement,
      {
        width: '100%',
        height: '100%',
        viewBox: expandedViewBox,
      },
      <G key="sticker-outline">{outlineLayer}</G>,
      svgElement.props.children
    );
  }, [LogoComponent]);

  return stickerElement;
}

export default function StoreStickerWatermark({
  storeId,
  fallbackLabel = '',
  layout = DEFAULT_STICKER_LAYOUT,
}) {
  if (!storeId || layout === STICKER_LAYOUTS.HIDDEN) return null;

  const isRight = layout === STICKER_LAYOUTS.RIGHT;
  const wrapperStyle = isRight ? styles.wrapperRight : styles.wrapperCenter;
  const stickerStyle = isRight ? styles.stickerRight : styles.stickerCenter;

  const resolvedKey = resolveSvgKey(storeId);
  const store = getStoreById(storeId);
  const scale = store?.stickerScale || 1;
  const stickerTransform = { transform: [{ rotate: '-10deg' }, { scale }] };

  const LogoComponent = resolvedKey ? STORE_SVGS[resolvedKey] : null;

  if (LogoComponent) {
    return (
      <View style={wrapperStyle} pointerEvents="none">
        <View style={[stickerStyle, stickerTransform]}>
          <AutoStickerSvg LogoComponent={LogoComponent} />
        </View>
      </View>
    );
  }

  // Repli monogramme sûr si le .svg n'existe pas (enseignes sans SVG ou cartes "Autre")
  const bg = store?.secondaryColor || store?.color || '#1E293B';
  const label = (
    store?.shortLabel || buildFallbackMonogram(fallbackLabel || store?.name, storeId)
  )
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={wrapperStyle} pointerEvents="none">
      <View style={[stickerStyle, stickerTransform]}>
        <Svg width={96} height={96} viewBox="-12 -12 144 144">
          <G
            stroke="#FFFFFF"
            strokeWidth={14}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="#FFFFFF"
          >
            <Circle cx="60" cy="60" r="42" />
          </G>
          <G>
            <Circle cx="60" cy="60" r="42" fill={bg} />
            <SvgText
              x="60"
              y="72"
              fill="#FFFFFF"
              fontSize="34"
              fontWeight="900"
              textAnchor="middle"
              letterSpacing="1"
            >
              {label}
            </SvgText>
          </G>
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Mode "droite" : en arrière-plan derrière le bouton Afficher
  wrapperRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 4,
    zIndex: 0,
  },
  stickerRight: {
    width: 135,
    height: 135,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.7,
  },

  // Mode "centré" : en haut de la carte, au-dessus du texte et du bouton
  wrapperCenter: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  stickerCenter: {
    width: 132,
    height: 82,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.9,
  },
});