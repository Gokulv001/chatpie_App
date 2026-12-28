import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '';

/**
 * Checks whether Google OAuth Client ID is configured for the current platform.
 */
export const isGoogleAuthConfigured = () => {
  if (Platform.OS === 'android') return Boolean(ANDROID_CLIENT_ID || WEB_CLIENT_ID);
  if (Platform.OS === 'ios') return Boolean(IOS_CLIENT_ID || WEB_CLIENT_ID);
  return Boolean(WEB_CLIENT_ID);
};

/**
 * Reusable real Google OAuth hook using expo-auth-session.
 * Calls onSuccess({ accessToken, idToken, email, fullName, avatar, googleId })
 * or onError(message).
 */
export default function useGoogleAuth({ onSuccess, onError }) {
  const [googleLoading, setGoogleLoading] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID || undefined,
    androidClientId: ANDROID_CLIENT_ID || WEB_CLIENT_ID || undefined,
    iosClientId: IOS_CLIENT_ID || WEB_CLIENT_ID || undefined,
    scopes: ['profile', 'email'],
  });

  useEffect(() => {
    if (request?.redirectUri) {
      console.log('[GoogleAuth] Redirect URI:', request.redirectUri);
    }
  }, [request?.redirectUri]);

  useEffect(() => {
    const handleResponse = async () => {
      if (!response) return;

      if (response.type === 'error') {
        setGoogleLoading(false);
        onError?.(
          response.error?.message || 'Google sign-in failed. Please try again.'
        );
        return;
      }

      if (response.type === 'cancel' || response.type === 'dismiss') {
        setGoogleLoading(false);
        return;
      }

      if (response.type === 'success') {
        try {
          const accessToken = response.authentication?.accessToken || null;
          const idToken = response.authentication?.idToken || null;

          if (!accessToken && !idToken) {
            throw new Error('No Google token received from OAuth response.');
          }

          let profile = {};
          if (accessToken) {
            const userInfoRes = await fetch(
              'https://www.googleapis.com/oauth2/v3/userinfo',
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            profile = await userInfoRes.json();
          }

          await onSuccess?.({
            accessToken,
            idToken,
            email: profile.email || '',
            fullName: profile.name || '',
            avatar: profile.picture || '',
            googleId: profile.sub || '',
          });
        } catch (err) {
          onError?.(err.message || 'Unable to verify Google account.');
        } finally {
          setGoogleLoading(false);
        }
      }
    };

    handleResponse();
  }, [response]);

  const startGoogleAuth = async () => {
    if (!isGoogleAuthConfigured()) {
      const missingKey =
        Platform.OS === 'android'
          ? 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'
          : Platform.OS === 'ios'
          ? 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'
          : 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID';

      onError?.(
        `Google Client ID not set. Add ${missingKey} in Chatpie App/.env and restart Expo (npx expo start -c).`
      );
      return;
    }

    if (!request) {
      onError?.('Google Sign-In is still initializing. Please wait a second and try again.');
      return;
    }

    setGoogleLoading(true);
    try {
      await promptAsync();
    } catch (err) {
      setGoogleLoading(false);
      onError?.(err.message || 'Could not open Google Sign-In.');
    }
  };

  return {
    startGoogleAuth,
    googleLoading,
    isReady: Boolean(request),
    isConfigured: isGoogleAuthConfigured(),
  };
}
