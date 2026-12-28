import React from 'react';
import { View, useWindowDimensions } from 'react-native';

/**
 * ResponsiveShell centers content cleanly on tablets & desktop web
 * while keeping full-bleed edge-to-edge width on phones.
 */
export default function ResponsiveShell({
  children,
  maxWidth = 600,
  style,
}) {
  const { width } = useWindowDimensions();
  const isWide = width > maxWidth;

  return (
    <View
      style={[
        {
          flex: 1,
          width: '100%',
          maxWidth: isWide ? maxWidth : '100%',
          alignSelf: 'center',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
