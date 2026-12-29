import { useEffect, useState } from 'react';
import { TurboModuleRegistry } from 'react-native';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

let nativeModuleCache = undefined;
let isNativeConfigured = false;

/**
 * Safely checks whether the native RNGoogleSignin TurboModule is linked
 * in the current Android/iOS binary (prevents startup crash on older APKs / Expo Go).
 */
const getNativeGoogleSignin = () => {
  if (nativeModuleCache !== undefined) return nativeModuleCache;
  try {
    const hasTurboModule =
      typeof TurboModuleRegistry?.get === 'function' &&
      Boolean(TurboModuleRegistry.get('RNGoogleSignin'));

    if (!hasTurboModule) {
      nativeModuleCache = null;
      return null;
    }

    nativeModuleCache = require('@react-native-google-signin/google-signin');
  } catch {
    nativeModuleCache = null;
  }
  return nativeModuleCache;
};

const ensureGoogleConfigured = () => {
  if (isNativeConfigured || !WEB_CLIENT_ID) return;
  const mod = getNativeGoogleSignin();
  if (!mod?.GoogleSignin) return;
  mod.GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    offlineAccess: false,
    scopes: ['profile', 'email'],
  });
  isNativeConfigured = true;
};

export const isGoogleAuthConfigured = () => Boolean(WEB_CLIENT_ID);

/**
 * Native Android/iOS Google Sign-In hook.
 * Always uses the in-app OS Google email picker (@react-native-google-signin/google-signin).
 * Never opens Chrome / browser on mobile.
 */
export default function useGoogleAuth({ onSuccess, onError }) {
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    ensureGoogleConfigured();
  }, []);

  const startGoogleAuth = async () => {
    if (!isGoogleAuthConfigured()) {
      onError?.(
        'Google Client ID not set. Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in Chatpie App/.env and rebuild.'
      );
      return;
    }

    const nativeMod = getNativeGoogleSignin();

    if (!nativeMod?.GoogleSignin) {
      onError?.(
        'This installed APK does not include in-app Google Sign-In yet. Please build and install the latest Android APK (eas build --platform android --profile development) to open the email picker inside the app.'
      );
      return;
    }

    const {
      GoogleSignin,
      isErrorWithCode,
      isSuccessResponse,
      statusCodes,
    } = nativeMod;

    ensureGoogleConfigured();
    setGoogleLoading(true);

    try {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      // Clear previous cached Google session so the email picker always opens.
      try {
        await GoogleSignin.signOut();
      } catch {
        // Ignore if no previous Google session exists.
      }

      const res = await GoogleSignin.signIn();

      if (res && typeof isSuccessResponse === 'function' && !isSuccessResponse(res)) {
        return;
      }

      const data = res?.data || res;
      let idToken = data?.idToken || null;
      let accessToken = null;

      if (!idToken) {
        const tokens = await GoogleSignin.getTokens();
        idToken = tokens?.idToken || null;
        accessToken = tokens?.accessToken || null;
      }

      if (!idToken && !accessToken) {
        throw new Error('Could not get Google token. Please try again.');
      }

      const user = data?.user || {};

      await onSuccess?.({
        accessToken,
        idToken,
        email: user.email || '',
        fullName:
          user.name ||
          [user.givenName, user.familyName].filter(Boolean).join(' '),
        avatar: user.photo || '',
        googleId: user.id || '',
      });
    } catch (err) {
      if (typeof isErrorWithCode === 'function' && isErrorWithCode(err)) {
        if (err.code === statusCodes?.SIGN_IN_CANCELLED) return;
        if (err.code === statusCodes?.IN_PROGRESS) return;
        if (err.code === statusCodes?.PLAY_SERVICES_NOT_AVAILABLE) {
          onError?.('Google Play Services is not available or needs an update.');
          return;
        }
        if (err.code === 'DEVELOPER_ERROR' || err.code === '10') {
          onError?.(
            'Android Google Sign-In is not linked for this build. Add package com.chatpix.app + SHA-1 fingerprint to the same Google Cloud project as your Web Client ID.'
          );
          return;
        }
      }
      onError?.(err?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return {
    startGoogleAuth,
    googleLoading,
    isReady: true,
    isConfigured: isGoogleAuthConfigured(),
  };
}
