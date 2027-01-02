import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Accelerometer } from 'expo-sensors';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import TypingBubble from '../../../../components/TypingBubble';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import { connectSocket } from '../../../../utils/socketClient';

const SHAKE_THRESHOLD = 1.75;

const formatLocalTime = (createdAt, fallback = '') => {
  if (!createdAt) return fallback;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/**
 * ShareChat-style Ephemeral Shake & Chat:
 * - Two users who shake / tap Shake at the same time auto-connect instantly via Socket.IO.
 * - Opens an in-place chat box right here (NO MongoDB conversation or message history saved).
 * - Tapping "End Chat" closes the session for both users and wipes all messages immediately.
 */
export default function ShakeAndChatScreen({ navigation, user }) {
  const myUserId = user?.userId || user?.id || '';

  const [phase, setPhase] = useState('idle'); // 'idle' | 'searching' | 'chatting' | 'ended'
  const [roomId, setRoomId] = useState('');
  const [partner, setPartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [endedMessage, setEndedMessage] = useState('');
  const [toast, setToast] = useState(null);

  const listRef = useRef(null);
  const socketRef = useRef(null);
  const roomIdRef = useRef('');
  const typingTimerRef = useRef(null);
  const lastShakeRef = useRef(0);
  const lastPartnerIdRef = useRef('');

  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;
  const pulse3 = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;

  roomIdRef.current = roomId;

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  // Ambient glowing radar rings (active during idle / searching)
  useEffect(() => {
    if (phase === 'chatting') return undefined;

    const createPulse = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const a1 = createPulse(pulse1, 0);
    const a2 = createPulse(pulse2, 700);
    const a3 = createPulse(pulse3, 1400);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [phase, pulse1, pulse2, pulse3]);

  // Wipe ephemeral state cleanly
  const clearSession = useCallback(() => {
    setMessages([]);
    setText('');
    setPartnerTyping(false);
    setRoomId('');
    roomIdRef.current = '';
  }, []);

  // Bind real-time Socket.IO ephemeral Shake & Chat events
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindSocket = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;
      socketRef.current = activeSocket;

      activeSocket.off('shake_waiting');
      activeSocket.off('shake_matched');
      activeSocket.off('shake_message');
      activeSocket.off('shake_typing_start');
      activeSocket.off('shake_typing_stop');
      activeSocket.off('shake_ended');
      activeSocket.off('shake_error');

      activeSocket.on('shake_waiting', () => {
        if (!mounted) return;
        setPhase('searching');
      });

      // Instant auto-open chat box on match!
      activeSocket.on('shake_matched', ({ roomId: newRoomId, user: matched, message }) => {
        if (!mounted || !matched || !newRoomId) return;
        lastPartnerIdRef.current = matched.userId || matched.id || '';
        setMessages([]);
        setText('');
        setPartnerTyping(false);
        setEndedMessage('');
        setPartner(matched);
        setRoomId(newRoomId);
        roomIdRef.current = newRoomId;
        setPhase('chatting');
        showToast(message || `Connected with @${matched.username}!`, 'success');
      });

      activeSocket.on('shake_message', (msg) => {
        if (!mounted || !msg) return;
        if (roomIdRef.current && msg.roomId !== roomIdRef.current) return;
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
        setPartnerTyping(false);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
      });

      activeSocket.on('shake_typing_start', ({ roomId: rId }) => {
        if (rId === roomIdRef.current) {
          setPartnerTyping(true);
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
        }
      });

      activeSocket.on('shake_typing_stop', ({ roomId: rId }) => {
        if (rId === roomIdRef.current) setPartnerTyping(false);
      });

      activeSocket.on('shake_ended', ({ roomId: rId, message }) => {
        if (!mounted) return;
        if (rId && roomIdRef.current && rId !== roomIdRef.current) return;
        clearSession();
        setEndedMessage(message || 'Chat ended. No history saved.');
        setPhase('ended');
      });

      activeSocket.on('shake_error', ({ message }) => {
        if (!mounted) return;
        setPhase('idle');
        showToast(message || 'Connection lost. Please try again.', 'error');
      });
    };

    bindSocket();

    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.emit('shake_cancel');
        if (roomIdRef.current) {
          activeSocket.emit('shake_end_chat', { roomId: roomIdRef.current });
        }
        activeSocket.off('shake_waiting');
        activeSocket.off('shake_matched');
        activeSocket.off('shake_message');
        activeSocket.off('shake_typing_start');
        activeSocket.off('shake_typing_stop');
        activeSocket.off('shake_ended');
        activeSocket.off('shake_error');
      }
    };
  }, [clearSession]);

  const runWobble = useCallback(() => {
    wobble.setValue(0);
    Animated.sequence([
      Animated.timing(wobble, { toValue: 1, duration: 65, useNativeDriver: true }),
      Animated.timing(wobble, { toValue: -1, duration: 65, useNativeDriver: true }),
      Animated.timing(wobble, { toValue: 1, duration: 65, useNativeDriver: true }),
      Animated.timing(wobble, { toValue: -1, duration: 65, useNativeDriver: true }),
      Animated.timing(wobble, { toValue: 0, duration: 65, useNativeDriver: true }),
    ]).start();
  }, [wobble]);

  const triggerShakeSearch = useCallback(async () => {
    if (phase === 'searching' || phase === 'chatting') return;
    runWobble();
    setEndedMessage('');
    setPartner(null);
    clearSession();
    setPhase('searching');

    const sock = await connectSocket();
    if (!sock || !sock.connected) {
      setPhase('idle');
      showToast('Connection lost. Please try again.', 'error');
      return;
    }

    socketRef.current = sock;
    setTimeout(() => {
      sock.emit('shake_find', { excludeUserId: lastPartnerIdRef.current });
    }, 350);
  }, [clearSession, phase, runWobble]);

  const handleCancelSearch = () => {
    socketRef.current?.emit('shake_cancel');
    setPhase('idle');
  };

  const handleEndChat = () => {
    const activeRoom = roomIdRef.current;
    if (activeRoom) {
      socketRef.current?.emit('shake_end_chat', { roomId: activeRoom });
    }
    clearSession();
    setEndedMessage('Chat ended. No history saved.');
    setPhase('ended');
  };

  const handleCloseScreen = () => {
    if (roomIdRef.current) {
      socketRef.current?.emit('shake_end_chat', { roomId: roomIdRef.current });
    }
    socketRef.current?.emit('shake_cancel');
    clearSession();
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs');
    }
  };

  const handleTextChange = (val) => {
    setText(val);
    if (!roomIdRef.current || !socketRef.current) return;
    socketRef.current.emit('shake_typing_start', { roomId: roomIdRef.current });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit('shake_typing_stop', { roomId: roomIdRef.current });
    }, 1000);
  };

  const handleSendMessage = () => {
    const clean = text.trim();
    const activeRoom = roomIdRef.current;
    if (!clean || !activeRoom || !socketRef.current) return;

    setText('');
    socketRef.current.emit('shake_typing_stop', { roomId: activeRoom });

    socketRef.current.emit(
      'shake_message',
      { roomId: activeRoom, text: clean },
      (res) => {
        if (res?.success && res.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
          );
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
        } else {
          showToast(res?.message || 'Chat session ended.', 'info');
        }
      }
    );
  };

  // Real physical phone shake detection (Android / iOS)
  useEffect(() => {
    if (Platform.OS === 'web' || phase === 'chatting') return undefined;

    Accelerometer.setUpdateInterval(180);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();
      if (magnitude > SHAKE_THRESHOLD && now - lastShakeRef.current > 2000) {
        lastShakeRef.current = now;
        triggerShakeSearch();
      }
    });

    return () => sub?.remove();
  }, [phase, triggerShakeSearch]);

  const partnerAvatar =
    partner?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      partner?.name || partner?.username || 'U'
    )}&background=2563EB&color=fff`;

  // Ephemeral In-Place Chat Box (auto-opens on match, ZERO history saved!)
  if (phase === 'chatting' && partner) {
    return (
      <SafeAreaView className="flex-1 bg-[#F1F5F9] dark:bg-[#090E1A]" edges={['top', 'bottom']}>
        <Toast toast={toast} onHide={() => setToast(null)} />

        {/* Chat Header with End Chat & Close */}
        <View className="bg-white dark:bg-[#111827] border-b border-gray-200/80 dark:border-slate-800">
          <View
            style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}
            className="flex-row items-center justify-between px-3 py-2.5"
          >
            <View className="flex-row items-center flex-1 mr-2">
              <Avatar uri={partnerAvatar} size={40} online />
              <View className="ml-2.5 flex-1">
                <View className="flex-row items-center">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-extrabold text-gray-900 dark:text-slate-50"
                  >
                    {partner.name || partner.username}
                  </Text>
                  {partner.verified ? <VerifiedBadge size={13} /> : null}
                </View>
                <Text className="text-[11px] font-semibold text-emerald-600">
                  {partnerTyping ? 'typing...' : 'Live · Not saved'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleEndChat}
              activeOpacity={0.85}
              className="flex-row items-center bg-red-500 px-3.5 py-2 rounded-full"
            >
              <Ionicons name="close-circle-outline" size={16} color="#FFFFFF" />
              <Text className="text-white text-xs font-extrabold ml-1">
                End Chat
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Ephemeral Privacy Notice Banner */}
          <View className="mx-4 mt-3 mb-1 bg-blue-50 dark:bg-[#1E293B] border border-blue-200 dark:border-blue-900 rounded-2xl px-3.5 py-2 flex-row items-center">
            <Ionicons name="shield-checkmark" size={16} color="#2563EB" />
            <Text className="text-[11px] font-semibold text-blue-700 ml-2 flex-1">
              Anonymous Shake &amp; Chat — messages disappear forever when you end chat.
            </Text>
          </View>

          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            contentContainerStyle={{
              paddingHorizontal: 14,
              paddingTop: 14,
              paddingBottom: 28,
              gap: 8,
            }}
            ListFooterComponent={
              partnerTyping ? (
                <TypingBubble avatarUri={partnerAvatar} color="#2563EB" />
              ) : null
            }
            ListEmptyComponent={
              <View className="items-center py-16">
                <Avatar uri={partnerAvatar} size={64} online />
                <Text className="text-sm font-extrabold text-gray-800 dark:text-slate-100 mt-3">
                  Say Hi to {partner.name || `@${partner.username}`}!
                </Text>
                <Text className="text-xs text-gray-400 mt-1 text-center max-w-[240px]">
                  You both shook at the same time. Start chatting live!
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMe = item.senderId === myUserId;
              return (
                <View className={`flex-row ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <View
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 ${
                      isMe
                        ? 'bg-chatpie-primary rounded-br-sm'
                        : 'bg-white dark:bg-[#111827] border border-gray-100 dark:border-slate-800 rounded-bl-sm'
                    }`}
                  >
                    <Text
                      className={`text-sm leading-5 ${
                        isMe ? 'text-white' : 'text-gray-900 dark:text-slate-50'
                      }`}
                    >
                      {item.text}
                    </Text>
                    <Text
                      className={`text-[10px] mt-1 text-right ${
                        isMe ? 'text-white/75' : 'text-gray-400'
                      }`}
                    >
                      {formatLocalTime(item.createdAt, item.time)}
                    </Text>
                  </View>
                </View>
              );
            }}
          />

          {/* Message Input Bar */}
          <View className="flex-row items-center px-3 py-2.5 bg-white dark:bg-[#111827] border-t border-gray-200 dark:border-slate-700">
            <View className="flex-1 flex-row items-center bg-slate-100 dark:bg-[#1E293B] rounded-full px-4 py-1.5">
              <TextInput
                className="flex-1 text-sm text-gray-900 dark:text-slate-50 py-1.5"
                placeholder="Type a message..."
                placeholderTextColor="#94A3B8"
                value={text}
                onChangeText={handleTextChange}
                onSubmitEditing={handleSendMessage}
                style={{ outlineStyle: 'none' }}
              />
            </View>
            <TouchableOpacity
              onPress={handleSendMessage}
              activeOpacity={0.85}
              className="ml-2.5 w-10 h-10 rounded-full bg-chatpie-primary items-center justify-center"
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  const ringStyle = (val, color) => ({
    position: 'absolute',
    width: 146,
    height: 146,
    borderRadius: 73,
    borderWidth: 2,
    borderColor: color,
    opacity: val.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
    transform: [
      {
        scale: val.interpolate({ inputRange: [0, 1], outputRange: [1, 2.35] }),
      },
    ],
  });

  const wobbleRotate = wobble.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-15deg', '15deg'],
  });

  return (
    <LinearGradient
      colors={['#0F172A', '#1E3A8A', '#0C4A6E']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <Toast toast={toast} onHide={() => setToast(null)} />

        {/* Header */}
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <TouchableOpacity
            onPress={handleCloseScreen}
            className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 items-center justify-center"
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View className="flex-row items-center bg-white/10 border border-white/20 px-3.5 py-1.5 rounded-full">
            <View className="w-2 h-2 rounded-full bg-emerald-400 mr-2" />
            <Text className="text-white text-xs font-extrabold tracking-wider uppercase">
              Shake &amp; Chat Live
            </Text>
          </View>

          <View className="w-10" />
        </View>

        <View className="flex-1 items-center justify-center px-6">
          <View style={{ width: '100%', maxWidth: 420 }} className="items-center">
            {/* Radar Stage */}
            <View className="w-[290px] h-[250px] items-center justify-center mb-3">
              <Animated.View style={ringStyle(pulse1, '#2563EB')} />
              <Animated.View style={ringStyle(pulse2, '#0EA5E9')} />
              <Animated.View style={ringStyle(pulse3, '#38BDF8')} />

              <Animated.View style={{ transform: [{ rotate: wobbleRotate }] }}>
                <TouchableOpacity
                  onPress={triggerShakeSearch}
                  disabled={phase === 'searching'}
                  activeOpacity={0.88}
                >
                  <LinearGradient
                    colors={['#2563EB', '#0EA5E9', '#1D4ED8']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 142,
                      height: 142,
                      borderRadius: 71,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 3,
                      borderColor: 'rgba(255,255,255,0.45)',
                      shadowColor: '#2563EB',
                      shadowOffset: { width: 0, height: 12 },
                      shadowOpacity: 0.45,
                      shadowRadius: 20,
                      elevation: 10,
                    }}
                  >
                    {phase === 'searching' ? (
                      <ActivityIndicator size="large" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="shuffle" size={52} color="#FFFFFF" />
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            </View>

            {/* Title / Status */}
            <Text className="text-white text-2xl font-extrabold text-center">
              {phase === 'searching'
                ? 'Searching for someone...'
                : phase === 'ended'
                ? 'Chat Ended'
                : 'Shake to Chat'}
            </Text>
            <Text className="text-blue-100/80 text-sm text-center mt-2 max-w-[300px] leading-5">
              {phase === 'searching'
                ? 'Anyone else who shakes right now will auto-connect with you instantly!'
                : phase === 'ended'
                ? endedMessage || 'No chat history was saved.'
                : 'Shake your phone or tap below. Matches auto-open a private chat with zero history saved.'}
            </Text>

            {/* Action Buttons */}
            <View className="mt-7 w-full gap-3">
              {phase === 'searching' ? (
                <TouchableOpacity
                  onPress={handleCancelSearch}
                  activeOpacity={0.85}
                  className="bg-white/15 border border-white/30 rounded-full py-3.5 items-center"
                >
                  <Text className="text-white text-sm font-extrabold">
                    Cancel Searching
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={triggerShakeSearch}
                  activeOpacity={0.88}
                  className="rounded-full overflow-hidden"
                >
                  <LinearGradient
                    colors={['#2563EB', '#0EA5E9']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{
                      paddingVertical: 15,
                      borderRadius: 99,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                    }}
                  >
                    <Ionicons name="shuffle" size={18} color="#FFFFFF" />
                    <Text className="text-white text-sm font-extrabold ml-2">
                      {phase === 'ended' ? 'Shake Again' : 'Start Shake & Chat'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              {phase === 'ended' && (
                <TouchableOpacity
                  onPress={handleCloseScreen}
                  activeOpacity={0.85}
                  className="bg-white/10 border border-white/25 rounded-full py-3.5 items-center"
                >
                  <Text className="text-white text-sm font-bold">
                    Close
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
