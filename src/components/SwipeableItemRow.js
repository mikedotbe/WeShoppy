import React, { useRef, useEffect } from 'react';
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
import { getCategoryLabel } from '../constants/categories';
import { getUnitConfig, roundQuantity } from '../constants/units';
import { t } from '../i18n/translations';

const ACTION_WIDTH = 88;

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
  const hasTag = !!(item.tag && item.tag.trim());
  const resolvedColor = tagColor || recipientColor;
  const badgeBg = resolvedColor || (hasTag ? '#4338CA' : '#0F172A');
  const badgeTextColor = getContrastTextColor(badgeBg);

  const numberPart = isPartial ? `${picked}/${qty}` : `${qty}`;
  const showUnit = !(unit === 'p' && qty === 1 && !isPartial);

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
              if (!openDirection.current && qty > unitCfg.step) {
                onPartialPress(item);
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
          {displayImage ? (
            <Image source={{ uri: displayImage }} style={styles.productImage} />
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
              numberOfLines={1}
            >
              {item.name}
            </Text>

            {!!item.note && (
              <Text style={styles.itemNoteText} numberOfLines={1}>
                « {item.note} »
              </Text>
            )}

            <View style={styles.metaRow}>
              <Text style={styles.itemCategoryLink} numberOfLines={1}>
                {getCategoryLabel(item.category || 'Autres', language)}
              </Text>
              <Ionicons name="pencil-outline" size={11} color="#94A3B8" />
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.qtyContainer}>
          <TouchableOpacity
            style={[styles.qtyBtnLarge, !canDecrease && styles.qtyBtnDisabled]}
            activeOpacity={0.6}
            onPress={() => onChangeQty(item, -1)}
          >
            <Ionicons name="remove" size={18} color={canDecrease ? '#0F172A' : '#CBD5E1'} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.qtyValueBox,
              qty > unitCfg.step && styles.qtyValueBoxInteractive,
            ]}
            activeOpacity={qty > unitCfg.step ? 0.6 : 1}
            onPress={() => {
              if (qty > unitCfg.step) {
                onPartialPress(item);
              }
            }}
          >
            <View style={styles.qtyInlineRow}>
              <Text
                style={[
                  styles.qtyTextLarge,
                  isPartial && { fontSize: 13 },
                  isComplete && { color: '#059669' },
                  isPartial && { color: '#D97706' },
                ]}
                numberOfLines={1}
              >
                {numberPart}
              </Text>
              {showUnit && (
                <Text
                  style={[
                    styles.unitTextSmall,
                    isComplete && { color: '#059669' },
                    isPartial && { color: '#D97706' },
                  ]}
                  numberOfLines={1}
                >
                  {unit}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.qtyBtnLarge}
            activeOpacity={0.6}
            onPress={() => onChangeQty(item, 1)}
          >
            <Ionicons name="add" size={18} color="#0F172A" />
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
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  topTagPill: {
    maxWidth: 58,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 2,
  },
  topTagText: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  checkTouchArea: { padding: 4 },
  itemCenterZone: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
    paddingRight: 6,
  },
  productImage: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    padding: 3,
    resizeMode: 'contain',
  },
  placeholderImage: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  itemTextChecked: { textDecorationLine: 'line-through', color: '#065F46' },
  itemNoteText: {
    fontSize: 11,
    fontStyle: 'italic',
    color: '#4338CA',
    marginTop: 1,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  itemCategoryLink: { fontSize: 11, color: '#64748B' },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  qtyBtnLarge: {
    width: 32,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 1,
  },
  qtyBtnDisabled: { backgroundColor: '#F8FAFC', elevation: 0 },
  qtyValueBox: {
    minWidth: 44,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  qtyValueBoxInteractive: {
    borderBottomWidth: 1.5,
    borderBottomColor: '#CBD5E1',
  },
  qtyInlineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  qtyTextLarge: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  unitTextSmall: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
});