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
import { ChatListSkeleton, UserListSkeleton } from '../../../../components/Skeleton';
import { connectSocket } from '../../../../utils/socketClient';
import { useAppTheme } from '../../../../utils/theme';
import { startCallSession } from '../../call/callSession';
import {
  fetchConversationsApi,
  searchChatUsersApi,
  startConversationApi,
  toggleConversationFlagApi,
} from '../api/chatApi';

export default function ChatListScreen({ navigation, user, onUnreadCountChange }) {
  const { colors } = useAppTheme();
  const [conversations, setConversations] = useState([]);
  const [onlineIds, setOnlineIds] = useState(new Set());
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [toast, setToast] = useState(null);

  // New chat modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [foundUsers, setFoundUsers] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  // Long-press conversation action sheet
  const [actionConv, setActionConv] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadConversations = useCallback(
    async (q = query) => {
      try {
        setConnectionLost(false);
        const res = await fetchConversationsApi({ tab: 'all', q });
        setConversations(res.conversations);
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
    [onUnreadCountChange, query]
  );

  useFocusEffect(
    useCallback(() => {
      loadConversations(query);
    }, [loadConversations, query])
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
        loadConversations(query);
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
  }, [loadConversations, query]);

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

  const handleToggleFlag = async (conv, action, label) => {
    setActionConv(null);
    try {
      await toggleConversationFlagApi(conv.conversationId, action);
      showToast(label, 'success');
      loadConversations(query);
    } catch (err) {
      showToast(err.message || 'Could not update chat.', 'error');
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
  const displayedConversations = unreadOnly
    ? conversations.filter((c) => c.unread > 0)
    : conversations;

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Modern Header */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View
          style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View className="flex-row items-center">
            <Avatar uri={getAvatar(user)} size={36} online />
            <View className="ml-2.5">
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, lineHeight: 20 }}>
                {user?.username || 'Messages'}
              </Text>
              <Text className="text-[11px] font-medium text-emerald-500">
                Active now
              </Text>
            </View>
          </View>
          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => navigation.navigate('ShakeAndChat')}
              activeOpacity={0.85}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.soft,
                borderWidth: 1,
                borderColor: colors.primary + '33',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
              }}
            >
              <Ionicons name="shuffle" size={15} color={colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary, marginLeft: 4 }}>
                Shake
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleOpenNewChat}
              activeOpacity={0.85}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="create-outline" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Responsive Centered Body */}
      <View style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
        {/* Highlighted Shake & Chat Hero Banner */}
        <FadeInView delay={60} distance={14}>
          <TouchableOpacity
            onPress={() => navigation.navigate('ShakeAndChat')}
            activeOpacity={0.9}
            className="mx-4 mt-3 mb-1 rounded-[22px] overflow-hidden"
            style={{
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.24,
              shadowRadius: 14,
              elevation: 5,
            }}
          >
            <LinearGradient
              colors={[colors.primary, colors.secondary, colors.deep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 13,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View className="flex-row items-center flex-1 mr-3">
                <View className="w-11 h-11 rounded-2xl bg-white/25 items-center justify-center mr-3">
                  <Ionicons name="shuffle" size={22} color="#FFFFFF" />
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
                    Match &amp; chat with someone random instantly
                  </Text>
                </View>
              </View>

              <View className="bg-white dark:bg-[#111827] px-3.5 py-2 rounded-full flex-row items-center">
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                  Try
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={13}
                  color={colors.primary}
                  style={{ marginLeft: 3 }}
                />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </FadeInView>

        {/* Search Bar */}
        <View className="px-4 pt-3 pb-2">
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 999,
              paddingHorizontal: 16,
              height: 44,
            }}
          >
            <Ionicons name="search" size={17} color={colors.textMuted} />
            <TextInput
              style={{ flex: 1, marginLeft: 10, fontSize: 14, color: colors.text, outlineStyle: 'none' }}
              placeholder="Search chats..."
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                loadConversations(text);
              }}
              style={{ outlineStyle: 'none' }}
            />
            {query ? (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  loadConversations('');
                }}
              >
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Active Now Strip */}
        {onlineConversations.length > 0 && (
          <View className="pt-1 pb-2">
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
                  className="items-center w-[64px]"
                >
                  <View className="p-0.5 rounded-full border-2 border-blue-500">
                    <Avatar uri={getAvatar(c.user)} size={52} online />
                  </View>
                  <Text
                    numberOfLines={1}
                    className="text-[11px] font-semibold text-gray-700 dark:text-slate-200 mt-1"
                  >
                    {(c.user?.name || c.user?.username || '').split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Section Header: Messages + Unread Filter */}
        <View className="flex-row items-center justify-between px-4 pt-2 pb-1.5">
          <View className="flex-row items-center">
            <Text className="text-sm font-extrabold text-gray-900 dark:text-slate-50">
              Messages
            </Text>
            {conversations.length > 0 && (
              <View className="ml-2 bg-blue-50 dark:bg-[#1E293B] border border-blue-100 dark:border-slate-700 px-2 py-0.5 rounded-full">
                <Text className="text-[10px] font-extrabold text-chatpie-primary">
                  {conversations.length}
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={() => setUnreadOnly((p) => !p)}
            activeOpacity={0.8}
            className={`flex-row items-center px-3 py-1 rounded-full border ${
              unreadOnly
                ? 'bg-chatpie-primary border-chatpie-primary'
                : 'bg-white dark:bg-[#111827] border-gray-200 dark:border-slate-700'
            }`}
          >
            <Text
              className={`text-[11px] font-bold ${
                unreadOnly ? 'text-white' : 'text-gray-600 dark:text-slate-300'
              }`}
            >
              Unread{totalUnread > 0 ? ` (${totalUnread})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Unified Conversations List */}
        {loading ? (
          <ChatListSkeleton />
        ) : connectionLost ? (
          <ConnectionLost
            onRetry={() => {
              setLoading(true);
              loadConversations(query);
            }}
          />
        ) : (
          <FlatList
            data={displayedConversations}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadConversations(query);
                }}
                tintColor="#2563EB"
              />
            }
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 6,
              paddingBottom: 28,
              gap: 10,
            }}
            ListEmptyComponent={
              <View className="bg-white dark:bg-[#111827] rounded-[28px] p-12 items-center border border-gray-100 dark:border-slate-800 mt-2">
                <View className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-[#1E293B] items-center justify-center mb-3">
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={30}
                    color="#2563EB"
                  />
                </View>
                <Text className="text-base font-extrabold text-gray-800 dark:text-slate-100">
                  {unreadOnly ? 'All caught up!' : 'No chats yet'}
                </Text>
                <Text className="text-xs text-gray-400 text-center mt-1 max-w-[240px]">
                  {unreadOnly
                    ? 'You have no unread messages right now.'
                    : 'Tap the compose icon to start a real-time chat or call on ChatPie.'}
                </Text>
                {!unreadOnly && (
                  <TouchableOpacity
                    onPress={handleOpenNewChat}
                    className="mt-4 bg-chatpie-primary px-5 py-2.5 rounded-full"
                  >
                    <Text className="text-white text-xs font-bold">
                      New Message
                    </Text>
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
                onLongPress={() => setActionConv(item)}
                activeOpacity={0.82}
                className="flex-row items-center bg-white dark:bg-[#111827] rounded-2xl px-3.5 py-3 border border-gray-100 dark:border-slate-800"
                style={{
                  shadowColor: '#0F172A',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.03,
                  shadowRadius: 8,
                  elevation: 1,
                }}
              >
                <Avatar
                  uri={getAvatar(item.user)}
                  size={54}
                  hasStory={item.unread > 0}
                  online={isOnline(item.user)}
                />
                <View className="flex-1 ml-3">
                  <View className="flex-row items-center">
                    <Text
                      numberOfLines={1}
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
                    {item.isMuted ? (
                      <Ionicons
                        name="volume-mute-outline"
                        size={13}
                        color="#94A3B8"
                        style={{ marginLeft: 5 }}
                      />
                    ) : null}
                  </View>
                  <View className="flex-row items-center mt-0.5">
                    {String(item.lastMessage || '').toLowerCase().includes('missed') ? (
                      <Ionicons
                        name={
                          String(item.lastMessage || '').toLowerCase().includes('video')
                            ? 'videocam'
                            : 'call'
                        }
                        size={13}
                        color="#EF4444"
                        style={{ marginRight: 5 }}
                      />
                    ) : null}
                    <Text
                      numberOfLines={1}
                      className={`text-xs flex-1 ${
                        String(item.lastMessage || '').toLowerCase().includes('missed') &&
                        item.unread > 0
                          ? 'text-red-500 font-bold'
                          : String(item.lastMessage || '').toLowerCase().includes('missed')
                          ? 'text-red-500 font-semibold'
                          : item.unread > 0
                          ? 'text-gray-900 dark:text-slate-50 font-bold'
                          : 'text-gray-500 dark:text-slate-400'
                      }`}
                    >
                      {item.lastMessage || 'Tap to start chatting'}
                    </Text>
                  </View>
                </View>

                <View className="items-end ml-2">
                  <Text className="text-[11px] text-gray-400">{item.time}</Text>
                  {item.unread > 0 ? (
                    <View className="mt-1.5 min-w-[20px] h-5 rounded-full bg-chatpie-primary items-center justify-center px-1.5">
                      <Text className="text-[10px] font-bold text-white">
                        {item.unread}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            )}
          />
        )}
      </View>

      {/* Long-Press Chat Action Sheet */}
      <Modal
        visible={Boolean(actionConv)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionConv(null)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/40 justify-end"
          activeOpacity={1}
          onPress={() => setActionConv(null)}
        >
          <View className="bg-white dark:bg-[#111827] rounded-t-3xl px-5 pt-3 pb-7">
            <View className="items-center mb-3">
              <View className="w-10 h-1 rounded-full bg-gray-300" />
            </View>
            {actionConv && (
              <>
                <View className="flex-row items-center pb-3 mb-2 border-b border-gray-100 dark:border-slate-800">
                  <Avatar uri={getAvatar(actionConv.user)} size={42} />
                  <View className="ml-3">
                    <Text className="text-sm font-extrabold text-gray-900 dark:text-slate-50">
                      {actionConv.user.name || actionConv.user.username}
                    </Text>
                    <Text className="text-xs text-gray-500 dark:text-slate-400">
                      @{actionConv.user.username}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    const target = actionConv;
                    setActionConv(null);
                    startCallSession({
                      conversationId: target.conversationId,
                      otherUser: target.user,
                      callType: 'audio',
                      direction: 'outgoing',
                    });
                  }}
                  className="flex-row items-center py-3"
                >
                  <Ionicons name="call-outline" size={21} color="#2563EB" />
                  <Text className="ml-3 text-sm font-semibold text-gray-900 dark:text-slate-50">
                    Voice call
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    const target = actionConv;
                    setActionConv(null);
                    startCallSession({
                      conversationId: target.conversationId,
                      otherUser: target.user,
                      callType: 'video',
                      direction: 'outgoing',
                    });
                  }}
                  className="flex-row items-center py-3"
                >
                  <Ionicons name="videocam-outline" size={21} color="#2563EB" />
                  <Text className="ml-3 text-sm font-semibold text-gray-900 dark:text-slate-50">
                    Video call
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    const target = actionConv;
                    setActionConv(null);
                    navigation.navigate('UserProfile', {
                      userId: target.user.userId || target.user.id,
                    });
                  }}
                  className="flex-row items-center py-3"
                >
                  <Ionicons name="person-outline" size={21} color="#0F172A" />
                  <Text className="ml-3 text-sm font-semibold text-gray-900 dark:text-slate-50">
                    View profile
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    handleToggleFlag(
                      actionConv,
                      'pin',
                      actionConv.isPinned ? 'Chat unpinned' : 'Chat pinned'
                    )
                  }
                  className="flex-row items-center py-3"
                >
                  <Ionicons name="pin-outline" size={21} color="#0F172A" />
                  <Text className="ml-3 text-sm font-semibold text-gray-900 dark:text-slate-50">
                    {actionConv.isPinned ? 'Unpin chat' : 'Pin chat'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    handleToggleFlag(
                      actionConv,
                      'mute',
                      actionConv.isMuted ? 'Notifications unmuted' : 'Chat muted'
                    )
                  }
                  className="flex-row items-center py-3"
                >
                  <Ionicons
                    name={
                      actionConv.isMuted
                        ? 'volume-high-outline'
                        : 'volume-mute-outline'
                    }
                    size={21}
                    color="#0F172A"
                  />
                  <Text className="ml-3 text-sm font-semibold text-gray-900 dark:text-slate-50">
                    {actionConv.isMuted ? 'Unmute notifications' : 'Mute notifications'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    handleToggleFlag(actionConv, 'archive', 'Chat archived')
                  }
                  className="flex-row items-center py-3"
                >
                  <Ionicons name="archive-outline" size={21} color="#EF4444" />
                  <Text className="ml-3 text-sm font-semibold text-red-500">
                    Archive chat
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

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
        <View className="bg-white dark:bg-[#111827] rounded-t-3xl max-h-[72%] min-h-[45%] px-4 pt-3 pb-6">
          <View className="items-center mb-3">
            <View className="w-10 h-1 rounded-full bg-gray-300" />
          </View>
          <Text className="text-base font-extrabold text-gray-900 dark:text-slate-50 mb-3">
            New Message
          </Text>
          <View className="flex-row items-center bg-gray-100 dark:bg-[#1E293B] rounded-full px-4 h-10 mb-3">
            <Ionicons name="search" size={16} color="#6B7280" />
            <TextInput
              className="flex-1 ml-2 text-sm text-gray-900 dark:text-slate-50"
              placeholder="Search users by name or @username..."
              placeholderTextColor="#9CA3AF"
              value={userQuery}
              onChangeText={handleSearchUsers}
              style={{ outlineStyle: 'none' }}
            />
          </View>

          {searchingUsers ? (
            <UserListSkeleton count={5} />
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
                    <Text className="text-sm font-bold text-gray-900 dark:text-slate-50">
                      {item.name}
                    </Text>
                    <Text className="text-xs text-gray-500 dark:text-slate-400">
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
