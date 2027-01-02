import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getToken, removeToken } from '../api/axiosInstance';
import { AppLaunchSkeleton } from '../components/Skeleton';
import { getMeApi, signOutApi } from '../module/auth/signin/api/signinApi';
import { connectSocket, disconnectSocket } from '../utils/socketClient';
import { useAppTheme } from '../utils/theme';
import {
  bindPushNotificationListeners,
  registerForPushNotifications,
  unregisterPushNotifications,
} from '../utils/pushNotifications';
import AuthNavigator from './AuthNavigator';
import MainTabNavigator from './MainTabNavigator';
import ChatDetailScreen from '../module/chat/inbox/screen/ChatDetailScreen';
import CallScreen from '../module/chat/call/screen/CallScreen';
import {
  endCallSession,
  startCallSession,
  subscribeCallSession,
} from '../module/chat/call/callSession';
import ShakeAndChatScreen from '../module/chat/shake/screen/ShakeAndChatScreen';
import NotificationsScreen from '../module/notifications/activity/screen/NotificationsScreen';
import EditProfileScreen from '../module/profile/user/screen/EditProfileScreen';
import SettingsScreen from '../module/profile/user/screen/SettingsScreen';
import UserProfileScreen from '../module/profile/user/screen/UserProfileScreen';

const Stack = createNativeStackNavigator();
const CACHED_USER_KEY = 'chatpie_cached_user';

const normalizeUser = (userData = {}) => ({
  userId: userData.userId || userData.id || '',
  fullName: userData.fullName || userData.name || '',
  name: userData.fullName || userData.name || '',
  username: userData.username || '',
  email: userData.email || '',
  phone: userData.phone || '',
  avatar: userData.avatar || '',
  bio: userData.bio || '',
  website: userData.website || '',
  authProvider: userData.authProvider || 'local',
  verified: Boolean(userData.verified),
  followers: userData.followers ?? userData.followersCount ?? 0,
  following: userData.following ?? userData.followingCount ?? 0,
  postsCount: userData.postsCount ?? 0,
  profileCompletion: userData.profileCompletion || null,
});

export default function AppNavigator() {
  const { navTheme, colors } = useAppTheme();
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeCall, setActiveCall] = useState(null);
  const navRef = useRef(null);

  // Keep active call overlay alive across all screens (minimize / restore)
  useEffect(() => {
    return subscribeCallSession(setActiveCall);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await getToken();
        if (!token) {
          await AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => {});
          return;
        }

        // Instant hydrate from cache so reload NEVER flashes the login screen
        try {
          const cachedRaw = await AsyncStorage.getItem(CACHED_USER_KEY);
          if (cachedRaw) {
            const cachedUser = JSON.parse(cachedRaw);
            if (cachedUser?.userId) {
              setUser(normalizeUser(cachedUser));
            }
          }
        } catch {}

        // Refresh latest profile from server
        const res = await getMeApi();
        if (res?.success && res?.user) {
          const normalized = normalizeUser(res.user);
          setUser(normalized);
          await AsyncStorage.setItem(
            CACHED_USER_KEY,
            JSON.stringify(normalized)
          ).catch(() => {});
        }
      } catch (err) {
        // Only log out on explicit 401 Unauthorized — never on network/timeout hiccups
        const status = err?.response?.status || err?.status;
        if (status === 401) {
          await removeToken();
          await AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => {});
          setUser(null);
        }
      } finally {
        setCheckingSession(false);
      }
    };

    restoreSession();
  }, []);

  // Connect Socket.IO, listen for incoming calls & register FCM push token whenever authenticated
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindIncomingCall = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;
      activeSocket.off('incoming_call');
      activeSocket.on('incoming_call', (payload) => {
        if (!payload?.fromUser) return;
        startCallSession({
          conversationId: payload.conversationId || '',
          otherUser: payload.fromUser,
          callType: payload.callType || 'audio',
          direction: 'incoming',
          callId: payload.callId || '',
        });
      });
    };

    let unbindPush = () => {};
    if (user?.userId) {
      bindIncomingCall();
      registerForPushNotifications();
      unbindPush = bindPushNotificationListeners();
    } else {
      disconnectSocket();
    }

    return () => {
      mounted = false;
      unbindPush?.();
      activeSocket?.off('incoming_call');
    };
  }, [user?.userId]);

  const handleSignIn = (userData = {}) => {
    const normalized = normalizeUser(userData);
    setUser(normalized);
    AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(normalized)).catch(() => {});
  };

  const handleSignUp = (userData = {}) => {
    const normalized = normalizeUser(userData);
    setUser(normalized);
    AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(normalized)).catch(() => {});
  };

  const handleSignOut = async () => {
    try {
      await unregisterPushNotifications();
    } catch {
      // Ignore push cleanup errors on logout
    }
    try {
      await signOutApi();
    } catch {
      // Always continue to login even if /signout API fails or returns 401
    } finally {
      endCallSession();
      await removeToken();
      await AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => {});
      disconnectSocket();
      setUser(null);
    }
  };

  const handleUpdateProfile = (updates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = normalizeUser({ ...prev, ...updates });
      AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  if (checkingSession) {
    return <AppLaunchSkeleton />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <NavigationContainer ref={navRef} theme={navTheme}>
        {user ? (
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              animationDuration: 240,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="MainTabs">
              {(props) => (
                <MainTabNavigator
                  {...props}
                  user={user}
                  onSignOut={handleSignOut}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="ChatDetail">
              {(props) => <ChatDetailScreen {...props} user={user} />}
            </Stack.Screen>
            <Stack.Screen name="ShakeAndChat">
              {(props) => <ShakeAndChatScreen {...props} user={user} />}
            </Stack.Screen>
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="EditProfile">
              {(props) => (
                <EditProfileScreen
                  {...props}
                  user={user}
                  onUpdateProfile={handleUpdateProfile}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="Settings">
              {(props) => (
                <SettingsScreen
                  {...props}
                  user={user}
                  onSignOut={handleSignOut}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="UserProfile" component={UserProfileScreen} />
          </Stack.Navigator>
        ) : (
          <AuthNavigator onSignIn={handleSignIn} onSignUp={handleSignUp} />
        )}
      </NavigationContainer>

      {/* Persistent Global Call Overlay (stays alive while minimized!) */}
      {user && activeCall ? (
        <CallScreen key={activeCall.sessionKey} session={activeCall} />
      ) : null}
    </View>
  );
}
