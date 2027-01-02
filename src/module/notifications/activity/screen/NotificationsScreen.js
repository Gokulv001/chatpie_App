import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { NotificationsSkeleton } from '../../../../components/Skeleton';
import { connectSocket } from '../../../../utils/socketClient';
import { useAppTheme } from '../../../../utils/theme';
import {
  acceptFollowRequestApi,
  deleteFollowRequestApi,
  fetchNotificationsApi,
  markAllNotificationsReadApi,
  toggleFollowUserApi,
} from '../api/notificationApi';

const GROUP_ORDER = ['Today', 'This Week', 'Earlier'];

export default function NotificationsScreen({ navigation }) {
  const { colors } = useAppTheme();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadNotifications = useCallback(async () => {
    try {
      setConnectionLost(false);
      const res = await fetchNotificationsApi();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      if (err.isConnectionLost) {
        setConnectionLost(true);
      } else {
        showToast(err.message || 'Connection lost. Please try again.', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  // Real-time Socket.IO notification updates
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindSocket = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;

      activeSocket.on('new_notification', (notif) => {
        setNotifications((prev) =>
          prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]
        );
        setUnreadCount((c) => c + 1);
        showToast(`${notif.user?.username || 'Someone'} ${notif.text}`, 'info');
      });
    };

    bindSocket();
    return () => {
      mounted = false;
      activeSocket?.off('new_notification');
    };
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadNotifications();
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await markAllNotificationsReadApi();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      showToast(res.message || 'All caught up!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not mark notifications read.', 'error');
    }
  };

  const handleToggleFollow = async (item) => {
    const targetUserId = item.user?.userId || item.user?.id;
    if (!targetUserId) return;

    setNotifications((prev) =>
      prev.map((n) =>
        n.user?.userId === targetUserId
          ? { ...n, isFollowing: !n.isFollowing }
          : n
      )
    );

    try {
      const res = await toggleFollowUserApi(targetUserId);
      setNotifications((prev) =>
        prev.map((n) =>
          n.user?.userId === targetUserId
            ? { ...n, isFollowing: res.isFollowing }
            : n
        )
      );
      showToast(res.message || 'Updated follow status.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update follow status.', 'error');
      loadNotifications();
    }
  };

  const handleAcceptRequest = async (item) => {
    const requesterId = item.user?.userId || item.user?.id;
    if (!requesterId) return;
    try {
      const res = await acceptFollowRequestApi(requesterId);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? {
                ...n,
                type: 'follow',
                text: 'started following you.',
                isRead: true,
              }
            : n
        )
      );
      showToast(res.message || 'Follow request accepted!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not accept request.', 'error');
    }
  };

  const handleDeleteRequest = async (item) => {
    const requesterId = item.user?.userId || item.user?.id;
    if (!requesterId) return;
    try {
      const res = await deleteFollowRequestApi(requesterId);
      setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      showToast(res.message || 'Follow request deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete request.', 'error');
    }
  };

  const getAvatar = (user) =>
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.name || user?.username || 'U'
    )}&background=2563EB&color=fff`;

  const renderItem = (item, isLast) => (
    <View
      key={item.id}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        backgroundColor: item.isRead ? 'transparent' : colors.soft,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: colors.borderSoft,
      }}
    >
      <Avatar
        uri={getAvatar(item.user)}
        size={44}
        hasStory={item.type === 'follow' && !item.isRead}
      />
      <View className="flex-1 ml-3 mr-3">
        <Text style={{ fontSize: 14, color: colors.text, lineHeight: 20 }}>
          <Text style={{ fontWeight: '700' }}>{item.user.username} </Text>
          {item.text}
          <Text style={{ color: colors.textMuted }}> {item.time}</Text>
        </Text>
      </View>

      {item.type === 'follow_request' ? (
        <View className="flex-row items-center gap-1.5">
          <TouchableOpacity
            onPress={() => handleAcceptRequest(item)}
            activeOpacity={0.85}
            style={{ backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 }}
          >
            <Text className="text-xs font-bold text-white">Accept</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDeleteRequest(item)}
            activeOpacity={0.85}
            style={{ backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Delete</Text>
          </TouchableOpacity>
        </View>
      ) : item.type === 'follow' ? (
        <TouchableOpacity
          onPress={() => handleToggleFollow(item)}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: item.isFollowing ? colors.cardAlt : colors.primary,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: item.isFollowing ? colors.text : '#FFFFFF',
            }}
          >
            {item.isFollowing ? 'Following' : 'Follow'}
          </Text>
        </TouchableOpacity>
      ) : item.postImage ? (
        <Image
          source={{ uri: item.postImage }}
          style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.cardAlt }}
          resizeMode="cover"
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Modern Header */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: colors.cardAlt,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <Ionicons name="arrow-back" size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
              Notifications
            </Text>
          </View>

          {unreadCount > 0 ? (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              style={{ backgroundColor: colors.soft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                Mark all read
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#2563EB"
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 36,
          alignItems: 'center',
        }}
      >
        {loading ? (
          <NotificationsSkeleton />
        ) : connectionLost ? (
          <ConnectionLost
            onRetry={() => {
              setLoading(true);
              loadNotifications();
            }}
          />
        ) : notifications.length === 0 ? (
          <View
            style={{ width: '100%', maxWidth: 520 }}
            className="bg-white dark:bg-[#111827] rounded-[28px] p-12 items-center border border-gray-100 dark:border-slate-800 mt-2"
          >
            <View className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-[#1E293B] items-center justify-center mb-3">
              <Ionicons name="notifications-outline" size={30} color="#9CA3AF" />
            </View>
            <Text className="text-base font-extrabold text-gray-800 dark:text-slate-100">
              No notifications yet
            </Text>
            <Text className="text-xs text-gray-400 text-center mt-1 leading-4 max-w-[240px]">
              Likes, comments, and new followers will appear right here in real time.
            </Text>
          </View>
        ) : (
          <View style={{ width: '100%', maxWidth: 520, gap: 16 }}>
            {GROUP_ORDER.map((group) => {
              const groupItems = notifications.filter((n) => n.group === group);
              if (groupItems.length === 0) return null;
              return (
                <View key={group}>
                  <Text className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 px-2 mb-2">
                    {group}
                  </Text>
                  <View className="bg-white dark:bg-[#111827] rounded-[24px] border border-gray-100 dark:border-slate-800 overflow-hidden">
                    {groupItems.map((item, idx) =>
                      renderItem(item, idx === groupItems.length - 1)
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
