import { useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

export const isGoogleAuthConfigured = () => Boolean(WEB_CLIENT_ID);

/**
 * Web Google OAuth hook using expo-auth-session.
 * Native Android/iOS uses useGoogleAuth.js (@react-native-google-signin/google-signin)
 * so mobile shows the in-app Google account picker instead of opening a browser.
 */
export default function useGoogleAuth({ onSuccess, onError }) {
  const [googleLoading, setGoogleLoading] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID || undefined,
    scopes: ['profile', 'email'],
  });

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
      onError?.(
        'Google Client ID not set. Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in Chatpie App/.env and restart Expo.'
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
