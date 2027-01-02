import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import TypingBubble from '../../../../components/TypingBubble';
import { ChatMessagesSkeleton } from '../../../../components/Skeleton';
import { connectSocket } from '../../../../utils/socketClient';
import { useAppTheme } from '../../../../utils/theme';
import { startCallSession } from '../../call/callSession';
import { downloadPostImage } from '../../../home/feed/utils/downloadPost';
import {
  deleteMessageApi,
  editMessageApi,
  fetchMessagesApi,
  markConversationSeenApi,
  reactToMessageApi,
  sendMessageApi,
  toggleConversationFlagApi,
} from '../api/chatApi';

const CHAT_THEMES = [
  { key: 'blue', label: 'Royal Blue', color: '#2563EB' },
  { key: 'sky', label: 'Ocean Sky', color: '#0EA5E9' },
  { key: 'midnight', label: 'Midnight', color: '#1E293B' },
  { key: 'violet', label: 'Violet', color: '#7C3AED' },
  { key: 'rose', label: 'Sunset', color: '#E11D48' },
];

const DISAPPEAR_OPTIONS = [
  { key: 'off', label: 'Off' },
  { key: '24h', label: '24h' },
  { key: '7d', label: '7d' },
];

const formatLocalTime = (createdAt, fallback = '') => {
  if (!createdAt) return fallback;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const REACTION_EMOJIS = ['\u2764\uFE0F', '\uD83D\uDE02', '\uD83D\uDC4D', '\uD83D\uDD25', '\uD83D\uDE2E', '\uD83D\uDE22'];

export default function ChatDetailScreen({ route, navigation, user }) {
  const { isDark, colors } = useAppTheme();
  const { conversationId, otherUser } = route.params || {};
  const myUserId = user?.userId || user?.id || '';

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const [otherOnline, setOtherOnline] = useState(Boolean(otherUser?.online));
  const [isSelfOffline, setIsSelfOffline] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [selectedMsg, setSelectedMsg] = useState(null);
  const [sendingImage, setSendingImage] = useState(false);
  const [toast, setToast] = useState(null);

  // Instagram-style chat settings & in-chat search
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [themeColor, setThemeColor] = useState(colors.primary);
  const [isMuted, setIsMuted] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [disappearMode, setDisappearMode] = useState('off');
  const [previewImageMsg, setPreviewImageMsg] = useState(null);
  const [downloadingImage, setDownloadingImage] = useState(false);

  const handleDownloadChatImage = async () => {
    if (!previewImageMsg?.mediaUrl || downloadingImage) return;
    setDownloadingImage(true);
    try {
      const result = await downloadPostImage({
        id: previewImageMsg.id || Date.now(),
        image: previewImageMsg.mediaUrl,
      });
      showToast(`Saved to ${result.path}`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not download image.', 'error');
    } finally {
      setDownloadingImage(false);
    }
  };

  const listRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  useEffect(() => {
    if (isOtherTyping) {
      const t = setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 120);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [isOtherTyping]);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const res = await fetchMessagesApi(conversationId);
        setMessages(res.messages);
        await markConversationSeenApi(conversationId);
      } catch (err) {
        showToast(err.message || 'Could not load messages.', 'error');
      } finally {
        setLoading(false);
      }
    };
    if (conversationId) {
      loadHistory();
    }
  }, [conversationId]);

  // Real-time Socket.IO room events
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindSocket = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;

      activeSocket.emit('join_conversation', { conversationId });

      activeSocket.on('receive_message', (msg) => {
        if (msg.conversationId !== conversationId) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          // Swap matching optimistic bubble smoothly with the real server message (zero flicker/stuck Sending)
          if (msg.senderId === myUserId) {
            const tempIdx = prev.findIndex(
              (m) =>
                m.isOptimistic &&
                m.senderId === myUserId &&
                m.text === msg.text
            );
            if (tempIdx >= 0) {
              const next = [...prev];
              next[tempIdx] = msg;
              return next;
            }
          }
          return [...prev, msg];
        });
        if (msg.senderId !== myUserId) {
          markConversationSeenApi(conversationId).catch(() => {});
        }
        setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
      });

      activeSocket.on('typing_start', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setIsOtherTyping(true);
          setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
        }
      });

      activeSocket.on('typing_stop', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setIsOtherTyping(false);
        }
      });

      activeSocket.on('message_delivered', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.deliveredTo?.includes(userId)
                ? m
                : { ...m, deliveredTo: [...(m.deliveredTo || []), userId] }
            )
          );
        }
      });

      activeSocket.on('message_seen', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.seenBy?.includes(userId)
                ? m
                : {
                    ...m,
                    deliveredTo: m.deliveredTo?.includes(userId)
                      ? m.deliveredTo
                      : [...(m.deliveredTo || []), userId],
                    seenBy: [...(m.seenBy || []), userId],
                  }
            )
          );
        }
      });

      activeSocket.on('message_reaction', ({ messageId, reactions }) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
        );
      });

      activeSocket.on('message_edit', (updated) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
        );
      });

      activeSocket.on('message_delete', ({ messageId }) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, isDeleted: true, text: 'This message was unsent', mediaUrl: '' }
              : m
          )
        );
      });

      activeSocket.on('user_online', ({ userId }) => {
        if (userId === (otherUser?.userId || otherUser?.id)) setOtherOnline(true);
      });
      activeSocket.on('user_offline', ({ userId }) => {
        if (userId === (otherUser?.userId || otherUser?.id)) {
          setOtherOnline(false);
          setIsOtherTyping(false);
        }
      });
      activeSocket.on('online_users', ({ userIds = [] }) => {
        const targetId = otherUser?.userId || otherUser?.id;
        setOtherOnline(Boolean(targetId && userIds.includes(targetId)));
      });
      activeSocket.on('connect', () => {
        setIsSelfOffline(false);
        activeSocket.emit('join_conversation', { conversationId });
      });
      activeSocket.on('disconnect', () => {
        setIsSelfOffline(true);
        setOtherOnline(false);
        setIsOtherTyping(false);
      });
      activeSocket.on('connect_error', () => {
        setIsSelfOffline(true);
        setOtherOnline(false);
        setIsOtherTyping(false);
      });

      setIsSelfOffline(!activeSocket.connected);
    };

    bindSocket();

    // Instant offline/online detection on Web browser
    const handleWebOffline = () => {
      setIsSelfOffline(true);
      setOtherOnline(false);
      setIsOtherTyping(false);
    };
    const handleWebOnline = () => {
      setIsSelfOffline(false);
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('offline', handleWebOffline);
      window.addEventListener('online', handleWebOnline);
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        handleWebOffline();
      }
    }

    return () => {
      mounted = false;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('offline', handleWebOffline);
        window.removeEventListener('online', handleWebOnline);
      }
      if (activeSocket) {
        activeSocket.emit('leave_conversation', { conversationId });
        activeSocket.off('receive_message');
        activeSocket.off('typing_start');
        activeSocket.off('typing_stop');
        activeSocket.off('message_delivered');
        activeSocket.off('message_seen');
        activeSocket.off('message_reaction');
        activeSocket.off('message_edit');
        activeSocket.off('message_delete');
        activeSocket.off('user_online');
        activeSocket.off('user_offline');
        activeSocket.off('online_users');
        activeSocket.off('connect');
        activeSocket.off('disconnect');
        activeSocket.off('connect_error');
      }
    };
  }, [conversationId, myUserId, otherUser?.id, otherUser?.userId]);

  const emitTyping = async (value) => {
    setText(value);
    const sock = await connectSocket();
    if (!sock) return;
    sock.emit('typing_start', { conversationId });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      sock.emit('typing_stop', { conversationId });
    }, 1400);
  };

  const deliverMessage = async (tempId, cleanText, replyPayload) => {
    const replaceWithReal = (realMsg) => {
      setMessages((prev) => {
        const filtered = prev.filter((m) => m.id !== tempId && m.id !== realMsg.id);
        return [...filtered, realMsg];
      });
      setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
    };

    const markFailed = () => {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, localStatus: 'failed' } : m))
      );
    };

    // If browser/device explicitly offline -> mark failed immediately so Retry shows right away
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false
    ) {
      setIsSelfOffline(true);
      setOtherOnline(false);
      markFailed();
      return;
    }

    const sock = await connectSocket();
    if (sock && sock.connected) {
      let acked = false;
      const failTimer = setTimeout(() => {
        if (!acked) markFailed();
      }, 6000);

      sock.emit(
        'send_message',
        { conversationId, text: cleanText, type: 'text', replyTo: replyPayload },
        (ack) => {
          acked = true;
          clearTimeout(failTimer);
          if (ack?.success && ack?.message) {
            setIsSelfOffline(false);
            replaceWithReal(ack.message);
          } else {
            markFailed();
          }
        }
      );
      return;
    }

    // Fallback to REST API if Socket.IO is temporarily disconnected
    try {
      const msg = await sendMessageApi(conversationId, {
        text: cleanText,
        type: 'text',
        replyTo: replyPayload,
      });
      if (msg) {
        setIsSelfOffline(false);
        replaceWithReal(msg);
      } else {
        markFailed();
      }
    } catch {
      markFailed();
    }
  };

  const handleRetryMessage = (failedMsg) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === failedMsg.id ? { ...m, localStatus: 'sending' } : m
      )
    );
    deliverMessage(failedMsg.id, failedMsg.text, failedMsg.replyTo || null);
  };

  const handleSend = async () => {
    const clean = text.trim();
    if (!clean) return;

    setText('');
    const sock = await connectSocket();
    if (sock?.connected) {
      sock.emit('typing_stop', { conversationId });
    }

    if (editingMsg) {
      try {
        const updated = await editMessageApi(editingMsg.id, clean);
        if (updated) {
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
          );
        }
        setEditingMsg(null);
      } catch (err) {
        showToast(err.message || 'Could not edit message.', 'error');
      }
      return;
    }

    const replyPayload = replyTo
      ? {
          messageId: replyTo.id,
          senderId: replyTo.senderId,
          text: replyTo.text,
        }
      : null;

    setReplyTo(null);

    // Optimistic message bubble appears IMMEDIATELY in chat (even while offline!)
    const tempId = `TEMP_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        conversationId,
        senderId: myUserId,
        type: 'text',
        text: clean,
        replyTo: replyPayload,
        deliveredTo: [myUserId],
        seenBy: [myUserId],
        time: nowTime,
        createdAt: new Date().toISOString(),
        localStatus: 'sending',
        isOptimistic: true,
      },
    ]);
    setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 50);

    await deliverMessage(tempId, clean, replyPayload);
  };

  const handlePickImage = async () => {
    setSendingImage(true);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showToast('Photo permission required.', 'error');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.55,
        base64: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const dataUri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;

      if (!dataUri) return;
      const msg = await sendMessageApi(conversationId, {
        type: 'image',
        mediaUrl: dataUri,
        text: '',
      });
      if (msg) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      }
      setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
    } catch (err) {
      showToast(err.message || 'Could not send photo.', 'error');
    } finally {
      setSendingImage(false);
    }
  };

  const handleReact = async (emoji) => {
    if (!selectedMsg) return;
    const targetId = selectedMsg.id;
    setSelectedMsg(null);
    try {
      const reactions = await reactToMessageApi(targetId, emoji);
      setMessages((prev) =>
        prev.map((m) => (m.id === targetId ? { ...m, reactions } : m))
      );
    } catch (err) {
      showToast(err.message || 'Could not react.', 'error');
    }
  };

  const handleDelete = async (msg) => {
    setSelectedMsg(null);
    try {
      await deleteMessageApi(msg.id);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? { ...m, isDeleted: true, text: 'This message was unsent', mediaUrl: '' }
            : m
        )
      );
      showToast('Message unsent.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not unsend message.', 'error');
    }
  };

  const handleCopy = (msg) => {
    setSelectedMsg(null);
    if (Platform.OS === 'web' && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(msg.text || '').catch(() => {});
    }
    showToast('Copied!', 'success');
  };

  const handleToggleSetting = async (action) => {
    try {
      await toggleConversationFlagApi(conversationId, action);
      if (action === 'mute') {
        setIsMuted((prev) => {
          showToast(!prev ? 'Notifications muted' : 'Notifications unmuted', 'success');
          return !prev;
        });
      } else if (action === 'pin') {
        setIsPinned((prev) => {
          showToast(!prev ? 'Chat pinned' : 'Chat unpinned', 'success');
          return !prev;
        });
      } else if (action === 'archive') {
        setSettingsOpen(false);
        showToast('Chat archived', 'info');
        navigation.goBack();
      }
    } catch (err) {
      showToast(err.message || 'Could not update chat setting.', 'error');
    }
  };

  const startCall = (callType) => {
    setSettingsOpen(false);
    startCallSession({
      conversationId,
      otherUser: { ...otherUser, online: otherOnline },
      callType,
      direction: 'outgoing',
    });
  };

  const visibleMessages = searchText.trim()
    ? messages.filter((m) =>
        String(m.text || '')
          .toLowerCase()
          .includes(searchText.trim().toLowerCase())
      )
    : messages;

  const reversedMessages = [...visibleMessages].reverse();

  const otherAvatar =
    otherUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      otherUser?.name || otherUser?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Instagram-style Header with Voice Call, Video Call & Info/Settings */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View
          style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-3 py-2.5"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <TouchableOpacity onPress={() => navigation.goBack()} className="mr-1.5 p-1">
              <Ionicons name="arrow-back" size={23} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('UserProfile', {
                  userId: otherUser?.userId || otherUser?.id,
                })
              }
              activeOpacity={0.8}
              className="flex-row items-center flex-1"
            >
              <Avatar uri={otherAvatar} size={38} online={!isSelfOffline && otherOnline} />
              <View className="ml-2.5 flex-1">
                <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                  {otherUser?.name || otherUser?.username || 'Chat'}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: isSelfOffline
                      ? colors.textMuted
                      : isOtherTyping
                      ? colors.primary
                      : otherOnline
                      ? '#10B981'
                      : colors.textMuted,
                  }}
                >
                  {isSelfOffline
                    ? 'Offline'
                    : isOtherTyping
                    ? 'typing...'
                    : otherOnline
                    ? 'Active now'
                    : 'Offline'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center gap-1">
            <TouchableOpacity
              onPress={() => startCall('audio')}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="call-outline" size={19} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => startCall('video')}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="videocam-outline" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setSettingsOpen(true)}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="information-circle-outline" size={21} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {searchOpen && (
          <View
            style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}
            className="flex-row items-center px-3 pb-2.5"
          >
            <View className="flex-1 flex-row items-center bg-slate-100 dark:bg-[#1E293B] rounded-full px-3.5 h-9">
              <Ionicons name="search" size={15} color="#64748B" />
              <TextInput
                className="flex-1 ml-2 text-xs text-gray-900 dark:text-slate-50"
                placeholder="Search in conversation..."
                placeholderTextColor="#94A3B8"
                value={searchText}
                onChangeText={setSearchText}
                autoFocus
                style={{ outlineStyle: 'none' }}
              />
            </View>
            <TouchableOpacity
              onPress={() => {
                setSearchText('');
                setSearchOpen(false);
              }}
              className="ml-2 px-2 py-1"
            >
              <Text className="text-xs font-bold text-chatpie-primary">Done</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {loading ? (
          <ChatMessagesSkeleton />
        ) : (
          <FlatList
            ref={listRef}
            data={reversedMessages}
            inverted
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: 14,
              paddingTop: 28,
              paddingBottom: 14,
              gap: 10,
            }}
            ListHeaderComponent={
              isOtherTyping ? (
                <TypingBubble avatarUri={otherAvatar} color={themeColor} />
              ) : null
            }
            ListEmptyComponent={
              <View style={{ transform: [{ scaleY: -1 }] }} className="items-center py-20">
                <Avatar uri={otherAvatar} size={64} />
                <Text className="text-sm font-bold text-gray-800 dark:text-slate-100 mt-3">
                  {otherUser?.name || otherUser?.username}
                </Text>
                <Text className="text-xs text-gray-400 mt-1">
                  Send a message to start chatting in real time.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const isMe = item.senderId === myUserId;
              const isLastMessage = index === 0;
              const isLastMyMessage =
                isMe &&
                reversedMessages
                  .slice(0, index)
                  .every((m) => m.senderId !== myUserId);
              const isSeen =
                isMe &&
                Array.isArray(item.seenBy) &&
                item.seenBy.some((id) => id !== myUserId);
              const isDelivered =
                isSeen ||
                (isMe &&
                  Array.isArray(item.deliveredTo) &&
                  item.deliveredTo.some((id) => id !== myUserId));

              // Instagram / WhatsApp-style centered Call Log Pill (started / ended / missed)
              if (item.type === 'call') {
                const lower = String(item.text || '').toLowerCase();
                const isVideoLog = lower.includes('video');
                const isMissed = lower.includes('missed');
                return (
                  <View className="items-center my-1.5">
                    <View
                      style={{
                        backgroundColor: isMissed
                          ? isDark
                            ? 'rgba(239,68,68,0.16)'
                            : '#FEF2F2'
                          : colors.card,
                        borderColor: isMissed
                          ? isDark
                            ? 'rgba(239,68,68,0.4)'
                            : '#FECACA'
                          : colors.border,
                      }}
                      className="flex-row items-center px-3.5 py-1.5 rounded-full border"
                    >
                      <Ionicons
                        name={isVideoLog ? 'videocam' : 'call'}
                        size={13}
                        color={isMissed ? '#EF4444' : colors.primary}
                      />
                      <Text
                        style={{
                          color: isMissed ? '#EF4444' : colors.text,
                        }}
                        className="text-xs font-bold ml-1.5"
                      >
                        {item.text}
                      </Text>
                      <Text
                        style={{ color: colors.textMuted }}
                        className="text-[10px] ml-2"
                      >
                        {formatLocalTime(item.createdAt, item.time)}
                      </Text>
                    </View>
                  </View>
                );
              }

              return (
                <View>
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onLongPress={() => !item.isDeleted && setSelectedMsg(item)}
                    className={`flex-row ${isMe ? 'justify-end' : 'justify-start'}`}
                  >
                    <View className="max-w-[78%]">
                      <View
                        style={
                          item.isDeleted
                            ? {
                                backgroundColor: colors.cardAlt,
                                borderWidth: 1,
                                borderColor: colors.border,
                              }
                            : isMe
                            ? { backgroundColor: themeColor }
                            : {
                                backgroundColor: colors.card,
                                borderWidth: 1,
                                borderColor: colors.border,
                              }
                        }
                        className={`rounded-2xl overflow-hidden ${
                          item.mediaUrl ? 'p-1.5' : 'px-4 py-2.5'
                        } ${
                          item.isDeleted
                            ? ''
                            : isMe
                            ? 'rounded-br-sm'
                            : 'rounded-bl-sm'
                        }`}
                      >
                        {item.replyTo ? (
                          <View
                            style={{
                              backgroundColor: isMe
                                ? 'rgba(0,0,0,0.16)'
                                : colors.cardAlt,
                            }}
                            className="rounded-lg px-2.5 py-1.5 mb-1.5"
                          >
                            <Text
                              numberOfLines={1}
                              style={{
                                color: isMe
                                  ? 'rgba(255,255,255,0.9)'
                                  : colors.textSecondary,
                              }}
                              className="text-[11px]"
                            >
                              {item.replyTo.text}
                            </Text>
                          </View>
                        ) : null}

                        {item.mediaUrl ? (
                          <TouchableOpacity
                            activeOpacity={0.9}
                            onPress={() => setPreviewImageMsg(item)}
                            onLongPress={() => !item.isDeleted && setSelectedMsg(item)}
                          >
                            <Image
                              source={{ uri: item.mediaUrl }}
                              style={{ width: 220, height: 220, borderRadius: 14 }}
                              resizeMode="cover"
                            />
                          </TouchableOpacity>
                        ) : null}

                        {item.text ? (
                          <Text
                            style={{
                              color: item.isDeleted
                                ? colors.textMuted
                                : isMe
                                ? '#FFFFFF'
                                : colors.text,
                            }}
                            className={`text-sm leading-5 ${
                              item.isDeleted ? 'italic' : ''
                            } ${item.mediaUrl ? 'px-2 pt-1.5' : ''}`}
                          >
                            {item.text}
                          </Text>
                        ) : null}

                        <View className={`flex-row items-center justify-end mt-1 gap-1 ${item.mediaUrl ? 'px-2 pb-1' : ''}`}>
                          {item.isEdited && !item.isDeleted ? (
                            <Text
                              style={{
                                color: isMe
                                  ? 'rgba(255,255,255,0.72)'
                                  : colors.textMuted,
                              }}
                              className="text-[9px]"
                            >
                              edited
                            </Text>
                          ) : null}
                          <Text
                            style={{
                              color: item.isDeleted
                                ? colors.textMuted
                                : isMe
                                ? 'rgba(255,255,255,0.78)'
                                : colors.textMuted,
                            }}
                            className="text-[10px]"
                          >
                            {formatLocalTime(item.createdAt, item.time)}
                          </Text>
                          {isMe && !item.isDeleted && (
                            <Ionicons
                              name={
                                item.localStatus === 'failed'
                                  ? 'alert-circle'
                                  : isDelivered
                                  ? 'checkmark-done'
                                  : 'checkmark'
                              }
                              size={13}
                              color={
                                item.localStatus === 'failed'
                                  ? '#FCA5A5'
                                  : isSeen
                                  ? '#BAE6FD'
                                  : 'rgba(255,255,255,0.75)'
                              }
                            />
                          )}
                        </View>
                      </View>

                      {/* Reactions pill */}
                      {item.reactions?.length > 0 && (
                        <View
                          style={{
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                          }}
                          className={`flex-row border rounded-full px-2 py-0.5 -mt-2 self-${
                            isMe ? 'end' : 'start'
                          }`}
                        >
                          <Text className="text-xs">
                            {item.reactions.map((r) => r.emoji).join(' ')}
                          </Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>

                  {/* Failed Retry button (WhatsApp-style when sent while offline) */}
                  {isMe && item.localStatus === 'failed' && !item.isDeleted && (
                    <TouchableOpacity
                      onPress={() => handleRetryMessage(item)}
                      activeOpacity={0.75}
                      className="flex-row items-center justify-end mt-1 pr-0.5 gap-1"
                    >
                      <Ionicons name="alert-circle" size={13} color="#EF4444" />
                      <Text className="text-[11px] font-bold text-red-500">
                        Failed {'\u00B7'} Tap to retry
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* WhatsApp / Instagram-style Sent / Delivered / Seen status under latest sent message */}
                  {isLastMyMessage && !item.isDeleted && item.localStatus !== 'failed' && (
                    <View className="flex-row items-center justify-end mt-1 pr-0.5 gap-1">
                      {isSeen ? (
                        <>
                          <Image
                            source={{ uri: otherAvatar }}
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 7,
                              backgroundColor: '#E2E8F0',
                            }}
                          />
                          <Text className="text-[11px] font-semibold text-sky-600">
                            Seen
                          </Text>
                        </>
                      ) : isDelivered ? (
                        <Text className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Delivered
                        </Text>
                      ) : isLastMessage ? (
                        <Text className="text-[11px] font-medium text-slate-400">
                          Sent
                        </Text>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            }}
          />
        )}

        {/* Reply / Edit Banner */}
        {(replyTo || editingMsg) && (
          <View className="flex-row items-center justify-between px-4 py-2 bg-blue-50 dark:bg-[#1E293B] border-t border-blue-100 dark:border-slate-700">
            <View className="flex-1 mr-2">
              <Text className="text-[11px] font-bold text-chatpie-primary">
                {editingMsg ? 'Editing message' : 'Replying to'}
              </Text>
              <Text numberOfLines={1} className="text-xs text-gray-600 dark:text-slate-300">
                {(editingMsg || replyTo).text}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setReplyTo(null);
                setEditingMsg(null);
                setText('');
              }}
            >
              <Ionicons name="close-circle" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Input Bar */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.card,
          }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.inputBg,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 6,
            }}
          >
            <TouchableOpacity
              onPress={handlePickImage}
              disabled={sendingImage}
              className="mr-2"
            >
              {sendingImage ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="image-outline" size={21} color={colors.primary} />
              )}
            </TouchableOpacity>
            <TextInput
              style={{
                flex: 1,
                fontSize: 14,
                color: colors.text,
                paddingVertical: 6,
                outlineStyle: 'none',
              }}
              placeholder="Message..."
              placeholderTextColor={colors.textMuted}
              value={text}
              onChangeText={emitTyping}
              onSubmitEditing={handleSend}
            />
          </View>
          <TouchableOpacity
            onPress={handleSend}
            style={{ backgroundColor: themeColor }}
            className="ml-2.5 w-10 h-10 rounded-full items-center justify-center"
          >
            <Ionicons name={editingMsg ? 'checkmark' : 'send'} size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Instagram-style Chat Info & Settings Modal */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/40 justify-end"
          activeOpacity={1}
          onPress={() => setSettingsOpen(false)}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: 32,
              borderTopWidth: isDark ? 1 : 0,
              borderTopColor: colors.border,
            }}
          >
            <View className="items-center mb-3">
              <View className="w-10 h-1 rounded-full bg-gray-300" />
            </View>

            {/* Profile Card */}
            <View className="items-center pb-4 border-b border-gray-100 dark:border-slate-800">
              <Avatar uri={otherAvatar} size={68} online={otherOnline} />
              <Text className="text-base font-extrabold text-gray-900 dark:text-slate-50 mt-2.5">
                {otherUser?.name || otherUser?.username || 'Chat User'}
              </Text>
              {otherUser?.username ? (
                <Text className="text-xs text-gray-500 dark:text-slate-400">@{otherUser.username}</Text>
              ) : null}

              {/* Quick Actions Row */}
              <View className="flex-row items-center justify-center gap-6 mt-4">
                <TouchableOpacity
                  onPress={() => {
                    setSettingsOpen(false);
                    navigation.navigate('UserProfile', {
                      userId: otherUser?.userId || otherUser?.id,
                    });
                  }}
                  className="items-center"
                >
                  <View className="w-11 h-11 rounded-full bg-slate-100 dark:bg-[#1E293B] items-center justify-center">
                    <Ionicons name="person-outline" size={20} color="#0F172A" />
                  </View>
                  <Text className="text-[11px] font-semibold text-gray-700 dark:text-slate-200 mt-1">
                    Profile
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => startCall('audio')}
                  className="items-center"
                >
                  <View className="w-11 h-11 rounded-full bg-blue-50 dark:bg-[#1E293B] items-center justify-center">
                    <Ionicons name="call-outline" size={20} color="#2563EB" />
                  </View>
                  <Text className="text-[11px] font-semibold text-gray-700 dark:text-slate-200 mt-1">
                    Audio
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => startCall('video')}
                  className="items-center"
                >
                  <View className="w-11 h-11 rounded-full bg-blue-50 dark:bg-[#1E293B] items-center justify-center">
                    <Ionicons name="videocam-outline" size={20} color="#2563EB" />
                  </View>
                  <Text className="text-[11px] font-semibold text-gray-700 dark:text-slate-200 mt-1">
                    Video
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setSettingsOpen(false);
                    setSearchOpen(true);
                  }}
                  className="items-center"
                >
                  <View className="w-11 h-11 rounded-full bg-slate-100 dark:bg-[#1E293B] items-center justify-center">
                    <Ionicons name="search" size={19} color="#0F172A" />
                  </View>
                  <Text className="text-[11px] font-semibold text-gray-700 dark:text-slate-200 mt-1">
                    Search
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Chat Theme Color Picker */}
            <View className="py-3.5 border-b border-gray-100 dark:border-slate-800">
              <Text className="text-xs font-extrabold text-gray-900 dark:text-slate-50 mb-2.5">
                Chat Theme
              </Text>
              <View className="flex-row items-center justify-between">
                {CHAT_THEMES.map((t) => {
                  const selected = themeColor === t.color;
                  return (
                    <TouchableOpacity
                      key={t.key}
                      onPress={() => {
                        setThemeColor(t.color);
                        showToast(`Theme changed to ${t.label}`, 'success');
                      }}
                      className="items-center"
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: t.color,
                          borderWidth: selected ? 3 : 0,
                          borderColor: '#BFDBFE',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {selected ? (
                          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                        ) : null}
                      </View>
                      <Text className="text-[10px] font-medium text-gray-500 dark:text-slate-400 mt-1">
                        {t.label.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Disappearing Messages Selector */}
            <View className="flex-row items-center justify-between py-3.5 border-b border-gray-100 dark:border-slate-800">
              <View className="flex-row items-center">
                <Ionicons name="timer-outline" size={20} color="#0F172A" />
                <Text className="ml-2.5 text-sm font-semibold text-gray-900 dark:text-slate-50">
                  Disappearing messages
                </Text>
              </View>
              <View className="flex-row gap-1.5">
                {DISAPPEAR_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() => {
                      setDisappearMode(opt.key);
                      showToast(
                        opt.key === 'off'
                          ? 'Disappearing messages off'
                          : `Messages disappear after ${opt.label}`,
                        'info'
                      );
                    }}
                    className={`px-2.5 py-1 rounded-full ${
                      disappearMode === opt.key
                        ? 'bg-chatpie-primary'
                        : 'bg-slate-100 dark:bg-[#1E293B]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        disappearMode === opt.key ? 'text-white' : 'text-gray-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Pin / Mute / Archive Actions */}
            <TouchableOpacity
              onPress={() => handleToggleSetting('pin')}
              className="flex-row items-center justify-between py-3"
            >
              <View className="flex-row items-center">
                <Ionicons name="pin-outline" size={20} color="#0F172A" />
                <Text className="ml-2.5 text-sm font-semibold text-gray-900 dark:text-slate-50">
                  Pin conversation
                </Text>
              </View>
              <Text className="text-xs font-bold text-chatpie-primary">
                {isPinned ? 'Pinned' : 'Off'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleToggleSetting('mute')}
              className="flex-row items-center justify-between py-3"
            >
              <View className="flex-row items-center">
                <Ionicons
                  name={isMuted ? 'volume-mute-outline' : 'notifications-outline'}
                  size={20}
                  color="#0F172A"
                />
                <Text className="ml-2.5 text-sm font-semibold text-gray-900 dark:text-slate-50">
                  Mute notifications
                </Text>
              </View>
              <Text className="text-xs font-bold text-chatpie-primary">
                {isMuted ? 'Muted' : 'On'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleToggleSetting('archive')}
              className="flex-row items-center py-3 mt-1 border-t border-gray-100 dark:border-slate-800"
            >
              <Ionicons name="archive-outline" size={20} color="#EF4444" />
              <Text className="ml-2.5 text-sm font-semibold text-red-500">
                Archive chat
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Message Actions Modal (React, Reply, Copy, Edit, Unsend) */}
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMsg(null)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/40 justify-end"
          activeOpacity={1}
          onPress={() => setSelectedMsg(null)}
        >
          <View className="bg-white dark:bg-[#111827] rounded-t-3xl px-5 pt-4 pb-8">
            <View className="flex-row justify-around pb-4 border-b border-gray-100 dark:border-slate-800 mb-3">
              {REACTION_EMOJIS.map((emoji) => (
                <TouchableOpacity key={emoji} onPress={() => handleReact(emoji)}>
                  <Text className="text-2xl">{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              onPress={() => {
                setReplyTo(selectedMsg);
                setSelectedMsg(null);
              }}
              className="flex-row items-center py-3"
            >
              <Ionicons name="return-up-back-outline" size={20} color="#374151" />
              <Text className="ml-3 text-sm font-semibold text-gray-800 dark:text-slate-100">Reply</Text>
            </TouchableOpacity>

            {selectedMsg?.text ? (
              <TouchableOpacity
                onPress={() => handleCopy(selectedMsg)}
                className="flex-row items-center py-3"
              >
                <Ionicons name="copy-outline" size={20} color="#374151" />
                <Text className="ml-3 text-sm font-semibold text-gray-800 dark:text-slate-100">Copy</Text>
              </TouchableOpacity>
            ) : null}

            {selectedMsg?.senderId === myUserId && selectedMsg?.text ? (
              <TouchableOpacity
                onPress={() => {
                  setEditingMsg(selectedMsg);
                  setText(selectedMsg.text);
                  setSelectedMsg(null);
                }}
                className="flex-row items-center py-3"
              >
                <Ionicons name="create-outline" size={20} color="#374151" />
                <Text className="ml-3 text-sm font-semibold text-gray-800 dark:text-slate-100">Edit</Text>
              </TouchableOpacity>
            ) : null}

            {selectedMsg?.senderId === myUserId ? (
              <TouchableOpacity
                onPress={() => handleDelete(selectedMsg)}
                className="flex-row items-center py-3"
              >
                <Ionicons name="trash-outline" size={20} color="#EF4444" />
                <Text className="ml-3 text-sm font-semibold text-red-500">Unsend</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>
      {/* Full-Screen Chat Image Viewer & Download Modal */}
      <Modal
        visible={Boolean(previewImageMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImageMsg(null)}
      >
        <View className="flex-1 bg-black/95 justify-between">
          <SafeAreaView edges={['top']}>
            <View className="flex-row items-center justify-between px-4 py-3">
              <View className="flex-row items-center flex-1 mr-3">
                <TouchableOpacity
                  onPress={() => setPreviewImageMsg(null)}
                  className="w-10 h-10 rounded-full bg-white/15 items-center justify-center mr-3"
                >
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                <View>
                  <Text className="text-white text-sm font-bold">
                    {previewImageMsg?.senderId === myUserId
                      ? 'You'
                      : otherUser?.name || otherUser?.username || 'Photo'}
                  </Text>
                  <Text className="text-white/65 text-[11px]">
                    {formatLocalTime(previewImageMsg?.createdAt, previewImageMsg?.time || '')}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleDownloadChatImage}
                disabled={downloadingImage}
                activeOpacity={0.85}
                className="flex-row items-center bg-chatpie-primary px-4 py-2 rounded-full"
              >
                {downloadingImage ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                    <Text className="text-white text-xs font-extrabold ml-1.5">
                      Download
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </SafeAreaView>

          <View className="flex-1 items-center justify-center px-3">
            {previewImageMsg?.mediaUrl ? (
              <Image
                source={{ uri: previewImageMsg.mediaUrl }}
                style={{ width: '100%', height: '82%' }}
                resizeMode="contain"
              />
            ) : null}
          </View>

          {previewImageMsg?.text ? (
            <SafeAreaView edges={['bottom']}>
              <Text className="text-white text-sm text-center px-6 pb-4">
                {previewImageMsg.text}
              </Text>
            </SafeAreaView>
          ) : (
            <View className="h-6" />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
