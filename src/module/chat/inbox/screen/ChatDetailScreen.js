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
  ScrollView,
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
import ChatInfoModal from '../components/ChatInfoModal';
import {
  ForwardModal,
  MessageInfoModal,
  PollCreatorModal,
  ViewOnceViewerModal,
} from '../components/ChatActionModals';
import {
  deleteMessageApi,
  editMessageApi,
  fetchMessagesApi,
  markConversationSeenApi,
  openViewOnceMessageApi,
  reactToMessageApi,
  sendMessageApi,
  stopLiveLocationApi,
  toggleConversationFlagApi,
  toggleStarMessageApi,
  updateConversationSettingsApi,
  votePollMessageApi,
} from '../api/chatApi';

const WALLPAPER_COLORS = {
  default: null,
  navy: '#0A1628',
  plum: '#1B1128',
  forest: '#0B1F1B',
};

const QUICK_EMOJIS = ['😀', '😂', '❤️', '🔥', '👍', '🙏', '😎', '🤔', '😭', '😘', '🎉', '✨', '💯', '👏'];
const QUICK_STICKERS = ['👋', '🥳', '🚀', '💖', '🤝', '🎯', '🌟', '☕'];
const REACTION_EMOJIS = ['❤️', '😂', '👍', '🔥', '😮', '😢'];
const SMART_REPLIES = ['Okay 👍', 'Sounds good!', 'On my way', 'Call me?', 'Thanks ❤️'];

