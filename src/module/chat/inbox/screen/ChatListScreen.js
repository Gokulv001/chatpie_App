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
  createGroupApi,
  createNoteApi,
  deleteNoteApi,
  fetchCallHistoryApi,
  fetchConversationsApi,
  fetchNotesApi,
  fetchStarredMessagesApi,
  searchChatUsersApi,
  startConversationApi,
  toggleConversationFlagApi,
} from '../api/chatApi';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'pinned', label: 'Pinned' },
  { key: 'groups', label: 'Groups' },
  { key: 'archived', label: 'Archived' },
];

const NOTE_EMOJIS = ['✨', '🔥', '😎', '🎵', '☕', '❤️', '🚀', '😴'];

export default function ChatListScreen({ navigation, user, onUnreadCountChange }) {
  const { isDark, colors } = useAppTheme();
  const myUserId = user?.userId || user?.id || '';

  const [conversations, setConversations] = useState([]);
  const [counts, setCounts] = useState({ unread: 0, archived: 0 });
  const [notes, setNotes] = useState([]);
  const [onlineIds, setOnlineIds] = useState(new Set());
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [toast, setToast] = useState(null);

  // Modals
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [foundUsers, setFoundUsers] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const [groupOpen, setGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteEmoji, setNoteEmoji] = useState('✨');
  const [savingNote, setSavingNote] = useState(false);

  const [starredOpen, setStarredOpen] = useState(false);
  const [starredMsgs, setStarredMsgs] = useState([]);
  const [loadingStarred, setLoadingStarred] = useState(false);

  const [callsOpen, setCallsOpen] = useState(false);
  const [callLogs, setCallLogs] = useState([]);
  const [loadingCalls, setLoadingCalls] = useState(false);

  const [actionConv, setActionConv] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadNotes = useCallback(async () => {
    try {
      const list = await fetchNotesApi();
      setNotes(list);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadConversations = useCallback(
    async (tab = activeTab, q = query) => {
      try {
        setConnectionLost(false);
        const res = await fetchConversationsApi({ tab, q });
        setConversations(res.conversations);
        setCounts({
          unread: res.unreadCount || 0,
          archived: res.archivedCount || 0,
        });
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
      loadConversations(activeTab, query);
      loadNotes();
    }, [activeTab, loadConversations, loadNotes, query])
  );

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

  const handleOpenGroupModal = async () => {
    setNewChatOpen(false);
    setGroupOpen(true);
    setGroupName('');
    setGroupMembers([]);
    setSearchingUsers(true);
    try {
      const users = await searchChatUsersApi('');
      setFoundUsers(users);
    } catch {
      // ignore
    } finally {
      setSearchingUsers(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      showToast('Enter a group name.', 'error');
      return;
    }
    if (groupMembers.length === 0) {
      showToast('Select at least 1 friend.', 'error');
      return;
    }
    setCreatingGroup(true);
    try {
      const conv = await createGroupApi({
        name: groupName.trim(),
        memberIds: groupMembers,
      });
      setGroupOpen(false);
      showToast('Group created!', 'success');
      if (conv) {
        navigation.navigate('ChatDetail', {
          conversationId: conv.conversationId,
          otherUser: conv.user,
          isGroup: true,
        });
      }
    } catch (err) {
      showToast(err.message || 'Could not create group.', 'error');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSearchUsers = async (text) => {
    setUserQuery(text);
    setSearchingUsers(true);
    try {
      const users = await searchChatUsersApi(text);
      setFoundUsers(users);
    } catch {
      // ignore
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
      loadConversations(activeTab, query);
    } catch (err) {
      showToast(err.message || 'Could not update chat.', 'error');
    }
  };

  const handleSaveNote = async () => {
    if (!noteText.trim()) {
      showToast('Write a short note first.', 'error');
      return;
    }
    setSavingNote(true);
    try {
      await createNoteApi({ text: noteText.trim(), emoji: noteEmoji });
      setNoteModalOpen(false);
      setNoteText('');
      showToast('Note posted for 24h!', 'success');
      loadNotes();
    } catch (err) {
      showToast(err.message || 'Could not post note.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await deleteNoteApi(noteId);
      setNoteModalOpen(false);
      setNoteText('');
      showToast('Note removed.', 'info');
      loadNotes();
    } catch {
      showToast('Could not remove note.', 'error');
    }
  };

  const handleOpenStarred = async () => {
    setStarredOpen(true);
    setLoadingStarred(true);
    try {
      const list = await fetchStarredMessagesApi();
      setStarredMsgs(list);
    } catch {
      setStarredMsgs([]);
    } finally {
      setLoadingStarred(false);
    }
  };

  const handleOpenCalls = async () => {
    setCallsOpen(true);
    setLoadingCalls(true);
    try {
      const list = await fetchCallHistoryApi();
      setCallLogs(list);
    } catch {
      setCallLogs([]);
    } finally {
      setLoadingCalls(false);
    }
  };

  const getAvatar = (person) =>
    person?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      person?.name || person?.username || 'U'
    )}&background=2563EB&color=fff`;

  const isOnline = (person) =>
    Boolean(person?.online || onlineIds.has(person?.userId || person?.id));

  const myNote = notes.find((n) => n.userId === myUserId);
  const otherNotes = notes.filter((n) => n.userId !== myUserId);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View
        style={{
          backgroundColor: colors.headerBg,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 680,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <View className="flex-row items-center">
            <Avatar uri={getAvatar(user)} size={36} online />
            <View className="ml-2.5">
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, lineHeight: 20 }}>
                {user?.username || 'Chats'}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#10B981' }}>
                Active now
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={handleOpenCalls}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: colors.cardAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="call-outline" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleOpenStarred}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: colors.cardAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="star-outline" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('ShakeAndChat')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.soft,
                borderWidth: 1,
                borderColor: colors.primary + '40',
                paddingHorizontal: 11,
                paddingVertical: 8,
                borderRadius: 999,
              }}
            >
              <Ionicons name="shuffle" size={14} color={colors.primary} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary, marginLeft: 4 }}>
                Shake
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleOpenNewChat}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="create-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
        {/* Shake & Chat Banner */}
        <FadeInView delay={40} distance={12}>
          <TouchableOpacity
            onPress={() => navigation.navigate('ShakeAndChat')}
            activeOpacity={0.9}
            style={{
              marginHorizontal: 16,
              marginTop: 12,
              borderRadius: 22,
              overflow: 'hidden',
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.24,
              shadowRadius: 12,
              elevation: 4,
            }}
          >
            <LinearGradient
              colors={[colors.primary, colors.secondary, colors.deep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View className="flex-row items-center flex-1 mr-3">
                <View className="w-10 h-10 rounded-2xl bg-white/25 items-center justify-center mr-3">
                  <Ionicons name="shuffle" size={20} color="#FFFFFF" />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center">
                    <Text className="text-white text-sm font-extrabold">Shake &amp; Chat</Text>
                    <View className="ml-2 flex-row items-center bg-white/25 px-2 py-0.5 rounded-full">
                      <PulseDot size={6} color="#86EFAC" style={{ marginRight: 4 }} />
                      <Text className="text-white text-[9px] font-extrabold">LIVE</Text>
                    </View>
                  </View>
                  <Text className="text-white/90 text-[11px] font-medium mt-0.5">
                    Match &amp; chat with someone random instantly
                  </Text>
                </View>
              </View>
              <View style={{ backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 }}>
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>Try →</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </FadeInView>

        {/* Instagram-style 24h Notes Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, gap: 14 }}
          style={{ maxHeight: 108 }}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setNoteText(myNote?.text || '');
              setNoteEmoji(myNote?.emoji || '✨');
              setNoteModalOpen(true);
            }}
            style={{ alignItems: 'center', width: 70 }}
          >
            <View
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                paddingHorizontal: 8,
                paddingVertical: 4,
                marginBottom: -8,
                zIndex: 2,
                maxWidth: 74,
              }}
            >
              <Text numberOfLines={1} style={{ fontSize: 9, fontWeight: '700', color: myNote ? colors.text : colors.textMuted }}>
                {myNote ? `${myNote.emoji} ${myNote.text}` : 'Your note'}
              </Text>
            </View>
            <Avatar uri={getAvatar(user)} size={50} />
            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, marginTop: 3 }}>
              {myNote ? 'Edit note' : '+ Note'}
            </Text>
          </TouchableOpacity>

          {otherNotes.map((n) => (
            <TouchableOpacity
              key={n.id}
              activeOpacity={0.85}
              onPress={() => handleStartChatWithUser(n.user)}
              style={{ alignItems: 'center', width: 70 }}
            >
              <View
                style={{
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.primary + '55',
                  borderRadius: 12,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  marginBottom: -8,
                  zIndex: 2,
                  maxWidth: 74,
                }}
              >
                <Text numberOfLines={1} style={{ fontSize: 9, fontWeight: '700', color: colors.text }}>
                  {n.emoji} {n.text}
                </Text>
              </View>
              <Avatar uri={getAvatar(n.user)} size={50} online={isOnline(n.user)} />
              <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '600', color: colors.textSecondary, marginTop: 3 }}>
                {n.user.username}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Search Bar */}
        <View className="px-4 pt-2 pb-2">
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
                loadConversations(activeTab, text);
              }}
            />
          </View>
        </View>

        {/* Filter Pills (All / Unread / Pinned / Groups / Archived) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, gap: 8 }}
          style={{ maxHeight: 44 }}
        >
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.key;
            const badge =
              tab.key === 'unread' && counts.unread > 0
                ? counts.unread
                : tab.key === 'archived' && counts.archived > 0
                ? counts.archived
                : 0;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.85}
                onPress={() => {
                  setActiveTab(tab.key);
                  setLoading(true);
                  loadConversations(tab.key, query);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: active ? colors.primary : colors.card,
                  borderWidth: 1,
                  borderColor: active ? colors.primary : colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: active ? '#FFFFFF' : colors.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>
                {badge > 0 ? (
                  <View
                    style={{
                      marginLeft: 6,
                      minWidth: 18,
                      height: 18,
                      borderRadius: 9,
                      backgroundColor: active ? 'rgba(255,255,255,0.28)' : colors.soft,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: 4,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: active ? '#FFFFFF' : colors.primary }}>
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Conversations List */}
        {loading ? (
          <ChatListSkeleton />
        ) : connectionLost ? (
          <ConnectionLost onRetry={() => { setLoading(true); loadConversations(activeTab, query); }} />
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
                  loadNotes();
                }}
                tintColor={colors.primary}
              />
            }
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 8 }}
            ListEmptyComponent={
              <View
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 24,
                  padding: 40,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: colors.border,
                  marginTop: 8,
                }}
              >
                <Ionicons name="chatbubbles-outline" size={34} color={colors.textMuted} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 8 }}>
                  No {activeTab === 'all' ? 'chats' : activeTab} found
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4, textAlign: 'center' }}>
                  Tap the compose button to start a chat or create a group.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMissed =
                String(item.lastMessage || '').toLowerCase().includes('missed') &&
                String(item.lastMessage || '').toLowerCase().includes('call');
              return (
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() =>
                    navigation.navigate('ChatDetail', {
                      conversationId: item.conversationId,
                      otherUser: { ...item.user, online: isOnline(item.user) },
                      isGroup: item.isGroup,
                    })
                  }
                  onLongPress={() => setActionConv(item)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: colors.card,
                    borderRadius: 20,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderWidth: 1,
                    borderColor: item.unread > 0 ? colors.primary + '55' : colors.border,
                  }}
                >
                  <Avatar
                    uri={getAvatar(item.user)}
                    size={50}
                    online={!item.isGroup && isOnline(item.user)}
                  />
                  <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 14,
                          fontWeight: '800',
                          color: colors.text,
                          flexShrink: 1,
                        }}
                      >
                        {item.user?.name || item.user?.username || 'ChatPix User'}
                      </Text>
                      {item.user?.verified ? <VerifiedBadge size={13} /> : null}
                      {item.isFavourite ? (
                        <Ionicons name="star" size={12} color="#F59E0B" style={{ marginLeft: 4 }} />
                      ) : null}
                      {item.isPinned ? (
                        <Ionicons name="pin" size={12} color={colors.primary} style={{ marginLeft: 4 }} />
                      ) : null}
                      {item.isMuted ? (
                        <Ionicons name="volume-mute" size={12} color={colors.textMuted} style={{ marginLeft: 4 }} />
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        marginTop: 3,
                        fontWeight: item.unread > 0 ? '700' : '500',
                        color: item.draft
                          ? '#10B981'
                          : isMissed
                          ? '#EF4444'
                          : item.unread > 0
                          ? colors.text
                          : colors.textMuted,
                      }}
                    >
                      {item.draft ? `Draft: ${item.draft}` : item.lastMessage}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 5 }}>
                    <Text style={{ fontSize: 11, color: item.unread > 0 ? colors.primary : colors.textMuted, fontWeight: item.unread > 0 ? '700' : '500' }}>
                      {item.time}
                    </Text>
                    {item.unread > 0 ? (
                      <View
                        style={{
                          minWidth: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: colors.primary,
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingHorizontal: 5,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>
                          {item.unread > 99 ? '99+' : item.unread}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>

      {/* New Chat / Group Modal */}
      <Modal visible={newChatOpen} transparent animationType="slide" onRequestClose={() => setNewChatOpen(false)}>
        <TouchableOpacity className="flex-1 bg-black/50" activeOpacity={1} onPress={() => setNewChatOpen(false)} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%', minHeight: '48%', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View className="items-center mb-3"><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
          <View className="flex-row items-center justify-between mb-3">
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>New Message</Text>
            <TouchableOpacity onPress={handleOpenGroupModal} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.soft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
              <Ionicons name="people" size={14} color={colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, marginLeft: 5 }}>New Group</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderRadius: 999, paddingHorizontal: 14, height: 42, marginBottom: 10 }}>
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput style={{ flex: 1, marginLeft: 8, fontSize: 14, color: colors.text, outlineStyle: 'none' }} placeholder="Search username..." placeholderTextColor={colors.textMuted} value={userQuery} onChangeText={handleSearchUsers} />
          </View>
          {searchingUsers ? (
            <UserListSkeleton count={5} />
          ) : (
            <FlatList
              data={foundUsers}
              keyExtractor={(u) => u.id}
              renderItem={({ item }) => (
                <TouchableOpacity onPress={() => handleStartChatWithUser(item)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}>
                  <Avatar uri={getAvatar(item)} size={42} online={isOnline(item)} />
                  <View style={{ marginLeft: 12, flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>@{item.username}</Text>
                  </View>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>

      {/* Create Group Modal */}
      <Modal visible={groupOpen} transparent animationType="slide" onRequestClose={() => setGroupOpen(false)}>
        <TouchableOpacity className="flex-1 bg-black/50" activeOpacity={1} onPress={() => setGroupOpen(false)} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '78%', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View className="items-center mb-3"><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 10 }}>Create Group Chat</Text>
          <TextInput
            style={{ backgroundColor: colors.inputBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: colors.text, marginBottom: 12, outlineStyle: 'none' }}
            placeholder="Group name (e.g. Friends, Study Group)"
            placeholderTextColor={colors.textMuted}
            value={groupName}
            onChangeText={setGroupName}
          />
          <FlatList
            data={foundUsers}
            keyExtractor={(u) => u.id}
            style={{ maxHeight: 260 }}
            renderItem={({ item }) => {
              const selected = groupMembers.includes(item.userId || item.id);
              return (
                <TouchableOpacity
                  onPress={() => {
                    const id = item.userId || item.id;
                    setGroupMembers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9 }}
                >
                  <Avatar uri={getAvatar(item)} size={38} />
                  <Text style={{ flex: 1, marginLeft: 10, fontSize: 14, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                  <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? colors.primary : colors.textMuted} />
                </TouchableOpacity>
              );
            }}
          />
          <TouchableOpacity
            onPress={handleCreateGroup}
            disabled={creatingGroup}
            style={{ marginTop: 14, backgroundColor: colors.primary, borderRadius: 999, paddingVertical: 13, alignItems: 'center' }}
          >
            {creatingGroup ? <ActivityIndicator color="#FFFFFF" /> : <Text className="text-white font-extrabold text-sm">Create Group ({groupMembers.length})</Text>}
          </TouchableOpacity>
        </View>
      </Modal>

      {/* 24h Note Composer Modal */}
      <Modal visible={noteModalOpen} transparent animationType="fade" onRequestClose={() => setNoteModalOpen(false)}>
        <TouchableOpacity className="flex-1 bg-black/55 justify-center items-center px-6" activeOpacity={1} onPress={() => setNoteModalOpen(false)}>
          <TouchableOpacity activeOpacity={1} style={{ width: '100%', maxWidth: 380, backgroundColor: colors.card, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 4 }}>Share a 24h Note</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 12 }}>Visible above your chat avatar for 24 hours.</Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {NOTE_EMOJIS.map((em) => (
                <TouchableOpacity key={em} onPress={() => setNoteEmoji(em)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: noteEmoji === em ? colors.soft : colors.cardAlt, alignItems: 'center', justifyContent: 'center', borderWidth: noteEmoji === em ? 1 : 0, borderColor: colors.primary }}>
                  <Text>{em}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={{ backgroundColor: colors.inputBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 14, outlineStyle: 'none' }}
              placeholder="What's on your mind?"
              placeholderTextColor={colors.textMuted}
              maxLength={80}
              value={noteText}
              onChangeText={setNoteText}
            />
            <View className="flex-row gap-2">
              {myNote ? (
                <TouchableOpacity onPress={() => handleDeleteNote(myNote.noteId)} style={{ flex: 1, backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2', borderRadius: 999, paddingVertical: 11, alignItems: 'center' }}>
                  <Text style={{ color: '#EF4444', fontWeight: '700', fontSize: 13 }}>Delete</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={handleSaveNote} disabled={savingNote} style={{ flex: 2, backgroundColor: colors.primary, borderRadius: 999, paddingVertical: 11, alignItems: 'center' }}>
                {savingNote ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text className="text-white font-extrabold text-sm">Post Note</Text>}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Starred Messages Modal */}
      <Modal visible={starredOpen} transparent animationType="slide" onRequestClose={() => setStarredOpen(false)}>
        <TouchableOpacity className="flex-1 bg-black/50" activeOpacity={1} onPress={() => setStarredOpen(false)} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '72%', minHeight: '40%', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View className="items-center mb-3"><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 12 }}>Starred Messages</Text>
          {loadingStarred ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
          ) : (
            <FlatList
              data={starredMsgs}
              keyExtractor={(m) => m.id}
              ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 32 }}>Long-press any message and tap Star to bookmark it.</Text>}
              renderItem={({ item }) => (
                <View style={{ backgroundColor: colors.cardAlt, borderRadius: 16, padding: 12, marginBottom: 8 }}>
                  <Text style={{ color: colors.text, fontSize: 14 }}>{item.text || (item.mediaUrl ? '📷 Photo' : item.type)}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 10, marginTop: 4 }}>{item.time}</Text>
                </View>
              )}
            />
          )}
        </View>
      </Modal>

      {/* Call History Modal */}
      <Modal visible={callsOpen} transparent animationType="slide" onRequestClose={() => setCallsOpen(false)}>
        <TouchableOpacity className="flex-1 bg-black/50" activeOpacity={1} onPress={() => setCallsOpen(false)} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '72%', minHeight: '40%', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View className="items-center mb-3"><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 12 }}>Call History</Text>
          {loadingCalls ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
          ) : (
            <FlatList
              data={callLogs}
              keyExtractor={(c) => c.id}
              ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 32 }}>No recent calls yet.</Text>}
              renderItem={({ item }) => (
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}>
                  <Avatar uri={getAvatar(item.user)} size={42} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: item.isMissed ? '#EF4444' : colors.text }}>{item.user.name}</Text>
                    <Text style={{ fontSize: 11, color: item.isMissed ? '#EF4444' : colors.textMuted }}>{item.text} · {item.time}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setCallsOpen(false);
                      startCallSession({
                        conversationId: item.conversationId,
                        otherUser: item.user,
                        callType: item.isVideo ? 'video' : 'audio',
                        direction: 'outgoing',
                      });
                    }}
                    style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Ionicons name={item.isVideo ? 'videocam' : 'call'} size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              )}
            />
          )}
        </View>
      </Modal>

      {/* Long-Press Action Sheet */}
      <Modal visible={Boolean(actionConv)} transparent animationType="slide" onRequestClose={() => setActionConv(null)}>
        <TouchableOpacity className="flex-1 bg-black/50" activeOpacity={1} onPress={() => setActionConv(null)} />
        {actionConv ? (
          <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, borderTopWidth: 1, borderTopColor: colors.border }}>
            <View className="items-center mb-3"><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 12 }}>{actionConv.user?.name}</Text>
            {[
              { icon: 'pin-outline', label: actionConv.isPinned ? 'Unpin chat' : 'Pin chat', action: 'pin' },
              { icon: 'star-outline', label: actionConv.isFavourite ? 'Remove Favourite' : 'Add to Favourites', action: 'favourite' },
              { icon: 'volume-mute-outline', label: actionConv.isMuted ? 'Unmute chat' : 'Mute chat', action: 'mute' },
              { icon: 'archive-outline', label: actionConv.isArchived ? 'Unarchive chat' : 'Archive chat', action: 'archive' },
            ].map((row) => (
              <TouchableOpacity
                key={row.action}
                onPress={() => handleToggleFlag(actionConv, row.action, row.label)}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}
              >
                <Ionicons name={row.icon} size={20} color={colors.text} />
                <Text style={{ marginLeft: 12, fontSize: 14, fontWeight: '700', color: colors.text }}>{row.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}
