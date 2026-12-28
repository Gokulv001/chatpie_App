import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Accelerometer } from 'expo-sensors';
import Toast from '../../../../components/Toast';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import { connectSocket } from '../../../../utils/socketClient';

const SHAKE_THRESHOLD = 1.75;

export default function ShakeAndChatScreen({ navigation }) {
  const [searching, setSearching] = useState(false);
  const [matchedUser, setMatchedUser] = useState(null);
  const [matchedConversationId, setMatchedConversationId] = useState('');
  const [emptyMessage, setEmptyMessage] = useState('');
  const [toast, setToast] = useState(null);

  const lastShakeRef = useRef(0);
  const lastMatchedIdRef = useRef('');
  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;
  const pulse3 = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  // Triple glowing ambient radar rings
  useEffect(() => {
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
  }, [pulse1, pulse2, pulse3]);

  // Listen to real-time Socket.IO shake events
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindSocket = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;

      activeSocket.on('shake_matched', ({ conversationId, user, message }) => {
        setSearching(false);
        setEmptyMessage('');
        if (user) {
          lastMatchedIdRef.current = user.userId || user.id;
          setMatchedUser(user);
          setMatchedConversationId(conversationId || '');
          showToast(message || `Matched with @${user.username}!`, 'success');
        }
      });

      activeSocket.on('shake_no_match', ({ message }) => {
        setSearching(false);
        setMatchedUser(null);
        setMatchedConversationId('');
        setEmptyMessage(message || 'No other users available right now.');
        showToast('No random person found yet.', 'info');
      });

      activeSocket.on('shake_error', ({ message }) => {
        setSearching(false);
        showToast(message || 'Connection lost. Please try again.', 'error');
      });
    };

    bindSocket();
    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.emit('shake_cancel');
        activeSocket.off('shake_matched');
        activeSocket.off('shake_no_match');
        activeSocket.off('shake_error');
      }
    };
  }, []);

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
    if (searching) return;
    runWobble();
    setSearching(true);
    setEmptyMessage('');

    const sock = await connectSocket();
    if (!sock || !sock.connected) {
      setSearching(false);
      showToast('Connection lost. Please try again.', 'error');
      return;
    }

    setTimeout(() => {
      sock.emit('shake_find', { excludeUserId: lastMatchedIdRef.current });
    }, 550);
  }, [runWobble, searching]);

  // Real phone Shake detection via Accelerometer (Android / iOS)
  useEffect(() => {
    if (Platform.OS === 'web') return;

    let subscription = null;
    Accelerometer.setUpdateInterval(180);

    subscription = Accelerometer.addListener(({ x, y, z }) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();
      if (magnitude > SHAKE_THRESHOLD && now - lastShakeRef.current > 2000) {
        lastShakeRef.current = now;
        triggerShakeSearch();
      }
    });

    return () => {
      subscription?.remove();
    };
  }, [triggerShakeSearch]);

  const handleStartChat = () => {
    if (!matchedUser || !matchedConversationId) return;
    navigation.replace('ChatDetail', {
      conversationId: matchedConversationId,
      otherUser: matchedUser,
    });
  };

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

  const matchedAvatar =
    matchedUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      matchedUser?.name || matchedUser?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <LinearGradient
      colors={['#0F172A', '#1E3A8A', '#0C4A6E']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <Toast toast={toast} onHide={() => setToast(null)} />

        {/* Glowing Dark Header */}
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 items-center justify-center"
          >
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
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
            {/* Highlighted Radar Stage */}
            <View className="w-[290px] h-[250px] items-center justify-center mb-3">
              <Animated.View style={ringStyle(pulse1, '#2563EB')} />
              <Animated.View style={ringStyle(pulse2, '#0EA5E9')} />
              <Animated.View style={ringStyle(pulse3, '#38BDF8')} />

              <Animated.View style={{ transform: [{ rotate: wobbleRotate }] }}>
                <TouchableOpacity
                  onPress={triggerShakeSearch}
                  disabled={searching}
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
                      shadowOpacity: 0.55,
                      shadowRadius: 28,
                      elevation: 12,
                    }}
                  >
                    {searching ? (
                      <ActivityIndicator size="large" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons
                          name="sparkles"
                          size={18}
                          color="rgba(255,255,255,0.9)"
                          style={{ marginBottom: 2 }}
                        />
                        <Ionicons
                          name="phone-portrait-outline"
                          size={44}
                          color="#FFFFFF"
                        />
                        <Text className="text-white text-xs font-extrabold mt-1 uppercase tracking-widest">
                          {Platform.OS === 'web' ? 'Tap' : 'Shake'}
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            </View>

            <Text className="text-2xl font-extrabold text-white text-center">
              {searching
                ? 'Finding a random match...'
                : matchedUser
                ? 'Itâ€™s a Match!'
                : 'Shake & Meet Someone New'}
            </Text>
            <Text className="text-xs text-white/75 text-center mt-1.5 leading-5 max-w-[290px]">
              {Platform.OS === 'web'
                ? 'Tap the glowing button above to match instantly with someone on ChatPie.'
                : 'Shake your phone or tap the button to match live over Socket.IO!'}
            </Text>

            {/* Glowing Matched User Card */}
            {matchedUser && !searching ? (
              <View
                className="w-full bg-white rounded-[30px] p-5 mt-6 items-center"
                style={{
                  shadowColor: '#2563EB',
                  shadowOffset: { width: 0, height: 12 },
                  shadowOpacity: 0.3,
                  shadowRadius: 24,
                  elevation: 10,
                }}
              >
                <View className="relative">
                  <Image
                    source={{ uri: matchedAvatar }}
                    style={{
                      width: 86,
                      height: 86,
                      borderRadius: 43,
                      backgroundColor: '#F3F4F6',
                      borderWidth: 3.5,
                      borderColor: '#2563EB',
                    }}
                  />
                  {matchedUser.online ? (
                    <View className="absolute right-1 bottom-1 w-4.5 h-4.5 rounded-full bg-emerald-500 border-2 border-white" />
                  ) : null}
                </View>

                <View className="flex-row items-center mt-3">
                  <Text className="text-lg font-extrabold text-gray-900">
                    {matchedUser.name}
                  </Text>
                  {matchedUser.verified ? <VerifiedBadge size={16} /> : null}
                </View>
                <Text className="text-xs font-semibold text-gray-500">
                  @{matchedUser.username}
                  {matchedUser.online ? ' Â· Online now' : ''}
                </Text>
                {matchedUser.bio ? (
                  <Text
                    numberOfLines={2}
                    className="text-xs text-gray-600 text-center mt-2 leading-4"
                  >
                    {matchedUser.bio}
                  </Text>
                ) : null}

                <View className="flex-row gap-2.5 w-full mt-5">
                  <TouchableOpacity
                    onPress={triggerShakeSearch}
                    className="flex-1 bg-gray-100 rounded-2xl py-3 items-center flex-row justify-center"
                  >
                    <Ionicons name="shuffle" size={16} color="#111827" />
                    <Text className="text-xs font-bold text-gray-900 ml-1.5">
                      Shake Again
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleStartChat}
                    className="flex-1 overflow-hidden rounded-2xl"
                  >
                    <LinearGradient
                      colors={['#2563EB', '#0EA5E9']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{
                        paddingVertical: 12,
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexDirection: 'row',
                      }}
                    >
                      <Ionicons name="chatbubbles" size={16} color="#FFFFFF" />
                      <Text className="text-xs font-extrabold text-white ml-1.5">
                        Start Chat
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {emptyMessage && !searching ? (
              <View className="mt-6 bg-white/10 border border-white/20 rounded-2xl px-5 py-4 items-center">
                <Ionicons name="people-outline" size={24} color="#FFFFFF" />
                <Text className="text-xs text-white/85 text-center mt-1.5">
                  {emptyMessage}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
