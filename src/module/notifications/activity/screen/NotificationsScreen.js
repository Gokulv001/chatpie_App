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
import {
  acceptFollowRequestApi,
  deleteFollowRequestApi,
  fetchNotificationsApi,
  markAllNotificationsReadApi,
  toggleFollowUserApi,
} from '../api/notificationApi';

const GROUP_ORDER = ['Today', 'This Week', 'Earlier'];

export default function NotificationsScreen({ navigation }) {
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
      className={`flex-row items-center px-4 py-3.5 ${
        item.isRead ? '' : 'bg-blue-50/40'
      } ${isLast ? '' : 'border-b border-gray-100'}`}
    >
      <Avatar
        uri={getAvatar(item.user)}
        size={44}
        hasStory={item.type === 'follow' && !item.isRead}
      />
      <View className="flex-1 ml-3 mr-3">
        <Text className="text-sm text-gray-900 leading-5">
          <Text className="font-bold">{item.user.username} </Text>
          {item.text}
          <Text className="text-gray-400"> {item.time}</Text>
        </Text>
      </View>

      {item.type === 'follow_request' ? (
        <View className="flex-row items-center gap-1.5">
          <TouchableOpacity
            onPress={() => handleAcceptRequest(item)}
            activeOpacity={0.85}
            className="bg-chatpie-primary px-3.5 py-1.5 rounded-full"
          >
            <Text className="text-xs font-bold text-white">Accept</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDeleteRequest(item)}
            activeOpacity={0.85}
            className="bg-gray-100 px-3 py-1.5 rounded-full"
          >
            <Text className="text-xs font-bold text-gray-700">Delete</Text>
          </TouchableOpacity>
        </View>
      ) : item.type === 'follow' ? (
        <TouchableOpacity
          onPress={() => handleToggleFollow(item)}
          className={`px-4 py-1.5 rounded-full ${
            item.isFollowing ? 'bg-gray-100' : 'bg-chatpie-primary'
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              item.isFollowing ? 'text-gray-800' : 'text-white'
            }`}
          >
            {item.isFollowing ? 'Following' : 'Follow'}
          </Text>
        </TouchableOpacity>
      ) : item.postImage ? (
        <Image
          source={{ uri: item.postImage }}
          className="w-11 h-11 rounded-xl bg-gray-100"
          resizeMode="cover"
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Modern Header */}
      <View className="bg-[#F1F5F9] border-b border-gray-200/70">
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              className="w-10 h-10 rounded-2xl bg-white border border-gray-200/80 items-center justify-center mr-3"
            >
              <Ionicons name="arrow-back" size={20} color="#111827" />
            </TouchableOpacity>
            <Text className="text-lg font-extrabold text-gray-900">
              Notifications
            </Text>
          </View>

          {unreadCount > 0 ? (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              className="bg-chatpie-soft px-3 py-1.5 rounded-full"
            >
              <Text className="text-[11px] font-bold text-chatpie-primary">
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
            className="bg-white rounded-[28px] p-12 items-center border border-gray-100 mt-2"
          >
            <View className="w-16 h-16 rounded-2xl bg-gray-100 items-center justify-center mb-3">
              <Ionicons name="notifications-outline" size={30} color="#9CA3AF" />
            </View>
            <Text className="text-base font-extrabold text-gray-800">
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
                  <View className="bg-white rounded-[24px] border border-gray-100 overflow-hidden">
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
