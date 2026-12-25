import React, { useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor } from '../constants/colors';
import { getCarrefourCountry } from '../constants/stores';
import { t } from '../i18n/translations';
import { isChristmasSeason } from '../utils/seasonalTheme';
import StoreLogo from './StoreLogo';
import ChristmasSticker from './ChristmasSticker';

const DELIVERY_LABELS = {
  fr: {
    setShort: 'Passage',
    today: "Aujourd'hui",
    tomorrow: 'Demain',
    inDays: (d) => `Dans ${d} j.`,
    overdue: 'Date passée',
  },
  nl: {
    setShort: 'Levering',
    today: 'Vandaag',
    tomorrow: 'Morgen',
    inDays: (d) => `Over ${d} d.`,
    overdue: 'Datum voorbij',
  },
  en: {
    setShort: 'Delivery',
    today: 'Today',
    tomorrow: 'Tomorrow',
    inDays: (d) => `In ${d} d.`,
    overdue: 'Past date',
  },
};

function parseIsoDateLocal(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const parts = isoStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function getDaysDiffFromToday(targetDate) {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetMidnight = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate()
  );
  return Math.round(
    (targetMidnight.getTime() - todayMidnight.getTime()) / 86400000
  );
}

export default function ListHeaderBar({
  activeList,
  activeListId,
  activeListColor = '#0F172A',
  orderedLists = [],
  listColors = {},
  remainingCountByList = {},
  currentUserUid,
  isListOwner = false,
  isListAdmin = false,
  remainingCount = 0,
  checkedCount = 0,
  activeFilterLabel = null,
  showBofrostDelivery = undefined,
  nextDeliveryDate = undefined,
  canEditDeliveryDate = undefined,
  onPressDeliveryDate = null,
  hideListTabs = false,
  language = 'fr',
  onSelectList,
  onLongPressList,
  onOpenManageActiveList,
  onOpenGlobalMenu,
  onOpenNewList,
}) {
  const headerTextColor = getContrastTextColor(activeListColor);
  const isLightHeader = headerTextColor !== '#FFFFFF';
  const headerSubColor = isLightHeader
    ? 'rgba(15, 23, 42, 0.72)'
    : 'rgba(255, 255, 255, 0.75)';

  const isBofrostList =
    showBofrostDelivery !== undefined
      ? Boolean(showBofrostDelivery)
      : activeList?.storeId === 'bofrost';

  const activeCarrefourCountry = getCarrefourCountry(activeList?.storeId);

  const resolvedDeliveryDate =
    nextDeliveryDate !== undefined
      ? nextDeliveryDate
      : activeList?.nextDeliveryDate || null;

  const canEditDate =
    canEditDeliveryDate !== undefined
      ? Boolean(canEditDeliveryDate)
      : Boolean(isListAdmin);

  const interactiveDate = Boolean(canEditDate && onPressDeliveryDate);

  const resolvedLocale =
    language === 'nl' ? 'nl-BE' : language === 'en' ? 'en-BE' : 'fr-BE';
  const deliveryCopy = DELIVERY_LABELS[language] || DELIVERY_LABELS.fr;

  const deliveryDisplay = useMemo(() => {
    if (!isBofrostList) return null;
    const parsed = parseIsoDateLocal(resolvedDeliveryDate);
    if (!parsed) return null;

    const diffDays = getDaysDiffFromToday(parsed);
    const shortDate = parsed.toLocaleDateString(resolvedLocale, {
      day: 'numeric',
      month: 'short',
    });

    let countdownLabel = deliveryCopy.inDays(diffDays);
    let tone = 'upcoming';

    if (diffDays === 0) {
      countdownLabel = deliveryCopy.today;
      tone = 'imminent';
    } else if (diffDays === 1) {
      countdownLabel = deliveryCopy.tomorrow;
      tone = 'imminent';
    } else if (diffDays < 0) {
      countdownLabel = deliveryCopy.overdue;
      tone = 'overdue';
    }

    return {
      shortDate,
      countdownLabel,
      tone,
    };
  }, [isBofrostList, resolvedDeliveryDate, resolvedLocale, deliveryCopy]);

  const showDeliveryPill =
    isBofrostList && Boolean(deliveryDisplay || interactiveDate);

  const getColorForList = (listId) => (listId && listColors[listId]) || '#0F172A';

  const pillContainerToneStyle =
    deliveryDisplay?.tone === 'imminent'
      ? styles.deliveryPillImminent
      : deliveryDisplay?.tone === 'overdue'
      ? styles.deliveryPillOverdue
      : isLightHeader
      ? styles.deliveryPillOnLight
      : styles.deliveryPillOnDark;

  const pillPrimaryTextColor =
    deliveryDisplay?.tone === 'imminent'
      ? '#FFFFFF'
      : deliveryDisplay?.tone === 'overdue'
      ? '#92400E'
      : headerTextColor;

  const pillSubTextColor =
    deliveryDisplay?.tone === 'imminent'
      ? 'rgba(255, 255, 255, 0.9)'
      : deliveryDisplay?.tone === 'overdue'
      ? '#B45309'
      : headerSubColor;

  return (
    <>
      <View style={[styles.header, { backgroundColor: activeListColor }]}>
        <TouchableOpacity
          style={styles.headerTitleBlock}
          onPress={onOpenManageActiveList}
        >
          <View style={styles.headerTitleRow}>
            {!activeList?.storeId && isChristmasSeason() ? (
              <ChristmasSticker variant="outline" size={30} />
            ) : (
              <StoreLogo storeId={activeList?.storeId} size={28} />
            )}
            <Text
              style={[styles.headerTitle, { color: headerTextColor }]}
              numberOfLines={1}
            >
              {activeList?.name || 'WeShoppy'}
            </Text>
            {activeCarrefourCountry && (
              <View
                style={[
                  styles.countryHeaderPill,
                  isLightHeader
                    ? styles.countryHeaderPillOnLight
                    : styles.countryHeaderPillOnDark,
                ]}
              >
                <Text
                  style={[
                    styles.countryHeaderPillText,
                    { color: headerTextColor },
                  ]}
                >
                  {activeCarrefourCountry}
                </Text>
              </View>
            )}
            {activeList && !isListOwner && (
              <Ionicons
                name="people"
                size={18}
                color={headerTextColor === '#FFFFFF' ? '#34D399' : '#059669'}
              />
            )}
            {isListAdmin && (
              <Ionicons name="pencil" size={16} color={headerSubColor} />
            )}
          </View>
          <Text
            style={[styles.headerSubtitle, { color: headerSubColor }]}
            numberOfLines={1}
          >
            {remainingCount} {t(language, 'remaining')} • {checkedCount}{' '}
            {t(language, 'picked')}
            {activeFilterLabel ? ` (${activeFilterLabel})` : ''}
          </Text>
        </TouchableOpacity>

        {showDeliveryPill && (
          <TouchableOpacity
            activeOpacity={interactiveDate ? 0.75 : 1}
            disabled={!interactiveDate}
            onPress={onPressDeliveryDate}
            style={[
              styles.deliveryPill,
              pillContainerToneStyle,
              !deliveryDisplay && styles.deliveryPillEmpty,
            ]}
          >
            {deliveryDisplay ? (
              <>
                <View style={styles.deliveryPillTopRow}>
                  <Ionicons
                    name="calendar-outline"
                    size={13}
                    color={pillPrimaryTextColor}
                  />
                  <Text
                    style={[
                      styles.deliveryPillDateText,
                      { color: pillPrimaryTextColor },
                    ]}
                    numberOfLines={1}
                  >
                    {deliveryDisplay.shortDate}
                  </Text>
                </View>
                <View style={styles.deliveryPillBottomRow}>
                  <Text
                    style={[
                      styles.deliveryPillCountdownText,
                      { color: pillSubTextColor },
                    ]}
                    numberOfLines={1}
                  >
                    {deliveryDisplay.countdownLabel}
                  </Text>
                  {interactiveDate && (
                    <Ionicons
                      name="pencil"
                      size={10}
                      color={pillSubTextColor}
                    />
                  )}
                </View>
              </>
            ) : (
              <View style={styles.deliveryPillTopRow}>
                <Ionicons
                  name="calendar-outline"
                  size={14}
                  color={headerTextColor}
                />
                <Text
                  style={[
                    styles.deliveryPillPromptText,
                    { color: headerTextColor },
                  ]}
                  numberOfLines={1}
                >
                  {deliveryCopy.setShort}
                </Text>
                <Ionicons name="add" size={13} color={headerSubColor} />
              </View>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.iconHeaderBtn,
            { backgroundColor: 'rgba(15, 23, 42, 0.28)' },
          ]}
          onPress={onOpenGlobalMenu}
        >
          <Ionicons name="menu-outline" size={24} color={headerTextColor} />
        </TouchableOpacity>
      </View>

      {!hideListTabs && (
        <View style={styles.listsBar}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={orderedLists}
            keyExtractor={(l) => l.id}
            renderItem={({ item }) => {
              const isActive = item.id === activeListId;
              const itemColor = getColorForList(item.id);
              const isCustomColor = Boolean(listColors[item.id]);
              const activeChipTextColor = getContrastTextColor(itemColor);
              const isDarkActive = isActive && activeChipTextColor === '#FFFFFF';
              const listRemaining = Number(
                remainingCountByList[item.id] ?? item.remainingCount ?? 0
              );

              return (
                <TouchableOpacity
                  style={[
                    styles.listChip,
                    isActive
                      ? { backgroundColor: itemColor }
                      : isCustomColor && {
                          borderWidth: 1.5,
                          borderColor: itemColor,
                        },
                  ]}
                  onPress={() => onSelectList?.(item.id)}
                  onLongPress={() => onLongPressList?.(item)}
                >
                  <StoreLogo storeId={item.storeId} size={18} />
                  <Text
                    style={[
                      styles.listChipText,
                      isActive && {
                        color: activeChipTextColor,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {item.name}
                  </Text>
                  {getCarrefourCountry(item.storeId) === 'FR' && (
                    <View
                      style={[
                        styles.tabCountryBadge,
                        isActive
                          ? {
                              backgroundColor: isDarkActive
                                ? 'rgba(255, 255, 255, 0.24)'
                                : 'rgba(15, 23, 42, 0.14)',
                            }
                          : styles.tabCountryBadgeInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabCountryBadgeText,
                          isActive
                            ? { color: activeChipTextColor }
                            : styles.tabCountryBadgeTextInactive,
                        ]}
                      >
                        FR
                      </Text>
                    </View>
                  )}
                  {listRemaining > 0 && (
                    <View
                      style={[
                        styles.listCountBadge,
                        isActive
                          ? {
                              backgroundColor: isDarkActive
                                ? 'rgba(255, 255, 255, 0.22)'
                                : 'rgba(15, 23, 42, 0.12)',
                            }
                          : styles.listCountBadgeInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.listCountBadgeText,
                          isActive
                            ? { color: activeChipTextColor }
                            : styles.listCountBadgeTextInactive,
                        ]}
                      >
                        {listRemaining > 99 ? '99+' : listRemaining}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
            ListFooterComponent={
              <TouchableOpacity style={styles.newListChip} onPress={onOpenNewList}>
                <Ionicons name="add" size={18} color="#0F172A" />
                <Text style={styles.newListChipText}>{t(language, 'newList')}</Text>
              </TouchableOpacity>
            }
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitleBlock: {
    flex: 1,
    paddingRight: 8,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  countryHeaderPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  countryHeaderPillOnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderColor: 'rgba(255, 255, 255, 0.34)',
  },
  countryHeaderPillOnLight: {
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
    borderColor: 'rgba(15, 23, 42, 0.22)',
  },
  countryHeaderPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  tabCountryBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  tabCountryBadgeInactive: {
    backgroundColor: '#DBEAFE',
  },
  tabCountryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tabCountryBadgeTextInactive: {
    color: '#004E9E',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  deliveryPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 8,
    maxWidth: 118,
    justifyContent: 'center',
    borderWidth: 1,
  },
  deliveryPillOnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  deliveryPillOnLight: {
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
    borderColor: 'rgba(15, 23, 42, 0.18)',
  },
  deliveryPillImminent: {
    backgroundColor: '#00A878',
    borderColor: '#34D399',
  },
  deliveryPillOverdue: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  deliveryPillEmpty: {
    borderStyle: 'dashed',
  },
  deliveryPillTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deliveryPillBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  deliveryPillDateText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  deliveryPillCountdownText: {
    fontSize: 11,
    fontWeight: '600',
  },
  deliveryPillPromptText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconHeaderBtn: {
    backgroundColor: '#1E293B',
    padding: 9,
    borderRadius: 12,
  },
  listsBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  listChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
  },
  listChipText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 13,
  },
  listCountBadge: {
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCountBadgeInactive: {
    backgroundColor: '#113127',
  },
  listCountBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  listCountBadgeTextInactive: {
    color: '#FFFFFF',
  },
  newListChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  newListChipText: {
    color: '#0F172A',
    fontWeight: '600',
    fontSize: 13,
  },
});