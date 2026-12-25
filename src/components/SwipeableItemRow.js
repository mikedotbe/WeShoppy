import React, { useRef, useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  Animated,
  PanResponder,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getGenericImageUrl } from '../services/productService';
import { getContrastTextColor } from '../constants/colors';
import {
  getUnitConfig,
  getUnitShortLabel,
  roundQuantity,
} from '../constants/units';
import { t } from '../i18n/translations';

const ACTION_WIDTH = 88;

const IGNORED_BRAND_RE =
  /^(?:addedby$|unknownbrand$|ajout[ée]\s+par\b|added\s+by\b|toegevoegd\s+door\b|marque\s+inconnue$|unknown\s+brand$|onbekend\s+merk$)/i;

function splitDisplayNameAndBrand(item) {
  const rawName = String(item?.name || '').trim();
  const rawBrand = String(item?.brand || '').trim();
  const realBrand =
    rawBrand && !IGNORED_BRAND_RE.test(rawBrand) ? rawBrand : null;

  // 1. Format API "Marque - Produit" (ex. "Filière Qualité Carrefour - Pommes de Terre Grenaille 1 kg")
  const dashIdx = rawName.indexOf(' - ');
  if (dashIdx >= 2 && dashIdx <= 40) {
    const left = rawName.slice(0, dashIdx).trim();
    const right = rawName.slice(dashIdx + 3).trim();
    if (left.length >= 2 && right.length >= 2) {
      return { title: right, brandLine: left };
    }
  }

  // 2. Marque connue en préfixe du nom (ex. "MINUTE MAID Orange 1L")
  if (realBrand && rawName.length > realBrand.length + 2) {
    const lowerName = rawName.toLowerCase();
    const lowerBrand = realBrand.toLowerCase();
    if (lowerName.startsWith(`${lowerBrand} `)) {
      const rest = rawName.slice(realBrand.length).replace(/^[\s\-–—:]+/, '').trim();
      if (rest.length >= 2) {
        return { title: rest, brandLine: realBrand };
      }
    }
  }

  // 3. Marque connue distincte du nom
  if (realBrand && !rawName.toLowerCase().includes(realBrand.toLowerCase())) {
    return { title: rawName, brandLine: realBrand };
  }

  return { title: rawName, brandLine: null };
}