const formatLocalTime = (createdAt, fallback = '') => {
  if (!createdAt) return fallback;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getDateLabel = (createdAt) => {
  if (!createdAt) return '';
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - msgDay) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function ChatDetailScreen({ route, navigation, user }) {
  const { isDark, colors } = useAppTheme();
  const { conversationId, otherUser, isGroup = false } = route.params || {};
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
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  // Panels & modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState('emoji');
  const [attachOpen, setAttachOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordPaused, setRecordPaused] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [playingVoiceId, setPlayingVoiceId] = useState('');
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const [pollOpen, setPollOpen] = useState(false);
  const [forwardMsg, setForwardMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [viewOnceUrl, setViewOnceUrl] = useState('');
  const [previewImageMsg, setPreviewImageMsg] = useState(null);
  const [downloadingImage, setDownloadingImage] = useState(false);

  // Persisted per-chat settings from MongoDB
  const [themeColor, setThemeColor] = useState(colors.primary);
  const [wallpaper, setWallpaper] = useState('default');
  const [fontSize, setFontSize] = useState(14);
  const [isMuted, setIsMuted] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [disappearMode, setDisappearMode] = useState('off');

  const listRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const draftTimerRef = useRef(null);
  const recordTimerRef = useRef(null);

  useEffect(() => {
    if (isRecording && !recordPaused) {
      recordTimerRef.current = setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);
      return () => clearInterval(recordTimerRef.current);
    }
    return undefined;
  }, [isRecording, recordPaused]);

  const formatTimer = (sec = 0) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleStartVoiceRecord = () => {
    setEmojiOpen(false);
    setAttachOpen(false);
    setRecordSec(0);
    setRecordPaused(false);
    setIsRecording(true);
  };

  const handleCancelVoiceRecord = () => {
    clearInterval(recordTimerRef.current);
    setIsRecording(false);
    setRecordPaused(false);
    setRecordSec(0);
  };

  const handleSendVoiceNote = async () => {
    const dur = Math.max(1, recordSec);
    handleCancelVoiceRecord();
    const waveform = Array.from({ length: 18 }, (_, i) =>
      Math.max(4, Math.min(20, Math.round(6 + Math.abs(Math.sin(i * 0.9 + dur)) * 14)))
    );
    try {
      const msg = await sendMessageApi(conversationId, {
        type: 'audio',
        text: `Voice message (${formatTimer(dur)})`,
        mediaDuration: dur,
        waveform,
      });
      if (msg) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
    } catch {
      showToast('Could not send voice message.', 'error');
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const res = await fetchMessagesApi(conversationId);
        setMessages(res.messages);
        if (res.settings) {
          if (res.settings.themeColor) setThemeColor(res.settings.themeColor);
          if (res.settings.wallpaper) setWallpaper(res.settings.wallpaper);
          if (res.settings.fontSize) setFontSize(res.settings.fontSize);
          if (res.settings.disappearMode) setDisappearMode(res.settings.disappearMode);
          setIsMuted(Boolean(res.settings.isMuted));
          setIsPinned(Boolean(res.settings.isPinned));
          setIsBlocked(Boolean(res.settings.isBlocked));
          if (res.settings.draft) setText(res.settings.draft);
        }
        setLoading(false);
        markConversationSeenApi(conversationId).catch(() => {});
      } catch (err) {
        showToast(err.message || 'Could not load messages.', 'error');
      } finally {
        setLoading(false);
      }
    };
    if (conversationId) loadHistory();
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
          if (msg.senderId === myUserId) {
            const tempIdx = prev.findIndex(
              (m) => m.isOptimistic && m.senderId === myUserId && m.text === msg.text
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
          markConversationSeenApi(conversationId).catch(() => { });
        }
        setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
      });

      activeSocket.on('typing_start', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) setIsOtherTyping(true);
      });
      activeSocket.on('typing_stop', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) setIsOtherTyping(false);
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
      setIsSelfOffline(!activeSocket.connected);
    };

    bindSocket();
    return () => {
      mounted = false;
      clearTimeout(draftTimerRef.current);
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
      }
    };
  }, [conversationId, myUserId, otherUser?.id, otherUser?.userId]);

  const emitTyping = async (value) => {
    setText(value);
    clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      updateConversationSettingsApi(conversationId, { draft: value }).catch(() => { });
    }, 900);

    const sock = await connectSocket();
    if (!sock?.connected) return;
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

  const handleSend = async (overrideText) => {
    const clean = (typeof overrideText === 'string' ? overrideText : text).trim();
    if (!clean) return;
    setText('');
    setEmojiOpen(false);
    setAttachOpen(false);
    clearTimeout(draftTimerRef.current);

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
      ? { messageId: replyTo.id, senderId: replyTo.senderId, text: replyTo.text }
      : null;
    setReplyTo(null);

    const tempId = `TEMP_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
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
        createdAt: new Date().toISOString(),
        isOptimistic: true,
      },
    ]);
    setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 50);
    await deliverMessage(tempId, clean, replyPayload);
  };

  const handlePickMedia = async ({ camera = false, isViewOnce = false } = {}) => {
    setAttachOpen(false);
    setSendingImage(true);
    try {
      if (Platform.OS !== 'web') {
        const perm = camera
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showToast('Permission required.', 'error');
          return;
        }
      }
      const fn = camera
        ? ImagePicker.launchCameraAsync
        : ImagePicker.launchImageLibraryAsync;
      const result = await fn({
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
        isViewOnce,
        text: '',
      });
      if (msg) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
    } catch (err) {
      showToast(err.message || 'Could not send photo.', 'error');
    } finally {
      setSendingImage(false);
    }
  };

  const handleCreatePoll = async (poll) => {
    try {
      const msg = await sendMessageApi(conversationId, { type: 'poll', poll });
      if (msg) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    } catch {
      showToast('Could not create poll.', 'error');
    }
  };

  const handleShareLocation = async () => {
    setAttachOpen(false);
    try {
      const msg = await sendMessageApi(conversationId, {
        type: 'location',
        location: { label: 'Live Location Shared', isLive: true, latitude: 11.341, longitude: 77.7172 },
      });
      if (msg) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        showToast('Live location shared!', 'success');
      }
    } catch {
      showToast('Could not share location.', 'error');
    }
  };

  const handleVotePoll = async (msgId, optionIndex) => {
    try {
      const updatedPoll = await votePollMessageApi(msgId, optionIndex);
      if (updatedPoll) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, poll: updatedPoll } : m))
        );
      }
    } catch {
      showToast('Could not register vote.', 'error');
    }
  };

  const handleOpenViewOnce = async (msg) => {
    try {
      const url = await openViewOnceMessageApi(msg.id);
      if (url) {
        setViewOnceUrl(url);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id ? { ...m, mediaUrl: '', viewedBy: [...(m.viewedBy || []), myUserId] } : m
          )
        );
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Already viewed.', 'info');
    }
  };

  const handleReact = async (emoji) => {
    if (!selectedMsg) return;
    const id = selectedMsg.id;
    setSelectedMsg(null);
    try {
      const reactions = await reactToMessageApi(id, emoji);
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, reactions } : m)));
    } catch {
      showToast('Could not react.', 'error');
    }
  };

  const handleStar = async (msg) => {
    setSelectedMsg(null);
    try {
      const res = await toggleStarMessageApi(msg.id);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, isStarred: res.isStarred } : m))
      );
      showToast(res.isStarred ? 'Message starred ⭐' : 'Star removed', 'success');
    } catch {
      showToast('Could not update star.', 'error');
    }
  };

  const handleDelete = async (msg, scope = 'everyone') => {
    setSelectedMsg(null);
    try {
      await deleteMessageApi(msg.id, scope);
      if (scope === 'me') {
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        showToast('Deleted for you.', 'info');
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id
              ? { ...m, isDeleted: true, text: 'This message was unsent', mediaUrl: '' }
              : m
          )
        );
        showToast('Message unsent.', 'info');
      }
    } catch {
      showToast('Could not delete message.', 'error');
    }
  };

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
      String(m.text || '').toLowerCase().includes(searchText.trim().toLowerCase())
    )
    : messages;
  const reversedMessages = [...visibleMessages].reverse();

  const chatBg = WALLPAPER_COLORS[wallpaper] || colors.bg;
  const otherAvatar =
    otherUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      otherUser?.name || otherUser?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: chatBg }} edges={['top', 'bottom']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View style={{ width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 }}>
          <View className="flex-row items-center flex-1 mr-2">
            <TouchableOpacity onPress={() => navigation.goBack()} className="mr-1.5 p-1">
              <Ionicons name="arrow-back" size={23} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                !isGroup && navigation.navigate('UserProfile', { userId: otherUser?.userId || otherUser?.id })
              }
              activeOpacity={0.8}
              className="flex-row items-center flex-1"
            >
              <Avatar uri={otherAvatar} size={38} online={!isGroup && !isSelfOffline && otherOnline} />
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
                  {isGroup
                    ? otherUser?.username || 'Group'
                    : isSelfOffline
                    ? 'Offline'
                    : isOtherTyping
                    ? 'typing...'
                    : otherOnline
                    ? 'Online'
                    : 'Offline'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center gap-3 pr-1">
            <TouchableOpacity onPress={() => startCall('audio')} style={{ padding: 6 }}>
              <Ionicons name="call-outline" size={21} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => startCall('video')} style={{ padding: 6 }}>
              <Ionicons name="videocam-outline" size={23} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setSettingsOpen(true)} style={{ padding: 6 }}>
              <Ionicons name="ellipsis-vertical" size={21} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {searchOpen ? (
          <View style={{ width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderRadius: 999, paddingHorizontal: 14, height: 36 }}>
              <Ionicons name="search" size={15} color={colors.textMuted} />
              <TextInput
                style={{ flex: 1, marginLeft: 8, fontSize: 13, color: colors.text, outlineStyle: 'none' }}
                placeholder="Search in conversation..."
                placeholderTextColor={colors.textMuted}
                value={searchText}
                onChangeText={setSearchText}
                autoFocus
              />
            </View>
            <TouchableOpacity onPress={() => { setSearchText(''); setSearchOpen(false); }} style={{ marginLeft: 8, paddingHorizontal: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>Done</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {loading ? (
          <ChatMessagesSkeleton />
        ) : (
          <FlatList
            ref={listRef}
            data={reversedMessages}
            inverted
            keyExtractor={(item) => item.id}
            onScroll={(e) => setShowScrollBtn(e.nativeEvent.contentOffset.y > 260)}
            scrollEventThrottle={120}
            contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 28, paddingBottom: 14, gap: 10 }}
            ListHeaderComponent={
              isOtherTyping ? <TypingBubble avatarUri={otherAvatar} color={themeColor} /> : null
            }
            ListEmptyComponent={
              <View style={{ transform: [{ scaleY: -1 }], alignItems: 'center', paddingVertical: 80 }}>
                <Avatar uri={otherAvatar} size={64} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 12 }}>
                  {otherUser?.name || otherUser?.username}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                  Send a message to start chatting in real time.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const isMe = item.senderId === myUserId;
              const isLastMessage = index === 0;
              const isLastMyMessage =
                isMe && reversedMessages.slice(0, index).every((m) => m.senderId !== myUserId);
              const isSeen = isMe && Array.isArray(item.seenBy) && item.seenBy.some((id) => id !== myUserId);
              const isDelivered =
                isSeen || (isMe && Array.isArray(item.deliveredTo) && item.deliveredTo.some((id) => id !== myUserId));

              // Date separator (shown visually above oldest message of each day in inverted list)
              const currentDay = getDateLabel(item.createdAt);
              const olderMsg = reversedMessages[index + 1];
              const showDatePill = currentDay && (!olderMsg || getDateLabel(olderMsg.createdAt) !== currentDay);

              return (
                <View>
                  {showDatePill ? (
                    <View className="items-center my-2">
                      <View style={{ backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>
                          {currentDay}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {item.type === 'call' ? (
                    <View className="items-center my-1">
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 14,
                          paddingVertical: 6,
                          borderRadius: 999,
                          borderWidth: 1,
                          backgroundColor: String(item.text || '').toLowerCase().includes('missed')
                            ? isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2'
                            : colors.card,
                          borderColor: String(item.text || '').toLowerCase().includes('missed')
                            ? isDark ? 'rgba(239,68,68,0.4)' : '#FECACA'
                            : colors.border,
                        }}
                      >
                        <Ionicons
                          name={String(item.text || '').toLowerCase().includes('video') ? 'videocam' : 'call'}
                          size={13}
                          color={String(item.text || '').toLowerCase().includes('missed') ? '#EF4444' : colors.primary}
                        />
                        <Text style={{ fontSize: 12, fontWeight: '700', marginLeft: 6, color: String(item.text || '').toLowerCase().includes('missed') ? '#EF4444' : colors.text }}>
                          {item.text}
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.textMuted, marginLeft: 8 }}>
                          {formatLocalTime(item.createdAt, item.time)}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View>
                      <TouchableOpacity
                        activeOpacity={0.88}
                        onLongPress={() => !item.isDeleted && setSelectedMsg(item)}
                        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: isMe ? 'flex-end' : 'flex-start', gap: 8 }}
                      >
                        {/* Floating Forward Button next to incoming/outgoing image bubbles */}
                        {isMe && item.mediaUrl && !item.isViewOnce && !item.isDeleted ? (
                          <TouchableOpacity
                            onPress={() => setForwardMsg(item)}
                            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
                          >
                            <Ionicons name="arrow-redo" size={15} color={colors.text} />
                          </TouchableOpacity>
                        ) : null}

                        <View style={{ maxWidth: '78%' }}>
                          <View
                            style={{
                              borderRadius: 18,
                              overflow: 'hidden',
                              paddingHorizontal: item.mediaUrl && !item.isViewOnce ? 4 : 14,
                              paddingVertical: item.mediaUrl && !item.isViewOnce ? 4 : 9,
                              backgroundColor: item.isDeleted
                                ? colors.cardAlt
                                : isMe
                                  ? themeColor
                                  : colors.card,
                              borderWidth: isMe && !item.isDeleted ? 0 : 1,
                              borderColor: item.mediaUrl && !item.isViewOnce ? colors.primary + '55' : colors.border,
                              borderBottomRightRadius: isMe ? 4 : 18,
                              borderBottomLeftRadius: isMe ? 18 : 4,
                            }}
                          >
                            {item.forwardedFrom ? (
                              <Text style={{ fontSize: 10, fontStyle: 'italic', color: isMe ? 'rgba(255,255,255,0.75)' : colors.textMuted, marginBottom: 3 }}>
                                Forwarded
                              </Text>
                            ) : null}

                            {item.replyTo ? (
                              <View
                                style={{
                                  backgroundColor: isMe ? 'rgba(0,0,0,0.22)' : colors.cardAlt,
                                  borderLeftWidth: 3,
                                  borderLeftColor: isMe ? '#93C5FD' : colors.primary,
                                  borderRadius: 10,
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                  marginBottom: 6,
                                }}
                              >
                                <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '600', color: isMe ? 'rgba(255,255,255,0.92)' : colors.textSecondary }}>
                                  {item.replyTo.text}
                                </Text>
                              </View>
                            ) : null}

                            {/* View-Once Photo */}
                            {item.isViewOnce && !item.isDeleted ? (
                              <TouchableOpacity
                                onPress={() => handleOpenViewOnce(item)}
                                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}
                              >
                                <Ionicons name="eye-off-outline" size={18} color={isMe ? '#FFFFFF' : colors.primary} />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: isMe ? '#FFFFFF' : colors.text }}>
                                  {item.senderId !== myUserId && (item.viewedBy || []).includes(myUserId)
                                    ? 'Opened'
                                    : 'View-once photo'}
                                </Text>
                              </TouchableOpacity>
                            ) : item.mediaUrl ? (
                              <TouchableOpacity activeOpacity={0.9} onPress={() => setPreviewImageMsg(item)} onLongPress={() => setSelectedMsg(item)} style={{ position: 'relative' }}>
                                <Image source={{ uri: item.mediaUrl }} style={{ width: 230, height: 185, borderRadius: 14 }} resizeMode="cover" />
                                {/* Floating download icon button on image bubble */}
                                <TouchableOpacity
                                  onPress={() =>
                                    downloadPostImage({ id: item.id || Date.now(), image: item.mediaUrl })
                                      .then((r) => showToast(`Saved to ${r.path}`, 'success'))
                                      .catch((e) => showToast(e.message || 'Download failed', 'error'))
                                  }
                                  style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(15,23,42,0.68)', alignItems: 'center', justifyContent: 'center' }}
                                >
                                  <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                                </TouchableOpacity>
                              </TouchableOpacity>
                            ) : null}

                            {/* Interactive Poll */}
                            {item.type === 'poll' && item.poll ? (
                              <View style={{ minWidth: 210, gap: 6 }}>
                                <Text style={{ fontSize: fontSize, fontWeight: '800', color: isMe ? '#FFFFFF' : colors.text, marginBottom: 2 }}>
                                  📊 {item.poll.question}
                                </Text>
                                {(() => {
                                  const total = item.poll.options.reduce((s, o) => s + (o.votes || []).length, 0);
                                  return item.poll.options.map((opt, idx) => {
                                    const count = (opt.votes || []).length;
                                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                                    const voted = (opt.votes || []).includes(myUserId);
                                    return (
                                      <TouchableOpacity
                                        key={idx}
                                        onPress={() => handleVotePoll(item.id, idx)}
                                        style={{
                                          borderRadius: 10,
                                          overflow: 'hidden',
                                          backgroundColor: isMe ? 'rgba(255,255,255,0.16)' : colors.cardAlt,
                                          borderWidth: voted ? 1.5 : 0,
                                          borderColor: isMe ? '#FFFFFF' : colors.primary,
                                          paddingHorizontal: 10,
                                          paddingVertical: 7,
                                        }}
                                      >
                                        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: isMe ? 'rgba(255,255,255,0.22)' : colors.primary + '30' }} />
                                        <View className="flex-row items-center justify-between">
                                          <Text style={{ fontSize: 12, fontWeight: '700', color: isMe ? '#FFFFFF' : colors.text }}>{opt.text}</Text>
                                          <Text style={{ fontSize: 10, fontWeight: '700', color: isMe ? 'rgba(255,255,255,0.85)' : colors.textMuted }}>{count} ({pct}%)</Text>
                                        </View>
                                      </TouchableOpacity>
                                    );
                                  });
                                })()}
                              </View>
                            ) : null}

                            {/* Location Message */}
                            {item.type === 'location' && item.location ? (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 }}>
                                <Ionicons name="location" size={20} color={isMe ? '#FFFFFF' : '#10B981'} />
                                <View>
                                  <Text style={{ fontSize: 13, fontWeight: '700', color: isMe ? '#FFFFFF' : colors.text }}>{item.location.label}</Text>
                                  <Text style={{ fontSize: 10, color: isMe ? 'rgba(255,255,255,0.8)' : colors.textMuted }}>
                                    {item.location.isLive ? 'Sharing live' : 'Stopped'}
                                  </Text>
                                </View>
                                {isMe && item.location.isLive ? (
                                  <TouchableOpacity
                                    onPress={() => stopLiveLocationApi(item.id).catch(() => { })}
                                    style={{ marginLeft: 6, backgroundColor: 'rgba(239,68,68,0.85)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}
                                  >
                                    <Text className="text-white text-[10px] font-bold">Stop</Text>
                                  </TouchableOpacity>
                                ) : null}
                              </View>
                            ) : null}

                            {/* Link Preview Card */}
                            {item.linkPreview?.url && !item.isDeleted ? (
                              <View style={{ backgroundColor: isMe ? 'rgba(0,0,0,0.16)' : colors.cardAlt, borderRadius: 10, padding: 8, marginBottom: 4 }}>
                                <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '700', color: isMe ? '#FFFFFF' : colors.primary }}>{item.linkPreview.domain}</Text>
                                <Text numberOfLines={1} style={{ fontSize: 10, color: isMe ? 'rgba(255,255,255,0.8)' : colors.textMuted }}>{item.linkPreview.url}</Text>
                              </View>
                            ) : null}

                            {/* Voice Message Bubble with Waveform & Speed Pill */}
                            {item.type === 'audio' ? (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 205, paddingVertical: 2 }}>
                                <TouchableOpacity
                                  onPress={() => setPlayingVoiceId((p) => (p === item.id ? '' : item.id))}
                                  style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 17,
                                    backgroundColor: isMe ? 'rgba(255,255,255,0.22)' : colors.soft,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  <Ionicons
                                    name={playingVoiceId === item.id ? 'pause' : 'play'}
                                    size={17}
                                    color={isMe ? '#FFFFFF' : colors.primary}
                                  />
                                </TouchableOpacity>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, flex: 1 }}>
                                  {(item.waveform?.length ? item.waveform : [6, 12, 18, 9, 15, 20, 10, 14, 7, 16, 12, 8]).slice(0, 14).map((h, i) => (
                                    <View
                                      key={i}
                                      style={{
                                        width: 3,
                                        height: Math.max(4, h),
                                        borderRadius: 2,
                                        backgroundColor: isMe ? 'rgba(255,255,255,0.85)' : colors.primary,
                                      }}
                                    />
                                  ))}
                                </View>
                                <Text style={{ fontSize: 10, fontWeight: '700', color: isMe ? 'rgba(255,255,255,0.85)' : colors.textMuted }}>
                                  {formatTimer(item.mediaDuration || 0)}
                                </Text>
                                <TouchableOpacity
                                  onPress={() => setVoiceSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
                                  style={{
                                    backgroundColor: isMe ? 'rgba(255,255,255,0.2)' : colors.cardAlt,
                                    paddingHorizontal: 6,
                                    paddingVertical: 2,
                                    borderRadius: 999,
                                  }}
                                >
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: isMe ? '#FFFFFF' : colors.text }}>
                                    {voiceSpeed}x
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            ) : item.text ? (
                              <Text
                                style={{
                                  fontSize: item.type === 'sticker' ? 38 : fontSize,
                                  lineHeight: item.type === 'sticker' ? 44 : fontSize + 6,
                                  color: item.isDeleted ? colors.textMuted : isMe ? '#FFFFFF' : colors.text,
                                  fontStyle: item.isDeleted ? 'italic' : 'normal',
                                }}
                              >
                                {item.text}
                              </Text>
                            ) : null}

                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4, gap: 4 }}>
                              {item.isStarred ? <Ionicons name="star" size={10} color={isMe ? '#FDE68A' : '#F59E0B'} /> : null}
                              {item.isEdited && !item.isDeleted ? (
                                <Text style={{ fontSize: 9, color: isMe ? 'rgba(255,255,255,0.7)' : colors.textMuted }}>edited</Text>
                              ) : null}
                              <Text style={{ fontSize: 10, color: isMe ? 'rgba(255,255,255,0.75)' : colors.textMuted }}>
                                {formatLocalTime(item.createdAt, item.time)}
                              </Text>
                              {isMe && !item.isDeleted ? (
                                <Ionicons
                                  name={item.localStatus === 'failed' ? 'alert-circle' : isDelivered ? 'checkmark-done' : 'checkmark'}
                                  size={13}
                                  color={item.localStatus === 'failed' ? '#FCA5A5' : isSeen ? '#BAE6FD' : 'rgba(255,255,255,0.75)'}
                                />
                              ) : null}
                            </View>
                          </View>

                          {item.reactions?.length > 0 ? (
                            <View
                              style={{
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                                borderWidth: 1,
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                paddingVertical: 2,
                                marginTop: -8,
                                alignSelf: isMe ? 'flex-end' : 'flex-start',
                                flexDirection: 'row',
                              }}
                            >
                              <Text style={{ fontSize: 12 }}>{item.reactions.map((r) => r.emoji).join(' ')}</Text>
                            </View>
                          ) : null}
                        </View>
                      </TouchableOpacity>

                      {isLastMyMessage && !item.isDeleted && item.localStatus !== 'failed' ? (
                        <View className="flex-row items-center justify-end mt-1 pr-0.5 gap-1">
                          {isSeen ? (
                            <>
                              <Image source={{ uri: otherAvatar }} style={{ width: 14, height: 14, borderRadius: 7 }} />
                              <Text style={{ fontSize: 11, fontWeight: '600', color: '#38BDF8' }}>Seen</Text>
                            </>
                          ) : isDelivered ? (
                            <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted }}>Delivered</Text>
                          ) : isLastMessage ? (
                            <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted }}>Sent</Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            }}
          />
        )}

        {/* Floating Scroll-to-Bottom Button */}
        {showScrollBtn ? (
          <TouchableOpacity
            onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
            style={{
              position: 'absolute',
              right: 14,
              bottom: 74,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.35,
              shadowRadius: 8,
              elevation: 6,
            }}
          >
            <Ionicons name="arrow-down" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}

        {/* Reply / Edit Banner */}
        {(replyTo || editingMsg) ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.cardAlt, borderTopWidth: 1, borderTopColor: colors.border }}>
            <View className="flex-1 mr-2">
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                {editingMsg ? 'Editing message' : 'Replying to'}
              </Text>
              <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textSecondary }}>
                {(editingMsg || replyTo).text}
              </Text>
            </View>
            <TouchableOpacity onPress={() => { setReplyTo(null); setEditingMsg(null); setText(''); }}>
              <Ionicons name="close-circle" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Voice Recorder Bottom Card (WhatsApp Image #4) */}
        {isRecording ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 18,
              paddingTop: 14,
              paddingBottom: 16,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              gap: 14,
            }}
          >
            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                {formatTimer(recordSec)}
              </Text>
              <View className="flex-row items-center gap-2">
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: recordPaused ? colors.textMuted : '#EF4444' }} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                  {recordPaused ? 'Paused' : 'Recording voice note...'}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center justify-between gap-3">
              <TouchableOpacity
                onPress={handleCancelVoiceRecord}
                style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="trash-outline" size={21} color="#EF4444" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setRecordPaused((p) => !p)}
                style={{ flex: 1, height: 46, borderRadius: 23, backgroundColor: colors.cardAlt, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <Ionicons name={recordPaused ? 'play' : 'pause'} size={18} color={colors.text} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                  {recordPaused ? 'Resume' : 'Pause'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSendVoiceNote}
                style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: themeColor, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="send" size={19} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            {/* Clean Single-Row WhatsApp Input Bar (Stays ABOVE panels!) */}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, backgroundColor: chatBg }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: colors.border }}>
                <TouchableOpacity onPress={() => { setEmojiOpen((p) => !p); setAttachOpen(false); }} style={{ marginRight: 8 }}>
                  <Ionicons name={emojiOpen ? 'keypad-outline' : 'happy-outline'} size={22} color={emojiOpen ? colors.primary : colors.textSecondary} />
                </TouchableOpacity>
                <TextInput
                  style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 6, outlineStyle: 'none' }}
                  placeholder="Message"
                  placeholderTextColor={colors.textMuted}
                  value={text}
                  onFocus={() => { setEmojiOpen(false); setAttachOpen(false); }}
                  onChangeText={emitTyping}
                  onSubmitEditing={() => handleSend()}
                />
                <TouchableOpacity onPress={() => { setAttachOpen((p) => !p); setEmojiOpen(false); }} style={{ marginLeft: 6 }}>
                  {sendingImage ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="attach" size={22} color={attachOpen ? colors.primary : colors.textSecondary} />}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handlePickMedia({ camera: true })} style={{ marginLeft: 10 }}>
                  <Ionicons name="camera-outline" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={() => (text.trim() || editingMsg ? handleSend() : handleStartVoiceRecord())}
                style={{ backgroundColor: themeColor, marginLeft: 8, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons
                  name={editingMsg ? 'checkmark' : text.trim() ? 'send' : 'mic'}
                  size={20}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            </View>

            {/* Attachment Sheet BELOW Input Bar (WhatsApp Image #1) */}
            {attachOpen ? (
              <View
                style={{
                  backgroundColor: colors.card,
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  paddingTop: 10,
                  paddingBottom: 18,
                  paddingHorizontal: 14,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                <View className="items-center mb-3">
                  <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
                  {[
                    { icon: 'images', label: 'Gallery', color: '#2563EB', onPress: () => handlePickMedia() },
                    { icon: 'camera', label: 'Camera', color: '#EC4899', onPress: () => handlePickMedia({ camera: true }) },
                    { icon: 'location', label: 'Location', color: '#10B981', onPress: handleShareLocation },
                    { icon: 'eye-off', label: 'View Once', color: '#0EA5E9', onPress: () => handlePickMedia({ isViewOnce: true }) },
                    { icon: 'bar-chart', label: 'Poll', color: '#F59E0B', onPress: () => { setAttachOpen(false); setPollOpen(true); } },
                    { icon: 'grid', label: 'More', color: '#8B5CF6', onPress: () => { setAttachOpen(false); setSettingsOpen(true); } },
                  ].map((item) => (
                    <TouchableOpacity
                      key={item.label}
                      onPress={item.onPress}
                      style={{ width: '25%', alignItems: 'center', gap: 6 }}
                    >
                      <View style={{ width: 58, height: 36, borderRadius: 18, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={item.icon} size={19} color={item.color} />
                      </View>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>{item.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Emoji / Sticker Panel BELOW Input Bar (WhatsApp Image #2) */}
            {emojiOpen ? (
              <View style={{ backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: 12 }}>
                <View className="flex-row items-center justify-between px-4 py-2" style={{ borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}>
                  <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 999, padding: 3 }}>
                    {[
                      { key: 'emoji', icon: 'happy-outline', label: 'Emoji' },
                      { key: 'stickers', icon: 'sparkles-outline', label: 'Stickers' },
                    ].map((t) => {
                      const active = emojiTab === t.key;
                      return (
                        <TouchableOpacity
                          key={t.key}
                          onPress={() => setEmojiTab(t.key)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 14,
                            paddingVertical: 5,
                            borderRadius: 999,
                            backgroundColor: active ? colors.card : 'transparent',
                            gap: 5,
                          }}
                        >
                          <Ionicons name={t.icon} size={15} color={active ? colors.primary : colors.textMuted} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: active ? colors.text : colors.textMuted }}>{t.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity onPress={() => setText((prev) => prev.slice(0, -1))} style={{ padding: 6 }}>
                    <Ionicons name="backspace-outline" size={21} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                {emojiTab === 'emoji' ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingTop: 10, rowGap: 10 }}>
                    {['😀', '😂', '🤣', '😍', '🥰', '😘', '😎', '🤔', '😭', '😡', '🥳', '✨', '🔥', '❤️', '💖', '👍', '🙏', '👏', '🎉', '💯', '🚀', '☕', '🌟', '😢'].map((em) => (
                      <TouchableOpacity key={em} onPress={() => setText((prev) => prev + em)} style={{ width: '12.5%', alignItems: 'center' }}>
                        <Text style={{ fontSize: 24 }}>{em}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, paddingTop: 12, gap: 12 }}>
                    {QUICK_STICKERS.map((st) => (
                      <TouchableOpacity
                        key={st}
                        onPress={async () => {
                          setEmojiOpen(false);
                          const msg = await sendMessageApi(conversationId, { type: 'sticker', text: st }).catch(() => null);
                          if (msg) setMessages((prev) => [...prev, msg]);
                        }}
                        style={{ backgroundColor: colors.cardAlt, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}
                      >
                        <Text style={{ fontSize: 30 }}>{st}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            ) : null}
          </>
        )}
      </KeyboardAvoidingView>

      {/* Full Chat Info Modal */}
      <ChatInfoModal
        visible={settingsOpen}
        conversationId={conversationId}
        otherUser={otherUser}
        otherOnline={otherOnline}
        isGroup={isGroup}
        themeColor={themeColor}
        wallpaper={wallpaper}
        fontSize={fontSize}
        disappearMode={disappearMode}
        isPinned={isPinned}
        isMuted={isMuted}
        isBlocked={isBlocked}
        onClose={() => setSettingsOpen(false)}
        onProfile={() => {
          setSettingsOpen(false);
          if (!isGroup) navigation.navigate('UserProfile', { userId: otherUser?.userId || otherUser?.id });
        }}
        onAudioCall={() => startCall('audio')}
        onVideoCall={() => startCall('video')}
        onSearch={() => { setSettingsOpen(false); setSearchOpen(true); }}
        onToggleFlag={async (action) => {
          await toggleConversationFlagApi(conversationId, action).catch(() => { });
          if (action === 'pin') setIsPinned((p) => !p);
          if (action === 'mute') setIsMuted((p) => !p);
          if (action === 'archive') { setSettingsOpen(false); navigation.goBack(); }
        }}
        onUpdateSettings={(u) => {
          if (u.themeColor) setThemeColor(u.themeColor);
          if (u.wallpaper) setWallpaper(u.wallpaper);
          if (u.fontSize) setFontSize(u.fontSize);
          if (u.disappearMode) setDisappearMode(u.disappearMode);
        }}
        onCleared={() => setMessages([])}
        onBlockedChange={setIsBlocked}
        onToast={showToast}
      />

      {/* Long-Press Message Action Sheet */}
      <Modal visible={Boolean(selectedMsg)} transparent animationType="slide" onRequestClose={() => setSelectedMsg(null)}>
        <TouchableOpacity className="flex-1 bg-black/50" activeOpacity={1} onPress={() => setSelectedMsg(null)} />
        {selectedMsg ? (
          <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 28, borderTopWidth: 1, borderTopColor: colors.border }}>
            <View className="flex-row justify-around mb-4">
              {REACTION_EMOJIS.map((em) => (
                <TouchableOpacity key={em} onPress={() => handleReact(em)} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 22 }}>{em}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {[
              { icon: 'arrow-undo-outline', label: 'Reply', onPress: () => { setReplyTo(selectedMsg); setSelectedMsg(null); } },
              { icon: selectedMsg.isStarred ? 'star' : 'star-outline', label: selectedMsg.isStarred ? 'Unstar' : 'Star message', onPress: () => handleStar(selectedMsg) },
              { icon: 'arrow-redo-outline', label: 'Forward', onPress: () => { setForwardMsg(selectedMsg); setSelectedMsg(null); } },
              { icon: 'information-circle-outline', label: 'Message Info', onPress: () => { setInfoMsg(selectedMsg); setSelectedMsg(null); } },
              ...(selectedMsg.text ? [{ icon: 'copy-outline', label: 'Copy', onPress: () => { if (Platform.OS === 'web') navigator?.clipboard?.writeText(selectedMsg.text).catch(() => { }); setSelectedMsg(null); showToast('Copied!', 'success'); } }] : []),
              ...(selectedMsg.senderId === myUserId && selectedMsg.type === 'text' ? [{ icon: 'create-outline', label: 'Edit', onPress: () => { setEditingMsg(selectedMsg); setText(selectedMsg.text); setSelectedMsg(null); } }] : []),
              { icon: 'trash-outline', label: 'Delete for me', color: '#F59E0B', onPress: () => handleDelete(selectedMsg, 'me') },
              ...(selectedMsg.senderId === myUserId ? [{ icon: 'trash', label: 'Delete for everyone', color: '#EF4444', onPress: () => handleDelete(selectedMsg, 'everyone') }] : []),
            ].map((act) => (
              <TouchableOpacity key={act.label} onPress={act.onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}>
                <Ionicons name={act.icon} size={19} color={act.color || colors.text} />
                <Text style={{ marginLeft: 12, fontSize: 14, fontWeight: '600', color: act.color || colors.text }}>{act.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </Modal>

      {/* Full-Screen Chat Image Viewer with Download */}
      <Modal visible={Boolean(previewImageMsg)} transparent animationType="fade" onRequestClose={() => setPreviewImageMsg(null)}>
        <View className="flex-1 bg-black">
          <View className="flex-row items-center justify-between px-4 pt-12 pb-3">
            <TouchableOpacity onPress={() => setPreviewImageMsg(null)} className="w-10 h-10 rounded-full bg-white/15 items-center justify-center">
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDownloadChatImage} disabled={downloadingImage} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 }}>
              {downloadingImage ? <ActivityIndicator size="small" color="#FFFFFF" /> : <><Ionicons name="download-outline" size={16} color="#FFFFFF" /><Text className="text-white text-xs font-bold ml-1.5">Download</Text></>}
            </TouchableOpacity>
          </View>
          {previewImageMsg?.mediaUrl ? (
            <Image source={{ uri: previewImageMsg.mediaUrl }} style={{ flex: 1, width: '100%' }} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>

      <PollCreatorModal visible={pollOpen} onClose={() => setPollOpen(false)} onCreate={handleCreatePoll} />
      <ForwardModal visible={Boolean(forwardMsg)} message={forwardMsg} onClose={() => setForwardMsg(null)} onForwarded={(msg, type = 'success') => showToast(msg, type)} />
      <MessageInfoModal visible={Boolean(infoMsg)} message={infoMsg} onClose={() => setInfoMsg(null)} />
      <ViewOnceViewerModal mediaUrl={viewOnceUrl} onClose={() => setViewOnceUrl('')} />
    </SafeAreaView>
  );
}
