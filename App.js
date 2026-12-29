import './global.css';
import React, { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import AppNavigator from './src/navigation/AppNavigator';
import SplashOverlay from './src/components/SplashOverlay';

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync().catch(() => {});
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  const handleLayoutRootView = useCallback(() => {
    if (Platform.OS !== 'web') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  return (
    <SafeAreaProvider>
      <View
        style={{ flex: 1, backgroundColor: '#FFFFFF' }}
        onLayout={handleLayoutRootView}
      >
        <StatusBar style="dark" />
        <AppNavigator />
        {showSplash ? (
          <SplashOverlay onFinish={() => setShowSplash(false)} />
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}