export default function SwipeableItemRow({
  item,
  tagColor,
  recipientColor,
  language = 'en',
  canMove = false,
  onCheckPress,
  onPartialPress,
  onEditPress,
  onChangeQty,
  onDelete,
  onMove,
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const openDirection = useRef(null); // 'left' (supprimer) | 'right' (déplacer) | null
  const canMoveRef = useRef(canMove);
  const onMoveRef = useRef(onMove);

  canMoveRef.current = canMove;
  onMoveRef.current = onMove;

  const closeSwipe = () => {
    openDirection.current = null;
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    if (!canMove && openDirection.current === 'right') {
      closeSwipe();
    }
  }, [canMove]);

  const unit = item.unit || 'p';
  const unitCfg = getUnitConfig(unit);
  const qty = roundQuantity(item.quantity || unitCfg.min);
  const picked = roundQuantity(item.pickedQuantity ?? (item.checked ? qty : 0));
  const isComplete = item.checked || picked >= qty;
  const isPartial = !isComplete && picked > 0;
  const canDecrease = qty > unitCfg.min;

  const deleteActionOpacity = translateX.interpolate({
    inputRange: [-ACTION_WIDTH, -10, 0],
    outputRange: [1, 0.3, 0],
    extrapolate: 'clamp',
  });

  const moveActionOpacity = translateX.interpolate({
    inputRange: [0, 10, ACTION_WIDTH],
    outputRange: [0, 0.3, 1],
    extrapolate: 'clamp',
  });

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 12 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderMove: (_, gesture) => {
        const base =
          openDirection.current === 'left'
            ? -ACTION_WIDTH
            : openDirection.current === 'right'
            ? ACTION_WIDTH
            : 0;
        const maxRight = canMoveRef.current ? 110 : 0;
        const nextX = Math.min(maxRight, Math.max(-110, base + gesture.dx));
        translateX.setValue(nextX);
      },
      onPanResponderRelease: (_, gesture) => {
        const base =
          openDirection.current === 'left'
            ? -ACTION_WIDTH
            : openDirection.current === 'right'
            ? ACTION_WIDTH
            : 0;
        const finalX = base + gesture.dx;

        if (finalX < -45) {
          openDirection.current = 'left';
          Animated.spring(translateX, {
            toValue: -ACTION_WIDTH,
            useNativeDriver: true,
          }).start();
        } else if (canMoveRef.current && finalX > 45) {
          openDirection.current = 'right';
          Animated.spring(translateX, {
            toValue: ACTION_WIDTH,
            useNativeDriver: true,
          }).start();
        } else {
          closeSwipe();
        }
      },
    })
  ).current;

  const displayImage = item.image || getGenericImageUrl(item.name);
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [displayImage]);

  const { title: displayTitle, brandLine } = splitDisplayNameAndBrand(item);
  const hasTag = !!(item.tag && item.tag.trim());
  const resolvedColor = tagColor || recipientColor;
  const badgeBg = resolvedColor || (hasTag ? '#4338CA' : '#0F172A');
  const badgeTextColor = getContrastTextColor(badgeBg);

  const numberPart = isPartial ? `${picked}/${qty}` : `${qty}`;
  const shortUnit = getUnitShortLabel(unit, language);
  const showUnit = !(unit === 'p' && qty === 1 && !isPartial);
  const qtyLabel = showUnit ? `${numberPart} ${shortUnit}` : numberPart;

  const rawMoveLabel = t(language, 'moveShort');
  const moveLabel =
    rawMoveLabel && rawMoveLabel !== 'moveShort'
      ? rawMoveLabel
      : language === 'nl'
      ? 'Verplaats'
      : language === 'en'
      ? 'Move'
      : 'Déplacer';

  return (
    <View style={styles.swipeWrapper}>
      {canMove && (
        <Animated.View style={[styles.swipeMoveAction, { opacity: moveActionOpacity }]}>
          <TouchableOpacity
            style={styles.swipeActionTouchable}
            onPress={() => {
              closeSwipe();
              onMoveRef.current?.(item);
            }}
          >
            <Ionicons name="swap-horizontal-outline" size={20} color="#FFFFFF" />
            <Text style={styles.swipeActionText}>{moveLabel}</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      <Animated.View style={[styles.swipeDeleteAction, { opacity: deleteActionOpacity }]}>
        <TouchableOpacity
          style={styles.swipeActionTouchable}
          onPress={() => {
            closeSwipe();
            onDelete(item.id);
          }}
        >
          <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
          <Text style={styles.swipeActionText}>{t(language, 'deleteShort')}</Text>
        </TouchableOpacity>
      </Animated.View>

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.itemCard,
          isComplete && styles.itemCardChecked,
          isPartial && styles.itemCardPartial,
          { transform: [{ translateX }] },
        ]}
      >
        <View style={styles.checkColumn}>
          <TouchableOpacity
            style={[styles.topTagPill, { backgroundColor: badgeBg }]}
            onPress={() => (openDirection.current ? closeSwipe() : onEditPress(item))}
          >
            <Text
              style={[styles.topTagText, { color: badgeTextColor }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {hasTag ? item.tag : t(language, 'me')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.checkTouchArea}
            activeOpacity={0.6}
            delayLongPress={350}
            onPress={() => (openDirection.current ? closeSwipe() : onCheckPress(item))}
            onLongPress={() => {
              if (!openDirection.current) {
                onPartialPress?.(item);
              }
            }}
          >
            <Ionicons
              name={
                isComplete
                  ? 'checkbox'
                  : isPartial
                  ? 'remove-circle'
                  : 'square-outline'
              }
              size={28}
              color={isComplete ? '#10B981' : isPartial ? '#F59E0B' : '#64748B'}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.itemCenterZone}
          activeOpacity={0.7}
          onPress={() => (openDirection.current ? closeSwipe() : onEditPress(item))}
        >
          {displayImage && !imgFailed ? (
            <Image
              source={{ uri: displayImage }}
              style={styles.productImage}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <View
              style={[
                styles.placeholderImage,
                isComplete && { backgroundColor: '#D1FAE5' },
              ]}
            >
              <Ionicons
                name={isComplete ? 'checkmark-circle-outline' : 'basket-outline'}
                size={20}
                color={isComplete ? '#059669' : '#94A3B8'}
              />
            </View>
          )}

          <View style={styles.itemInfo}>
            <Text
              style={[styles.itemName, isComplete && styles.itemTextChecked]}
              numberOfLines={isComplete ? 1 : 2}
              ellipsizeMode="tail"
            >
              {displayTitle}
            </Text>

            {!!brandLine && (
              <Text
                style={[styles.itemBrandText, isComplete && styles.itemBrandChecked]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {brandLine}
              </Text>
            )}

            {!!item.note && (
              <Text style={styles.itemNoteText} numberOfLines={1}>
                « {item.note} »
              </Text>
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.qtyGroup}>
          <TouchableOpacity
            style={[styles.qtyBtn, !canDecrease && styles.qtyBtnDisabled]}
            activeOpacity={0.6}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
            onPress={() => onChangeQty(item, -1)}
          >
            <Text
              style={[
                styles.qtyBtnText,
                !canDecrease && styles.qtyBtnTextDisabled,
              ]}
            >
              −
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.qtyValueBox}
            activeOpacity={0.6}
            hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
            onPress={() => onPartialPress?.(item)}
          >
            <Text
              style={[
                styles.qtyText,
                isPartial && { fontSize: 11 },
                isComplete && { color: '#059669' },
                isPartial && { color: '#D97706' },
              ]}
              numberOfLines={1}
            >
              {qtyLabel}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.qtyBtn}
            activeOpacity={0.6}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
            onPress={() => onChangeQty(item, 1)}
          >
            <Text style={styles.qtyBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  swipeWrapper: {
    marginBottom: 6,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    justifyContent: 'center',
  },
  swipeMoveAction: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: ACTION_WIDTH,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeDeleteAction: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: ACTION_WIDTH,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeActionTouchable: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeActionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 2,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 1,
  },
  itemCardChecked: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    elevation: 0,
  },
  itemCardPartial: {
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  checkColumn: {
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  topTagPill: {
    maxWidth: 56,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 2,
  },
  topTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  checkTouchArea: { padding: 3 },
  itemCenterZone: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 7,
    paddingRight: 5,
  },
  productImage: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    padding: 2,
    resizeMode: 'contain',
  },
  placeholderImage: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemInfo: { flex: 1, minWidth: 0 },
  itemName: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#1E293B',
  },
  itemTextChecked: { textDecorationLine: 'line-through', color: '#065F46' },
  itemBrandText: {
    fontSize: 11,
    lineHeight: 14,
    color: '#64748B',
    marginTop: 1,
  },
  itemBrandChecked: {
    color: '#047857',
    opacity: 0.75,
  },
  itemNoteText: {
    fontSize: 11,
    fontStyle: 'italic',
    color: '#4338CA',
    marginTop: 1,
  },
  qtyGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  qtyBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnDisabled: {
    backgroundColor: '#F8FAFC',
  },
  qtyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyBtnTextDisabled: {
    color: '#CBD5E1',
  },
  qtyValueBox: {
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  qtyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
});