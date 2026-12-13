import { useState, useMemo, useCallback } from 'react';
import { Alert } from 'react-native';
import {
  doc,
  setDoc,
  updateDoc,
  arrayUnion,
  deleteField,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { TAG_COLOR_OPTIONS } from '../constants/colors';
import {
  normalizeTagKey,
  dedupeTags,
  updateUserDoc,
} from '../services/listService';
import { t } from '../i18n/translations';

const FALLBACK_TAG_COLORS = TAG_COLOR_OPTIONS.map((c) => c.hex);

export default function useTagsManager({
  user,
  lists = [],
  activeList,
  activeListId,
  items = [],
  tagsScope = 'global',
  tagColors = {},
  isListAdmin = false,
  showSortToggleBar = true,
  language = 'fr',
}) {
  const [tagFilter, setTagFilter] = useState(null);
  const [groupMode, setGroupMode] = useState('category');
  const [selectedTag, setSelectedTag] = useState('');
  const [tagsManagerVisible, setTagsManagerVisible] = useState(false);
  const [localListTags, setLocalListTags] = useState({});

  const scopedTags = useMemo(() => {
    const activeLocal = activeListId ? localListTags[activeListId] || [] : [];
    if (tagsScope === 'list') {
      return dedupeTags([...(activeList?.tags || []), ...activeLocal]);
    }

    const personalColorTags = Object.keys(tagColors || {}).filter(
      (k) => k && k !== 'self' && k.trim()
    );
    const allFromLists = lists.flatMap((l) =>
      Array.isArray(l.tags) ? l.tags : []
    );
    const allLocal = Object.values(localListTags).flat();

    return dedupeTags([
      ...(activeList?.tags || []),
      ...allFromLists,
      ...personalColorTags,
      ...allLocal,
    ]);
  }, [tagsScope, activeList?.tags, activeListId, lists, tagColors, localListTags]);

  const allTags = useMemo(() => {
    const itemTags = items
      .map((i) => i.tag)
      .filter((tName) => tName && tName.trim());
    return dedupeTags([...scopedTags, ...itemTags]);
  }, [scopedTags, items]);

  const resolveCanonicalTag = useCallback(
    (rawName) => {
      const extracted =
        rawName && typeof rawName === 'object' ? rawName.name : rawName;
      const clean = String(extracted || '').trim();
      if (!clean) return '';
      const key = normalizeTagKey(clean);
      const existing = allTags.find((tName) => normalizeTagKey(tName) === key);
      return existing || clean;
    },
    [allTags]
  );

  const ensureTagInActiveList = useCallback(
    async (rawName) => {
      const canonical = resolveCanonicalTag(rawName);
      if (!canonical || !activeListId) return canonical;

      setLocalListTags((prev) => ({
        ...prev,
        [activeListId]: dedupeTags([...(prev[activeListId] || []), canonical]),
      }));

      const currentListTags = Array.isArray(activeList?.tags)
        ? activeList.tags
        : [];
      const alreadyInList = currentListTags.some(
        (tName) => normalizeTagKey(tName) === normalizeTagKey(canonical)
      );
      if (!alreadyInList) {
        await updateDoc(doc(db, 'lists', activeListId), {
          tags: arrayUnion(canonical),
        }).catch(() => {});
      }
      return canonical;
    },
    [resolveCanonicalTag, activeListId, activeList?.tags]
  );

  const selfColor = tagColors['self'] || '#0F172A';

  const getColorForTag = useCallback(
    (tagName) => {
      if (!tagName) return selfColor;
      const key = normalizeTagKey(tagName);

      if (tagColors[tagName]) return tagColors[tagName];
      const personalMatch = Object.entries(tagColors).find(
        ([k]) => k !== 'self' && normalizeTagKey(k) === key
      );
      if (personalMatch) return personalMatch[1];

      const listColorsMap = activeList?.tagColors || {};
      if (listColorsMap[tagName]) return listColorsMap[tagName];
      const listMatch = Object.entries(listColorsMap).find(
        ([k]) => normalizeTagKey(k) === key
      );
      if (listMatch) return listMatch[1];

      const idx = allTags.findIndex((tName) => normalizeTagKey(tName) === key);
      return FALLBACK_TAG_COLORS[
        (idx >= 0 ? idx + 1 : 1) % FALLBACK_TAG_COLORS.length
      ];
    },
    [selfColor, tagColors, activeList?.tagColors, allTags]
  );

  const resolvedTagColors = useMemo(() => {
    const map = { self: selfColor };
    allTags.forEach((tagName) => {
      map[tagName] = getColorForTag(tagName);
    });
    return map;
  }, [allTags, selfColor, getColorForTag]);

  const toggleTagFilter = useCallback((filterKey) => {
    setTagFilter((prev) => {
      if (filterKey === '__SELF__') {
        return prev === '__SELF__' ? null : '__SELF__';
      }
      return prev &&
        prev !== '__SELF__' &&
        normalizeTagKey(prev) === normalizeTagKey(filterKey)
        ? null
        : filterKey;
    });
  }, []);

  const filteredItems = useMemo(() => {
    if (!tagFilter || !showSortToggleBar) return items;
    if (tagFilter === '__SELF__') {
      return items.filter((i) => !i.tag || !i.tag.trim());
    }
    const filterKey = normalizeTagKey(tagFilter);
    return items.filter((i) => normalizeTagKey(i.tag) === filterKey);
  }, [items, tagFilter, showSortToggleBar]);

  const saveTagName = async (nameOrPayload, chosenColor = null) => {
    const rawName =
      nameOrPayload && typeof nameOrPayload === 'object'
        ? nameOrPayload.name
        : nameOrPayload;
    const rawColor =
      nameOrPayload && typeof nameOrPayload === 'object'
        ? nameOrPayload.color
        : chosenColor;

    const canonical = await ensureTagInActiveList(rawName);
    if (!canonical || !user?.uid) return;

    const colorToSave =
      rawColor ||
      getColorForTag(canonical) ||
      FALLBACK_TAG_COLORS[(allTags.length + 1) % FALLBACK_TAG_COLORS.length];

    await updateUserDoc(user.uid, { tagColors: { [canonical]: colorToSave } });

    if (activeListId) {
      await setDoc(
        doc(db, 'lists', activeListId),
        { tagColors: { [canonical]: colorToSave } },
        { merge: true }
      ).catch(() => {});
    }
  };

  const handleChangeTagColor = async (tagKey, newColor) => {
    if (!user?.uid) return;
    const isSelf = tagKey === '__SELF__' || tagKey === 'self';
    const safeKey = isSelf ? 'self' : resolveCanonicalTag(tagKey);

    await updateUserDoc(user.uid, { tagColors: { [safeKey]: newColor } });

    if (!isSelf && activeListId && isListAdmin) {
      await setDoc(
        doc(db, 'lists', activeListId),
        { tagColors: { [safeKey]: newColor } },
        { merge: true }
      ).catch(() => {});
    }
  };

  const handleRenameTag = async (oldClean, newClean) => {
    const cleanNew = String(newClean || '').trim();
    if (!cleanNew || !user?.uid) return;
    const oldKey = normalizeTagKey(oldClean);

    setLocalListTags((prev) => {
      const next = {};
      Object.entries(prev).forEach(([lid, arr]) => {
        next[lid] = dedupeTags(
          arr.map((tName) => (normalizeTagKey(tName) === oldKey ? cleanNew : tName))
        );
      });
      return next;
    });

    const preservedColor = getColorForTag(oldClean) || FALLBACK_TAG_COLORS[1];
    const colorUpdates = { [`tagColors.${cleanNew}`]: preservedColor };
    Object.keys(tagColors).forEach((k) => {
      if (k !== 'self' && normalizeTagKey(k) === oldKey && k !== cleanNew) {
        colorUpdates[`tagColors.${k}`] = deleteField();
      }
    });

    await updateDoc(doc(db, 'users', user.uid), colorUpdates).catch(() =>
      updateUserDoc(user.uid, { tagColors: { [cleanNew]: preservedColor } })
    );

    const targetLists =
      tagsScope === 'global'
        ? lists
        : lists.filter((l) => l.id === activeListId);

    for (const targetList of targetLists) {
      const currentTags = Array.isArray(targetList.tags)
        ? targetList.tags
        : [];
      const hasOld = currentTags.some((tName) => normalizeTagKey(tName) === oldKey);
      if (hasOld || targetList.id === activeListId) {
        const nextTags = dedupeTags(
          currentTags.map((tName) =>
            normalizeTagKey(tName) === oldKey ? cleanNew : tName
          )
        );
        if (
          targetList.id === activeListId &&
          !nextTags.some(
            (tName) => normalizeTagKey(tName) === normalizeTagKey(cleanNew)
          )
        ) {
          nextTags.push(cleanNew);
        }
        await updateDoc(doc(db, 'lists', targetList.id), {
          tags: nextTags,
        }).catch(() => {});
      }
    }

    if (activeListId) {
      const batch = writeBatch(db);
      items
        .filter((i) => normalizeTagKey(i.tag) === oldKey)
        .forEach((i) => {
          batch.update(doc(db, 'lists', activeListId, 'items', i.id), {
            tag: cleanNew,
          });
        });
      await batch.commit();
    }

    if (normalizeTagKey(selectedTag) === oldKey) {
      setSelectedTag(cleanNew);
    }
    if (
      tagFilter &&
      tagFilter !== '__SELF__' &&
      normalizeTagKey(tagFilter) === oldKey
    ) {
      setTagFilter(cleanNew);
    }
  };

  const handleDeleteTag = (tagName) => {
    const targetKey = normalizeTagKey(tagName);
    Alert.alert(
      t(language, 'deleteTagTitle'),
      t(language, 'deleteTagConfirm', { name: tagName }),
      [
        { text: t(language, 'cancel'), style: 'cancel' },
        {
          text: t(language, 'delete'),
          style: 'destructive',
          onPress: async () => {
            setLocalListTags((prev) => {
              const next = {};
              Object.entries(prev).forEach(([lid, arr]) => {
                next[lid] = arr.filter(
                  (tName) => normalizeTagKey(tName) !== targetKey
                );
              });
              return next;
            });

            const targetLists =
              tagsScope === 'global'
                ? lists
                : lists.filter((l) => l.id === activeListId);

            for (const targetList of targetLists) {
              const currentTags = Array.isArray(targetList.tags)
                ? targetList.tags
                : [];
              const filteredTags = currentTags.filter(
                (tName) => normalizeTagKey(tName) !== targetKey
              );
              if (filteredTags.length !== currentTags.length) {
                await updateDoc(doc(db, 'lists', targetList.id), {
                  tags: filteredTags,
                }).catch(() => {});
              }
            }

            if (user?.uid) {
              const colorUpdates = {};
              Object.keys(tagColors).forEach((k) => {
                if (k !== 'self' && normalizeTagKey(k) === targetKey) {
                  colorUpdates[`tagColors.${k}`] = deleteField();
                }
              });
              if (Object.keys(colorUpdates).length > 0) {
                await updateDoc(doc(db, 'users', user.uid), colorUpdates).catch(
                  () => {}
                );
              }
            }

            if (normalizeTagKey(selectedTag) === targetKey) {
              setSelectedTag('');
            }
            if (
              tagFilter &&
              tagFilter !== '__SELF__' &&
              normalizeTagKey(tagFilter) === targetKey
            ) {
              setTagFilter(null);
            }
          },
        },
      ]
    );
  };

  return {
    tagFilter,
    groupMode,
    setGroupMode,
    selectedTag,
    setSelectedTag,
    tagsManagerVisible,
    setTagsManagerVisible,
    allTags,
    selfColor,
    resolvedTagColors,
    filteredItems,
    resolveCanonicalTag,
    ensureTagInActiveList,
    getColorForTag,
    toggleTagFilter,
    saveTagName,
    handleChangeTagColor,
    handleRenameTag,
    handleDeleteTag,
  };
}