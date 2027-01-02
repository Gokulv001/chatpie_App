import './global.css';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import AppNavigator from './src/navigation/AppNavigator';
import SplashOverlay from './src/components/SplashOverlay';
import { hydrateTheme, useAppTheme } from './src/utils/theme';

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync().catch(() => {});
}

function RootShell() {
  const [showSplash, setShowSplash] = useState(true);
  const { isDark, colors } = useAppTheme();

  useEffect(() => {
    hydrateTheme();
  }, []);

  const handleLayoutRootView = useCallback(() => {
    if (Platform.OS !== 'web') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <View
      style={{ flex: 1, backgroundColor: showSplash ? '#FFFFFF' : colors.bg }}
      onLayout={handleLayoutRootView}
    >
      <StatusBar style={showSplash ? 'dark' : isDark ? 'light' : 'dark'} />
      <AppNavigator />
      {showSplash ? <SplashOverlay onFinish={handleSplashFinish} /> : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <RootShell />
    </SafeAreaProvider>
  );
}
