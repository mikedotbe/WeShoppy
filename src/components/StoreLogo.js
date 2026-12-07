import React, { useState, useEffect } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { getStoreById, getStoreLogoUrl } from '../constants/stores';
import { getContrastTextColor } from '../constants/colors';

export default function StoreLogo({ storeId, size = 24 }) {
  const [imgFailed, setImgFailed] = useState(false);
  const store = getStoreById(storeId);

  useEffect(() => {
    setImgFailed(false);
  }, [storeId]);

  if (!store) return null;

  const logoUrl = getStoreLogoUrl(store);

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: logoUrl && !imgFailed ? '#FFFFFF' : store.color,
        },
      ]}
    >
      {logoUrl && !imgFailed ? (
        <Image
          source={{ uri: logoUrl }}
          style={{
            width: size * 0.74,
            height: size * 0.74,
            borderRadius: (size * 0.74) / 2,
          }}
          resizeMode="contain"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <Text
          style={[
            styles.fallbackText,
            {
              fontSize: Math.max(9, size * 0.4),
              color: getContrastTextColor(store.color),
            },
          ]}
        >
          {store.shortLabel}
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