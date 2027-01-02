import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import {
  registerPushTokenApi,
  unregisterPushTokenApi,
} from '../module/notifications/activity/api/notificationApi';
import { startCallSession } from '../module/chat/call/callSession';

const PUSH_TOKEN_KEY = 'chatpie_fcm_token';
let lastHandledNotificationId = '';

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
      await Notifications.setNotificationChannelAsync('incoming_calls', {
        name: 'Incoming Calls',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 650, 450, 650],
        lightColor: '#2563EB',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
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

/**
 * Opens Incoming Call UI when user taps an incoming_call push notification
 * (both from background and cold-start from closed app).
 */
export function handleCallNotificationResponse(response) {
  if (!response) return false;
  const notifId = response?.notification?.request?.identifier || '';
  if (notifId && notifId === lastHandledNotificationId) return false;

  const data = response?.notification?.request?.content?.data || {};
  if (data?.type !== 'incoming_call' || !data?.callerId) return false;

  if (notifId) lastHandledNotificationId = notifId;

  startCallSession({
    conversationId: String(data.conversationId || ''),
    callId: String(data.callId || ''),
    callType: data.callType === 'video' ? 'video' : 'audio',
    direction: 'incoming',
    otherUser: {
      id: String(data.callerId),
      userId: String(data.callerId),
      name: String(data.callerName || data.callerUsername || 'Caller'),
      username: String(data.callerUsername || 'user'),
      avatar: String(data.callerAvatar || ''),
      verified: data.callerVerified === 'true' || data.callerVerified === true,
    },
  });
  return true;
}

/**
 * Binds notification tap listeners for background + closed-app cold-start call launch.
 */
export function bindPushNotificationListeners() {
  if (Platform.OS === 'web') return () => {};

  // Handle cold-start tap when app was completely closed
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) handleCallNotificationResponse(response);
    })
    .catch(() => {});

  // Handle tap while app is backgrounded
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    handleCallNotificationResponse(response);
  });

  return () => {
    sub?.remove?.();
  };
}
