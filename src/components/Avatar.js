import React from 'react';
import { View, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export default function Avatar({
  uri,
  size = 44,
  hasStory = false,
  storySeen = false,
  online = false,
}) {
  const ringPadding = hasStory ? 2.5 : 0;
  const innerSize = size - ringPadding * 2;
  const imgSize = hasStory ? innerSize - 4 : size;

  const content = (
    <View
      style={{
        width: hasStory ? innerSize : size,
        height: hasStory ? innerSize : size,
        borderRadius: size / 2,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Image
        source={{ uri }}
        style={{
          width: imgSize,
          height: imgSize,
          borderRadius: imgSize / 2,
          backgroundColor: '#F3F4F6',
        }}
      />
    </View>
  );

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      {hasStory ? (
        <LinearGradient
          colors={
            storySeen
              ? ['#D1D5DB', '#D1D5DB']
              : ['#2563EB', '#0EA5E9', '#1D4ED8']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            padding: ringPadding,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {content}
        </LinearGradient>
      ) : (
        content
      )}

      {online && (
        <View
          style={{
            position: 'absolute',
            right: 1,
            bottom: 1,
            width: Math.max(11, size * 0.24),
            height: Math.max(11, size * 0.24),
            borderRadius: 99,
            backgroundColor: '#22C55E',
            borderWidth: 2,
            borderColor: '#FFFFFF',
          }}
        />
      )}
    </View>
  );
}
