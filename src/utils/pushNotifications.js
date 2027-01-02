import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import {
  registerPushTokenApi,
  unregisterPushTokenApi,
} from '../module/notifications/activity/api/notificationApi';

const PUSH_TOKEN_KEY = 'chatpie_fcm_token';

// Suppress push banners while the app is open in foreground;
// show system push notifications only when incoming in background / closed.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Registers this physical device for Firebase Cloud Messaging (FCM)
 * push notifications and saves the token to MongoDB via Backend API.
 */
export async function registerForPushNotifications() {
  if (Platform.OS === 'web') return null;

  if (!Device.isDevice) {
    console.log('[FCM] Physical device required for push notifications.');
    return null;
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('chatpie_default', {
        name: 'ChatPie Notifications',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2563EB',
      });
    }

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[FCM] Notification permission denied.');
      return null;
    }

    // Retrieves the native FCM token on Android (and APNs token on iOS)
    const tokenData = await Notifications.getDevicePushTokenAsync();
    const fcmToken = tokenData?.data;

    if (!fcmToken) return null;

    await AsyncStorage.setItem(PUSH_TOKEN_KEY, fcmToken);
    await registerPushTokenApi(fcmToken);
    console.log('[FCM] Push token registered with Backend.');
    return fcmToken;
  } catch (err) {
    console.log('[FCM] Could not register push token:', err.message);
    return null;
  }
}

/**
 * Unregisters the saved FCM token on logout so logged-out devices
 * stop receiving push notifications.
 */
export async function unregisterPushNotifications() {
  if (Platform.OS === 'web') return;

  try {
    const savedToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (savedToken) {
      await unregisterPushTokenApi(savedToken);
      await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    }
  } catch {
    // Non-blocking cleanup
  }
}
