import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Modal,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Avatar from '../../../../components/Avatar';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { FadeInView, PulseDot } from '../../../../components/Motion';
import { ChatListSkeleton } from '../../../../components/Skeleton';
import { connectSocket } from '../../../../utils/socketClient';
import {
  fetchConversationsApi,
  searchChatUsersApi,
  startConversationApi,
  toggleConversationFlagApi,
} from '../api/chatApi';
import { getSettingsApi } from '../../../profile/user/api/profileApi';

const PUBLIC_TABS = [
  { key: 'primary', label: 'Primary' },
  { key: 'general', label: 'General' },
  { key: 'requests', label: 'Requests' },
];

const PRIVATE_TABS = [{ key: 'requests', label: 'Requests' }];

export default function ChatListScreen({ navigation, user, onUnreadCountChange }) {
  const [isPrivateAccount, setIsPrivateAccount] = useState(false);
  const [activeTab, setActiveTab] = useState('primary');
  const [conversations, setConversations] = useState([]);
  const [requestCount, setRequestCount] = useState(0);
  const [onlineIds, setOnlineIds] = useState(new Set());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [toast, setToast] = useState(null);

  const visibleTabs = isPrivateAccount ? PRIVATE_TABS : PUBLIC_TABS;

  // New chat modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [foundUsers, setFoundUsers] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadConversations = useCallback(
    async (tab = activeTab, q = query) => {
      try {
        setConnectionLost(false);
        const res = await fetchConversationsApi({ tab, q });
        setConversations(res.conversations);
        setRequestCount(res.requestCount);
        onUnreadCountChange?.(res.totalUnread);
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
    },
    [activeTab, onUnreadCountChange, query]
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const syncPrivacyAndLoad = async () => {
        let nextTab = activeTab;
        try {
          const settingsRes = await getSettingsApi();
          const priv = Boolean(settingsRes?.settings?.privateAccount);
          if (!active) return;
          setIsPrivateAccount(priv);
          if (priv) {
            nextTab = 'requests';
            setActiveTab('requests');
          }
        } catch {
          // Keep current state if settings check fails
        }
        if (active) {
          loadConversations(nextTab, query);
        }
      };

      syncPrivacyAndLoad();
      return () => {
        active = false;
      };
    }, [activeTab, loadConversations, query])
  );

  // Real-time Socket.IO presence & live inbox refresh
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindSocket = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;

      activeSocket.on('online_users', ({ userIds = [] }) => {
        setOnlineIds(new Set(userIds));
      });
      activeSocket.on('user_online', ({ userId }) => {
        setOnlineIds((prev) => new Set([...prev, userId]));
      });
      activeSocket.on('user_offline', ({ userId }) => {
        setOnlineIds((prev) => {
          const next = new Set(prev);
          next.delete(userId);
          return next;
        });
      });
      activeSocket.on('conversation_updated', () => {
        loadConversations(activeTab, query);
      });
    };

    bindSocket();
    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.off('online_users');
        activeSocket.off('user_online');
        activeSocket.off('user_offline');
        activeSocket.off('conversation_updated');
      }
    };
  }, [activeTab, loadConversations, query]);

  const handleOpenNewChat = async () => {
    setNewChatOpen(true);
    setSearchingUsers(true);
    try {
      const users = await searchChatUsersApi('');
      setFoundUsers(users);
    } catch (err) {
      showToast(err.message || 'Could not load users.', 'error');
    } finally {
      setSearchingUsers(false);
    }
  };

  const handleSearchUsers = async (text) => {
    setUserQuery(text);
    setSearchingUsers(true);
    try {
      const users = await searchChatUsersApi(text);
      setFoundUsers(users);
    } catch {
      // Ignore transient search errors
    } finally {
      setSearchingUsers(false);
    }
  };

  const handleStartChatWithUser = async (targetUser) => {
    try {
      const conv = await startConversationApi(targetUser.userId || targetUser.id);
      setNewChatOpen(false);
      setUserQuery('');
      if (conv) {
        navigation.navigate('ChatDetail', {
          conversationId: conv.conversationId,
          otherUser: conv.user,
        });
      }
    } catch (err) {
      showToast(err.message || 'Could not start conversation.', 'error');
    }
  };

  const handleAcceptRequest = async (convId) => {
    try {
      await toggleConversationFlagApi(convId, 'accept-request');
      showToast('Request accepted!', 'success');
      loadConversations(activeTab, query);
    } catch (err) {
      showToast(err.message || 'Could not accept request.', 'error');
    }
  };

  const getAvatar = (person) =>
    person?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      person?.name || person?.username || 'U'
    )}&background=2563EB&color=fff`;

  const isOnline = (person) =>
    Boolean(person?.online || onlineIds.has(person?.userId || person?.id));

  const onlineConversations = conversations.filter((c) => isOnline(c.user));

  return (
    <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View className="bg-[#F1F5F9] border-b border-gray-200/70">
        <View
          style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View className="flex-row items-center">
            <Avatar uri={getAvatar(user)} size={34} online />
            <Text className="text-lg font-extrabold text-gray-900 ml-2.5">
              {user?.username || 'Messages'}
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => navigation.navigate('ShakeAndChat')}
              className="flex-row items-center bg-chatpie-soft border border-blue-200 px-3 py-2 rounded-2xl"
            >
              <Ionicons name="shuffle" size={16} color="#2563EB" />
              <Text className="text-xs font-extrabold text-chatpie-primary ml-1">
                Shake
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleOpenNewChat}
              className="w-10 h-10 rounded-2xl bg-gray-900 items-center justify-center"
            >
              <Ionicons name="create-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Responsive centered inbox body */}
      <View style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
      {/* Highlighted Shake & Chat Hero Banner */}
      <FadeInView delay={60} distance={14}>
      <TouchableOpacity
        onPress={() => navigation.navigate('ShakeAndChat')}
        activeOpacity={0.9}
        className="mx-4 mt-3 mb-1 rounded-[24px] overflow-hidden"
        style={{
          shadowColor: '#2563EB',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.25,
          shadowRadius: 16,
          elevation: 6,
        }}
      >
        <LinearGradient
          colors={['#2563EB', '#0EA5E9', '#1D4ED8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View className="flex-row items-center flex-1 mr-3">
            <View className="w-12 h-12 rounded-2xl bg-white/25 items-center justify-center mr-3">
              <Ionicons name="shuffle" size={24} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center">
                <Text className="text-white text-sm font-extrabold">
                  Shake &amp; Chat
                </Text>
                <View className="ml-2 flex-row items-center bg-white/25 px-2 py-0.5 rounded-full">
                  <PulseDot size={6} color="#86EFAC" style={{ marginRight: 4 }} />
                  <Text className="text-white text-[9px] font-extrabold tracking-wider">
                    LIVE
                  </Text>
                </View>
              </View>
              <Text className="text-white/90 text-[11px] font-medium mt-0.5">
                Shake to match with a random person instantly
              </Text>
            </View>
          </View>

          <View className="bg-white px-3.5 py-2 rounded-full flex-row items-center">
            <Text className="text-chatpie-primary text-xs font-extrabold">
              Try
            </Text>
            <Ionicons
              name="arrow-forward"
              size={13}
              color="#2563EB"
              style={{ marginLeft: 3 }}
            />
          </View>
        </LinearGradient>
      </TouchableOpacity>
      </FadeInView>

      {/* Search */}
      <View className="px-4 pt-2 pb-2">
        <View className="flex-row items-center bg-white border border-gray-200/80 rounded-2xl px-3.5 h-11">
          <Ionicons name="search" size={17} color="#6B7280" />
          <TextInput
            className="flex-1 ml-2 text-sm text-gray-900"
            placeholder="Search conversations..."
            placeholderTextColor="#9CA3AF"
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              loadConversations(activeTab, text);
            }}
            style={{ outlineStyle: 'none' }}
          />
        </View>
      </View>

      {/* Inbox Tabs: if Private Account -> Requests only */}
      <View className="flex-row px-4 pt-1 pb-2 gap-2">
        {visibleTabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => {
                setActiveTab(t.key);
                setLoading(true);
                loadConversations(t.key, query);
              }}
              className={`px-4 py-2 rounded-full flex-row items-center ${
                active ? 'bg-gray-900' : 'bg-white border border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  active ? 'text-white' : 'text-gray-600'
                }`}
              >
                {t.label}
              </Text>
              {t.key === 'requests' && requestCount > 0 ? (
                <View className="ml-1.5 bg-chatpie-primary px-1.5 py-0.5 rounded-full">
                  <Text className="text-[9px] font-extrabold text-white">
                    {requestCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Active Now Strip (hidden for Private Account mode) */}
      {!isPrivateAccount && onlineConversations.length > 0 && (
        <View className="py-2">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}
          >
            {onlineConversations.map((c) => (
              <TouchableOpacity
                key={c.id}
                onPress={() =>
                  navigation.navigate('ChatDetail', {
                    conversationId: c.conversationId,
                    otherUser: { ...c.user, online: true },
                  })
                }
                className="items-center w-[62px]"
              >
                <Avatar uri={getAvatar(c.user)} size={54} online />
                <Text numberOfLines={1} className="text-[11px] text-gray-600 mt-1">
                  {(c.user?.name || c.user?.username || '').split(' ')[0]}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Conversations List */}
      {loading ? (
        <ChatListSkeleton />
      ) : connectionLost ? (
        <ConnectionLost
          onRetry={() => {
            setLoading(true);
            loadConversations(activeTab, query);
          }}
        />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadConversations(activeTab, query);
              }}
              tintColor="#2563EB"
            />
          }
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 24, gap: 8 }}
          ListEmptyComponent={
            <View className="bg-white rounded-[28px] p-12 items-center border border-gray-100 mt-2">
              <View className="w-16 h-16 rounded-2xl bg-gray-100 items-center justify-center mb-3">
                <Ionicons name="chatbubble-ellipses-outline" size={30} color="#9CA3AF" />
              </View>
              <Text className="text-base font-extrabold text-gray-800">
                {activeTab === 'requests'
                  ? 'No message requests'
                  : 'No conversations yet'}
              </Text>
              <Text className="text-xs text-gray-400 text-center mt-1 max-w-[240px]">
                Tap the compose icon to start a real-time chat with anyone on ChatPie.
              </Text>
              {activeTab !== 'requests' && (
                <TouchableOpacity
                  onPress={handleOpenNewChat}
                  className="mt-4 bg-gray-900 px-5 py-2.5 rounded-full"
                >
                  <Text className="text-white text-xs font-bold">New Message</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('ChatDetail', {
                  conversationId: item.conversationId,
                  otherUser: { ...item.user, online: isOnline(item.user) },
                })
              }
              activeOpacity={0.82}
              className="flex-row items-center bg-white rounded-2xl px-3.5 py-3 border border-gray-100"
            >
              <Avatar
                uri={getAvatar(item.user)}
                size={52}
                hasStory={item.unread > 0}
                online={isOnline(item.user)}
              />
              <View className="flex-1 ml-3">
                <View className="flex-row items-center">
                  <Text
                    className={`text-sm text-gray-900 ${
                      item.unread > 0 ? 'font-extrabold' : 'font-bold'
                    }`}
                  >
                    {item.user.name || item.user.username}
                  </Text>
                  {item.user.verified ? <VerifiedBadge size={13} /> : null}
                  {item.isPinned ? (
                    <Ionicons
                      name="pin"
                      size={12}
                      color="#2563EB"
                      style={{ marginLeft: 5 }}
                    />
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  className={`text-xs mt-0.5 ${
                    item.unread > 0
                      ? 'text-gray-900 font-semibold'
                      : 'text-gray-500'
                  }`}
                >
                  {item.lastMessage}
                </Text>
              </View>

              {activeTab === 'requests' ? (
                <TouchableOpacity
                  onPress={() => handleAcceptRequest(item.conversationId)}
                  className="bg-chatpie-primary px-3.5 py-1.5 rounded-full ml-2"
                >
                  <Text className="text-[11px] font-bold text-white">Accept</Text>
                </TouchableOpacity>
              ) : (
                <View className="items-end ml-2">
                  <Text className="text-[11px] text-gray-400">{item.time}</Text>
                  {item.unread > 0 ? (
                    <View className="mt-1.5 min-w-[20px] h-5 rounded-full bg-chatpie-primary items-center justify-center px-1.5">
                      <Text className="text-[10px] font-bold text-white">
                        {item.unread}
                      </Text>
                    </View>
                  ) : item.isMuted ? (
                    <Ionicons
                      name="volume-mute-outline"
                      size={15}
                      color="#9CA3AF"
                      style={{ marginTop: 4 }}
                    />
                  ) : null}
                </View>
              )}
            </TouchableOpacity>
          )}
        />
      )}
      </View>

      {/* New Chat User Picker Modal */}
      <Modal
        visible={newChatOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setNewChatOpen(false)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/40"
          activeOpacity={1}
          onPress={() => setNewChatOpen(false)}
        />
        <View className="bg-white rounded-t-3xl max-h-[72%] min-h-[45%] px-4 pt-3 pb-6">
          <View className="items-center mb-3">
            <View className="w-10 h-1 rounded-full bg-gray-300" />
          </View>
          <Text className="text-base font-extrabold text-gray-900 mb-3">
            New Message
          </Text>
          <View className="flex-row items-center bg-gray-100 rounded-2xl px-3.5 h-10 mb-3">
            <Ionicons name="search" size={16} color="#6B7280" />
            <TextInput
              className="flex-1 ml-2 text-sm text-gray-900"
              placeholder="Search users by name or @username..."
              placeholderTextColor="#9CA3AF"
              value={userQuery}
              onChangeText={handleSearchUsers}
              style={{ outlineStyle: 'none' }}
            />
          </View>

          {searchingUsers ? (
            <View className="py-10 items-center">
              <ActivityIndicator color="#2563EB" />
            </View>
          ) : (
            <FlatList
              data={foundUsers}
              keyExtractor={(u) => u.id}
              ListEmptyComponent={
                <Text className="text-center text-gray-400 text-sm py-8">
                  No other users found yet.
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => handleStartChatWithUser(item)}
                  className="flex-row items-center py-3 border-b border-gray-50"
                >
                  <Avatar
                    uri={getAvatar(item)}
                    size={44}
                    online={isOnline(item)}
                  />
                  <View className="ml-3 flex-1">
                    <Text className="text-sm font-bold text-gray-900">
                      {item.name}
                    </Text>
                    <Text className="text-xs text-gray-500">
                      @{item.username}
                    </Text>
                  </View>
                  <Ionicons name="chatbubble-outline" size={19} color="#2563EB" />
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
