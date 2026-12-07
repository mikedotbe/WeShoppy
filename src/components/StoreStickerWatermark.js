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

function extractDominantColor(children) {
  let found = null;
  React.Children.forEach(children, (child) => {
    if (found || !React.isValidElement(child)) return;
    if (NON_DRAWABLE_TYPES.has(child.type)) return;

    const fill = child.props?.fill;
    if (typeof fill === 'string') {
      const normalized = fill.trim().toLowerCase();
      if (normalized && !NEUTRAL_COLORS.has(normalized) && !normalized.startsWith('url(')) {
        found = fill.trim();
        return;
      }
    }

    if (child.props?.children) {
      found = extractDominantColor(child.props.children);
    }
  });
  return found;
}

const colorCache = {};

export function getStoreSvgColor(storeId) {
  if (!storeId) return null;
  const normalizedId = String(storeId).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normalizedId in colorCache) return colorCache[normalizedId];

  const LogoComponent = STORE_SVGS[normalizedId];
  if (!LogoComponent) {
    colorCache[normalizedId] = null;
    return null;
  }

  const svgElement = getSvgElement(LogoComponent);
  const color = React.isValidElement(svgElement)
    ? extractDominantColor(svgElement.props.children)
    : null;

  colorCache[normalizedId] = color;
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
  layout = DEFAULT_STICKER_LAYOUT,
}) {
  if (!storeId || layout === STICKER_LAYOUTS.HIDDEN) return null;

  const isRight = layout === STICKER_LAYOUTS.RIGHT;
  const wrapperStyle = isRight ? styles.wrapperRight : styles.wrapperCenter;
  const stickerStyle = isRight ? styles.stickerRight : styles.stickerCenter;

  const normalizedId = String(storeId).toLowerCase().replace(/[^a-z0-9]/g, '');
  const store = getStoreById(storeId);
  const scale = store?.stickerScale || 1;
  const stickerTransform = { transform: [{ rotate: '-10deg' }, { scale }] };

  const LogoComponent = STORE_SVGS[normalizedId];

  if (LogoComponent) {
    return (
      <View style={wrapperStyle} pointerEvents="none">
        <View style={[stickerStyle, stickerTransform]}>
          <AutoStickerSvg LogoComponent={LogoComponent} />
        </View>
      </View>
    );
  }

  // Repli monogramme si le .svg n'existe pas encore dans assets/logos/
  const bg = store?.secondaryColor || '#1E293B';
  const label = (store?.shortLabel || storeId.slice(0, 2)).toUpperCase();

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