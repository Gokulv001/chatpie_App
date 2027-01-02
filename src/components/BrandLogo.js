import React from 'react';
import { Image, View, Text } from 'react-native';

const APP_ICON = require('../../assets/icon.png');

export default function BrandLogo({ size = 'md', showSubtitle = false }) {
  const isLarge = size === 'lg';
  const boxSize = isLarge ? 76 : 32;

  return (
    <View className={isLarge ? 'items-center' : 'flex-row items-center gap-2'}>
      <Image
        source={APP_ICON}
        style={{ width: boxSize, height: boxSize }}
        resizeMode="contain"
      />

      <Text
        className={
          isLarge
            ? 'text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 mt-3'
            : 'text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50'
        }
      >
        Chat<Text className="text-chatpie-primary">Pie</Text>
      </Text>

      {showSubtitle && (
        <Text className="text-sm text-slate-500 dark:text-slate-400 mt-1 text-center">
          Connect, share moments &amp; shake to chat.
        </Text>
      )}
    </View>
  );
}
