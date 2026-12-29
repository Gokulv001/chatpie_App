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
import { connectSocket } from '../../../../utils/socketClient';
import {
  deleteMessageApi,
  editMessageApi,
  fetchMessagesApi,
  markConversationSeenApi,
  reactToMessageApi,
  sendMessageApi,
} from '../api/chatApi';

const REACTION_EMOJIS = ['â¤ï¸', 'ðŸ˜‚', 'ðŸ‘', 'ðŸ”¥', 'ðŸ˜®', 'ðŸ˜¢'];

export default function ChatDetailScreen({ route, navigation, user }) {
  const { conversationId, otherUser } = route.params || {};
  const myUserId = user?.userId || user?.id || '';

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const [otherOnline, setOtherOnline] = useState(Boolean(otherUser?.online));
  const [replyTo, setReplyTo] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [selectedMsg, setSelectedMsg] = useState(null);
  const [sendingImage, setSendingImage] = useState(false);
  const [toast, setToast] = useState(null);

  const listRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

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
          return [...prev, msg];
        });
        if (msg.senderId !== myUserId) {
          markConversationSeenApi(conversationId).catch(() => {});
        }
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
      });

      activeSocket.on('typing_start', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setIsOtherTyping(true);
        }
      });

      activeSocket.on('typing_stop', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setIsOtherTyping(false);
        }
      });

      activeSocket.on('message_seen', ({ conversationId: cId, userId }) => {
        if (cId === conversationId && userId !== myUserId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.seenBy?.includes(userId)
                ? m
                : { ...m, seenBy: [...(m.seenBy || []), userId] }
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
        if (userId === otherUser?.userId) setOtherOnline(true);
      });
      activeSocket.on('user_offline', ({ userId }) => {
        if (userId === otherUser?.userId) setOtherOnline(false);
      });
    };

    bindSocket();

    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.emit('leave_conversation', { conversationId });
        activeSocket.off('receive_message');
        activeSocket.off('typing_start');
        activeSocket.off('typing_stop');
        activeSocket.off('message_seen');
        activeSocket.off('message_reaction');
        activeSocket.off('message_edit');
        activeSocket.off('message_delete');
        activeSocket.off('user_online');
        activeSocket.off('user_offline');
      }
    };
  }, [conversationId, myUserId, otherUser?.userId]);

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

  const handleSend = async () => {
    const clean = text.trim();
    if (!clean) return;

    setText('');
    const sock = await connectSocket();
    sock?.emit('typing_stop', { conversationId });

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

    // Send directly over Socket.IO when connected (instant delivery + ack)
    if (sock && sock.connected) {
      sock.emit(
        'send_message',
        { conversationId, text: clean, type: 'text', replyTo: replyPayload },
        (ack) => {
          if (ack?.success && ack?.message) {
            setMessages((prev) =>
              prev.some((m) => m.id === ack.message.id)
                ? prev
                : [...prev, ack.message]
            );
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
          } else {
            showToast(ack?.message || 'Connection lost. Please try again.', 'error');
          }
        }
      );
      return;
    }

    // Fallback to REST only if Socket.IO is temporarily offline
    try {
      const msg = await sendMessageApi(conversationId, {
        text: clean,
        type: 'text',
        replyTo: replyPayload,
      });
      if (msg) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      }
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (err) {
      showToast(err.message || 'Connection lost. Please try again.', 'error');
    }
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
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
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

  const otherAvatar =
    otherUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      otherUser?.name || otherUser?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top', 'bottom']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View className="bg-white border-b border-gray-100">
        <View
          style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-3 py-2.5"
        >
        <View className="flex-row items-center flex-1">
          <TouchableOpacity onPress={() => navigation.goBack()} className="mr-2 p-1">
            <Ionicons name="arrow-back" size={23} color="#111827" />
          </TouchableOpacity>
          <Avatar uri={otherAvatar} size={38} online={otherOnline} />
          <View className="ml-2.5 flex-1">
            <Text numberOfLines={1} className="text-sm font-extrabold text-gray-900">
              {otherUser?.name || otherUser?.username || 'Chat'}
            </Text>
            <Text
              className={`text-[11px] font-medium ${
                isOtherTyping
                  ? 'text-chatpie-primary'
                  : otherOnline
                  ? 'text-emerald-600'
                  : 'text-gray-400'
              }`}
            >
              {isOtherTyping
                ? 'typing...'
                : otherOnline
                ? 'Active now'
                : 'Offline'}
            </Text>
          </View>
        </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#2563EB" />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 14, gap: 10 }}
            ListEmptyComponent={
              <View className="items-center py-20">
                <Avatar uri={otherAvatar} size={64} />
                <Text className="text-sm font-bold text-gray-800 mt-3">
                  {otherUser?.name || otherUser?.username}
                </Text>
                <Text className="text-xs text-gray-400 mt-1">
                  Send a message to start chatting in real time.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const isMe = item.senderId === myUserId;
              const isLastMessage = index === messages.length - 1;
              const isLastMyMessage =
                isMe &&
                messages
                  .slice(index + 1)
                  .every((m) => m.senderId !== myUserId);
              const isSeen =
                isMe &&
                Array.isArray(item.seenBy) &&
                item.seenBy.some((id) => id !== myUserId);

              return (
                <View>
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onLongPress={() => !item.isDeleted && setSelectedMsg(item)}
                    className={`flex-row ${isMe ? 'justify-end' : 'justify-start'}`}
                  >
                    <View className="max-w-[78%]">
                      <View
                        className={`rounded-2xl overflow-hidden ${
                          item.mediaUrl ? 'p-1.5' : 'px-4 py-2.5'
                        } ${
                          item.isDeleted
                            ? 'bg-gray-200'
                            : isMe
                            ? 'bg-chatpie-primary rounded-br-sm'
                            : 'bg-white border border-gray-100 rounded-bl-sm'
                        }`}
                      >
                        {item.replyTo ? (
                          <View className="bg-black/10 rounded-lg px-2.5 py-1.5 mb-1.5">
                            <Text
                              numberOfLines={1}
                              className={`text-[11px] ${
                                isMe ? 'text-white/90' : 'text-gray-600'
                              }`}
                            >
                              {item.replyTo.text}
                            </Text>
                          </View>
                        ) : null}

                        {item.mediaUrl ? (
                          <Image
                            source={{ uri: item.mediaUrl }}
                            style={{ width: 220, height: 220, borderRadius: 14 }}
                            resizeMode="cover"
                          />
                        ) : null}

                        {item.text ? (
                          <Text
                            className={`text-sm leading-5 ${
                              item.isDeleted
                                ? 'italic text-gray-500'
                                : isMe
                                ? 'text-white'
                                : 'text-gray-900'
                            } ${item.mediaUrl ? 'px-2 pt-1.5' : ''}`}
                          >
                            {item.text}
                          </Text>
                        ) : null}

                        <View className={`flex-row items-center justify-end mt-1 gap-1 ${item.mediaUrl ? 'px-2 pb-1' : ''}`}>
                          {item.isEdited && !item.isDeleted ? (
                            <Text
                              className={`text-[9px] ${
                                isMe ? 'text-white/70' : 'text-gray-400'
                              }`}
                            >
                              edited
                            </Text>
                          ) : null}
                          <Text
                            className={`text-[10px] ${
                              item.isDeleted
                                ? 'text-gray-500'
                                : isMe
                                ? 'text-white/75'
                                : 'text-gray-400'
                            }`}
                          >
                            {item.time}
                          </Text>
                          {isMe && !item.isDeleted && (
                            <Ionicons
                              name={isSeen ? 'checkmark-done' : 'checkmark'}
                              size={13}
                              color={isSeen ? '#BAE6FD' : 'rgba(255,255,255,0.75)'}
                            />
                          )}
                        </View>
                      </View>

                      {/* Reactions pill */}
                      {item.reactions?.length > 0 && (
                        <View
                          className={`flex-row bg-white border border-gray-200 rounded-full px-2 py-0.5 -mt-2 self-${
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

                  {/* Instagram-style Seen / Sent status under latest sent message */}
                  {isLastMyMessage && !item.isDeleted && (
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
                          <Text className="text-[11px] font-semibold text-slate-500">
                            Seen
                          </Text>
                        </>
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
          <View className="flex-row items-center justify-between px-4 py-2 bg-blue-50 border-t border-blue-100">
            <View className="flex-1 mr-2">
              <Text className="text-[11px] font-bold text-chatpie-primary">
                {editingMsg ? 'Editing message' : 'Replying to'}
              </Text>
              <Text numberOfLines={1} className="text-xs text-gray-600">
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
        <View className="flex-row items-center px-3 py-2.5 border-t border-gray-200 bg-white">
          <View className="flex-1 flex-row items-center bg-gray-100 rounded-full px-3.5 py-1.5">
            <TouchableOpacity
              onPress={handlePickImage}
              disabled={sendingImage}
              className="mr-2"
            >
              {sendingImage ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Ionicons name="image-outline" size={21} color="#2563EB" />
              )}
            </TouchableOpacity>
            <TextInput
              className="flex-1 text-sm text-gray-900 py-1.5"
              placeholder="Message..."
              placeholderTextColor="#9CA3AF"
              value={text}
              onChangeText={emitTyping}
              onSubmitEditing={handleSend}
              style={{ outlineStyle: 'none' }}
            />
          </View>
          <TouchableOpacity
            onPress={handleSend}
            className="ml-2.5 w-10 h-10 rounded-full bg-chatpie-primary items-center justify-center"
          >
            <Ionicons name={editingMsg ? 'checkmark' : 'send'} size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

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
          <View className="bg-white rounded-t-3xl px-5 pt-4 pb-8">
            <View className="flex-row justify-around pb-4 border-b border-gray-100 mb-3">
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
              <Text className="ml-3 text-sm font-semibold text-gray-800">Reply</Text>
            </TouchableOpacity>

            {selectedMsg?.text ? (
              <TouchableOpacity
                onPress={() => handleCopy(selectedMsg)}
                className="flex-row items-center py-3"
              >
                <Ionicons name="copy-outline" size={20} color="#374151" />
                <Text className="ml-3 text-sm font-semibold text-gray-800">Copy</Text>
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
                <Text className="ml-3 text-sm font-semibold text-gray-800">Edit</Text>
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
    </SafeAreaView>
  );
}
