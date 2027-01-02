import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Linking,
  NativeModules,
  PermissionsAndroid,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { requireOptionalNativeModule } from 'expo-modules-core';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import { connectSocket } from '../../../../utils/socketClient';
import {
  endCallSession,
  minimizeCallSession,
  restoreCallSession,
} from '../callSession';

const buildIceServers = () => {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];

  // Optional TURN relay server for 4G/5G / strict carrier NAT traversal
  const turnUrl = process.env.EXPO_PUBLIC_TURN_URL || '';
  const turnUsername = process.env.EXPO_PUBLIC_TURN_USERNAME || '';
  const turnCredential = process.env.EXPO_PUBLIC_TURN_CREDENTIAL || '';
  if (turnUrl && turnUsername && turnCredential) {
    servers.push({
      urls: turnUrl.split(',').map((u) => u.trim()).filter(Boolean),
      username: turnUsername,
      credential: turnCredential,
    });
  }

  return { iceServers: servers };
};

const ICE_SERVERS = buildIceServers();

// Safe loader for WebRTC:
// - On Web: uses browser's built-in RTCPeerConnection + navigator.mediaDevices (live immediately!)
// - On Android/iOS: lazy-loads react-native-webrtc when compiled into the APK
let webrtcCache = undefined;
const getWebRTC = () => {
  if (webrtcCache !== undefined) return webrtcCache;
  if (Platform.OS === 'web') {
    if (
      typeof window !== 'undefined' &&
      window.RTCPeerConnection &&
      navigator?.mediaDevices?.getUserMedia
    ) {
      webrtcCache = {
        isBrowser: true,
        RTCPeerConnection: window.RTCPeerConnection,
        RTCSessionDescription: window.RTCSessionDescription,
        RTCIceCandidate: window.RTCIceCandidate,
        mediaDevices: navigator.mediaDevices,
        RTCView: null,
      };
      return webrtcCache;
    }
    webrtcCache = null;
    return null;
  }
  try {
    if (!NativeModules?.WebRTCModule) {
      webrtcCache = null;
      return null;
    }
    const mod = require('react-native-webrtc');
    if (mod?.RTCPeerConnection && mod?.mediaDevices) {
      webrtcCache = { ...mod, isBrowser: false };
      return webrtcCache;
    }
    webrtcCache = null;
  } catch {
    webrtcCache = null;
  }
  return webrtcCache;
};

const RINGTONE_SOURCE = require('../../../../../assets/ringtone.mp3');
const RINGBACK_SOURCE = require('../../../../../assets/ringback.wav');

// Safe lazy loader for expo-audio (custom incoming ringtone on Android/iOS)
let expoAudioCache = undefined;
const getExpoAudio = () => {
  if (expoAudioCache !== undefined) return expoAudioCache;
  if (Platform.OS === 'web') {
    expoAudioCache = null;
    return null;
  }
  try {
    const hasNative =
      typeof requireOptionalNativeModule === 'function' &&
      Boolean(requireOptionalNativeModule('ExpoAudio'));
    if (!hasNative) {
      expoAudioCache = null;
      return null;
    }
    const mod = require('expo-audio');
    expoAudioCache = typeof mod?.createAudioPlayer === 'function' ? mod : null;
  } catch {
    expoAudioCache = null;
  }
  return expoAudioCache;
};

// Safe lazy loader for react-native-incall-manager (real Android/iOS speakerphone routing)
let inCallManagerCache = undefined;
const getInCallManager = () => {
  if (inCallManagerCache !== undefined) return inCallManagerCache;
  if (Platform.OS === 'web') {
    inCallManagerCache = null;
    return null;
  }
  try {
    if (!NativeModules?.InCallManager) {
      inCallManagerCache = null;
      return null;
    }
    const mod = require('react-native-incall-manager');
    inCallManagerCache = mod?.default || mod || null;
  } catch {
    inCallManagerCache = null;
  }
  return inCallManagerCache;
};

// Safe lazy loader for expo-camera fallback preview (when WebRTC isn't compiled yet)
let expoCameraCache = undefined;
const getExpoCamera = () => {
  if (expoCameraCache !== undefined) return expoCameraCache;
  try {
    const hasNative =
      typeof requireOptionalNativeModule === 'function' &&
      Boolean(requireOptionalNativeModule('ExpoCamera'));
    if (!hasNative) {
      expoCameraCache = null;
      return null;
    }
    const mod = require('expo-camera');
    expoCameraCache = mod?.Camera && mod?.CameraView ? mod : null;
  } catch {
    expoCameraCache = null;
  }
  return expoCameraCache;
};

const formatDuration = (secs) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/**
 * Instagram-style real two-way Voice & Video Call screen powered by WebRTC + Socket.IO.
 * Handles:
 * - Runtime Camera & Microphone permissions
 * - Live peer-to-peer audio & video streaming via react-native-webrtc
 * - Remote full-screen video + floating local PiP preview
 * - Front/rear camera flip, mic mute, camera toggle, call timer
 * - Zero-crash graceful fallback when running on older APKs without WebRTCModule
 */
export default function CallScreen({ session, route, navigation }) {
  const params = session || route?.params || {};
  const {
    conversationId = '',
    otherUser = {},
    callType = 'audio',
    direction = 'outgoing',
    callId: initialCallId = '',
    minimized = false,
  } = params;

  const isVideo = callType === 'video';
  const targetUserId = otherUser?.userId || otherUser?.id || '';

  const [callId, setCallId] = useState(initialCallId);
  const [status, setStatus] = useState(
    direction === 'incoming' ? 'incoming' : 'calling'
  ); // 'calling' | 'ringing' | 'incoming' | 'connected' | 'ended'
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(isVideo);
  const [videoEnabled, setVideoEnabled] = useState(isVideo);
  const [frontCamera, setFrontCamera] = useState(true);
  const [toast, setToast] = useState(null);

  // Smooth minimize <-> fullscreen animation driver (0 = full screen, 1 = minimized pill)
  const minAnim = useRef(new Animated.Value(minimized ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(minAnim, {
      toValue: minimized ? 1 : 0,
      tension: 65,
      friction: 10,
      useNativeDriver: true,
    }).start();
  }, [minAnim, minimized]);

  // Permissions state
  const [micGranted, setMicGranted] = useState(null);
  const [camGranted, setCamGranted] = useState(isVideo ? null : true);
  const [canAskAgain, setCanAskAgain] = useState(true);

  // WebRTC stream URLs (native <RTCView>) & raw MediaStream objects (Web <audio>/<video>)
  const [localStreamURL, setLocalStreamURL] = useState(null);
  const [remoteStreamURL, setRemoteStreamURL] = useState(null);
  const [localMediaStream, setLocalMediaStream] = useState(null);
  const [remoteMediaStream, setRemoteMediaStream] = useState(null);
  const [mediaState, setMediaState] = useState('idle'); // 'idle' | 'connecting' | 'live' | 'failed'
  const [hasWebRTC, setHasWebRTC] = useState(Boolean(getWebRTC()));

  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;
  const socketRef = useRef(null);
  const callIdRef = useRef(initialCallId);
  const pcRef = useRef(null);
  const pcPromiseRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteStreamObjRef = useRef(null);
  const frontCameraRef = useRef(true);
  const hasStartedCallRef = useRef(false);
  const hasCreatedOfferRef = useRef(false);
  const reconnectTimerRef = useRef(null);
  const hasRestartedIceRef = useRef(false);
  const pendingIceRef = useRef([]);
  const pendingOfferRef = useRef(null);

  frontCameraRef.current = frontCamera;

  // Bind raw browser MediaStreams to HTML <audio>/<video> elements on Web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (remoteAudioRef.current && remoteMediaStream) {
      remoteAudioRef.current.srcObject = remoteMediaStream;
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = 1.0;
      remoteAudioRef.current.play?.().catch((e) => {
        console.log('[Call] Audio play blocked:', e?.message);
      });
    }
    if (remoteVideoRef.current && remoteMediaStream) {
      remoteVideoRef.current.srcObject = remoteMediaStream;
      remoteVideoRef.current.play?.().catch(() => {});
    }
  }, [remoteMediaStream]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (localVideoRef.current && localMediaStream) {
      localVideoRef.current.srcObject = localMediaStream;
      localVideoRef.current.play?.().catch(() => {});
    }
  }, [localMediaStream]);

  callIdRef.current = callId;

  const otherAvatar =
    otherUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      otherUser?.name || otherUser?.username || 'U'
    )}&background=2563EB&color=fff`;

  const closeCallScreen = useCallback(() => {
    if (session) {
      endCallSession();
      return;
    }
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      navigation?.navigate?.('MainTabs');
    }
  }, [navigation, session]);

  // Clean up WebRTC peer connection & media tracks
  const cleanupWebRTC = useCallback(() => {
    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });
        localStreamRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      hasRestartedIceRef.current = false;
      hasCreatedOfferRef.current = false;
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      pcPromiseRef.current = null;
      const inCall = getInCallManager();
      if (inCall?.stop) {
        inCall.stop();
      }
    } catch {}
    setLocalStreamURL(null);
    setRemoteStreamURL(null);
    setLocalMediaStream(null);
    setRemoteMediaStream(null);
    remoteStreamObjRef.current = null;
    pendingIceRef.current = [];
    pendingOfferRef.current = null;
  }, []);

  // Request Microphone & Camera permissions
  const requestCallPermissions = useCallback(async () => {
    try {
      if (Platform.OS === 'android') {
        const perms = isVideo
          ? [
              PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
              PermissionsAndroid.PERMISSIONS.CAMERA,
            ]
          : [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
        const results = await PermissionsAndroid.requestMultiple(perms);
        const micOk =
          results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
          PermissionsAndroid.RESULTS.GRANTED;
        const camOk = !isVideo
          ? true
          : results[PermissionsAndroid.PERMISSIONS.CAMERA] ===
            PermissionsAndroid.RESULTS.GRANTED;
        const neverAsk =
          results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
            PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ||
          (isVideo &&
            results[PermissionsAndroid.PERMISSIONS.CAMERA] ===
              PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);

        setMicGranted(micOk);
        setCamGranted(camOk);
        setCanAskAgain(!neverAsk);

        if (!micOk || !camOk) {
          setToast({
            message: !micOk
              ? 'Microphone permission is required for calls.'
              : 'Camera permission is required for video calls.',
            type: 'error',
            id: Date.now(),
          });
        }
        return micOk && camOk;
      }

      if (Platform.OS === 'web' && navigator?.mediaDevices?.getUserMedia) {
        try {
          const testStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: isVideo,
          });
          testStream.getTracks().forEach((t) => t.stop());
          setMicGranted(true);
          setCamGranted(true);
          return true;
        } catch {
          setMicGranted(false);
          if (isVideo) setCamGranted(false);
          setToast({
            message: isVideo
              ? 'Please allow Camera & Microphone access in Chrome.'
              : 'Please allow Microphone access in Chrome.',
            type: 'error',
            id: Date.now(),
          });
          return false;
        }
      }

      const expoCam = getExpoCamera();
      if (expoCam?.Camera) {
        const micRes = await expoCam.Camera.requestMicrophonePermissionsAsync();
        setMicGranted(Boolean(micRes?.granted));
        let ok = Boolean(micRes?.granted);
        let askAgain = micRes?.canAskAgain !== false;

        if (isVideo) {
          const camRes = await expoCam.Camera.requestCameraPermissionsAsync();
          setCamGranted(Boolean(camRes?.granted));
          ok = ok && Boolean(camRes?.granted);
          askAgain = askAgain && camRes?.canAskAgain !== false;
        }
        setCanAskAgain(askAgain);
        return ok;
      }

      setMicGranted(true);
      setCamGranted(true);
      return true;
    } catch {
      setMicGranted(false);
      if (isVideo) setCamGranted(false);
      return false;
    }
  }, [isVideo]);

  // Create RTCPeerConnection and attach local audio/video stream BEFORE exposing pcRef
  // (prevents race where webrtc_offer is answered before local mic/camera tracks are added)
  const createPeerConnection = useCallback(async () => {
    const webrtc = getWebRTC();
    if (!webrtc) return null;
    setHasWebRTC(true);

    if (pcRef.current) return pcRef.current;
    if (pcPromiseRef.current) return pcPromiseRef.current;

    const promise = (async () => {
      const { RTCPeerConnection, mediaDevices } = webrtc;
      const pc = new RTCPeerConnection(ICE_SERVERS);

      // Acquire real microphone (+ camera for video calls) stream FIRST
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: isVideo
          ? {
              facingMode: frontCameraRef.current ? 'user' : 'environment',
              width: { ideal: 640 },
              height: { ideal: 480 },
              frameRate: { ideal: 24 },
            }
          : false,
      });

      localStreamRef.current = stream;
      if (typeof stream.toURL === 'function') {
        setLocalStreamURL(stream.toURL());
      } else {
        setLocalMediaStream(stream);
      }

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // Send local ICE candidates to peer via Socket.IO
      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current && targetUserId) {
          const candidatePayload =
            typeof event.candidate.toJSON === 'function'
              ? event.candidate.toJSON()
              : event.candidate;
          socketRef.current.emit('webrtc_ice_candidate', {
            targetUserId,
            callId: callIdRef.current,
            candidate: candidatePayload,
          });
        }
      };

      // Receive remote peer audio/video stream (handles both event.streams and standalone event.track)
      pc.ontrack = (event) => {
        console.log('[Call] Remote track received:', event.track?.kind);
        let remoteStream = event.streams?.[0] || null;
        if (!remoteStream && event.track) {
          if (!remoteStreamObjRef.current) {
            const StreamCtor =
              webrtc.MediaStream ||
              (typeof window !== 'undefined' ? window.MediaStream : null);
            remoteStreamObjRef.current = StreamCtor ? new StreamCtor() : null;
          }
          if (remoteStreamObjRef.current) {
            const exists = remoteStreamObjRef.current
              .getTracks?.()
              ?.some((t) => t.id === event.track.id);
            if (!exists) {
              remoteStreamObjRef.current.addTrack?.(event.track);
            }
            remoteStream = remoteStreamObjRef.current;
          }
        }
        if (!remoteStream) return;
        setMediaState('live');
        if (typeof remoteStream.toURL === 'function') {
          setRemoteStreamURL(remoteStream.toURL());
        } else {
          setRemoteMediaStream(remoteStream);
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = remoteStream;
            remoteAudioRef.current.muted = false;
            remoteAudioRef.current.volume = 1.0;
            remoteAudioRef.current.play?.().catch(() => {});
          }
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log('[Call] ICE state:', pc.iceConnectionState);
        const state = pc.iceConnectionState;

        if (state === 'connected' || state === 'completed') {
          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
          }
          hasRestartedIceRef.current = false;
          setMediaState('live');
          return;
        }

        if (state === 'checking') {
          setMediaState('connecting');
          return;
        }

        if (state === 'disconnected') {
          setMediaState('reconnecting');
          if (!reconnectTimerRef.current) {
            reconnectTimerRef.current = setTimeout(() => {
              reconnectTimerRef.current = null;
              if (pcRef.current?.iceConnectionState === 'disconnected') {
                setMediaState('failed');
                setStatus('ended');
                cleanupWebRTC();
                setToast({
                  message: 'Call ended · Connection lost',
                  type: 'info',
                  id: Date.now(),
                });
                setTimeout(() => closeCallScreen(), 1200);
              }
            }, 9000);
          }
          return;
        }

        if (state === 'failed') {
          // Attempt ONE silent ICE restart before ending cleanly
          if (!hasRestartedIceRef.current) {
            hasRestartedIceRef.current = true;
            setMediaState('reconnecting');
            try {
              pc.restartIce?.();
            } catch {}
            if (!reconnectTimerRef.current) {
              reconnectTimerRef.current = setTimeout(() => {
                reconnectTimerRef.current = null;
                const s = pcRef.current?.iceConnectionState;
                if (s !== 'connected' && s !== 'completed') {
                  setMediaState('failed');
                  setStatus('ended');
                  cleanupWebRTC();
                  setToast({
                    message: 'Call ended · Poor connection',
                    type: 'info',
                    id: Date.now(),
                  });
                  setTimeout(() => closeCallScreen(), 1200);
                }
              }, 8000);
            }
          } else {
            setMediaState('failed');
            setStatus('ended');
            cleanupWebRTC();
            setToast({
              message: 'Call ended · Poor connection',
              type: 'info',
              id: Date.now(),
            });
            setTimeout(() => closeCallScreen(), 1200);
          }
        }
      };

      pc.onconnectionstatechange = () => {
        console.log('[Call] Connection state:', pc.connectionState);
        if (pc.connectionState === 'connected') {
          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
          }
          setStatus('connected');
          setMediaState('live');
        } else if (pc.connectionState === 'disconnected') {
          setMediaState('reconnecting');
        }
      };

      // Expose pcRef ONLY after local tracks and handlers are fully attached
      pcRef.current = pc;
      return pc;
    })();

    pcPromiseRef.current = promise;
    try {
      return await promise;
    } catch (err) {
      pcPromiseRef.current = null;
      throw err;
    }
  }, [isVideo, targetUserId]);

  const flushPendingIce = useCallback(async (pc) => {
    const webrtc = getWebRTC();
    if (!webrtc?.RTCIceCandidate || !pc) return;
    const queued = [...pendingIceRef.current];
    pendingIceRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new webrtc.RTCIceCandidate(candidate));
      } catch {}
    }
  }, []);

  // Ask permissions right on launch
  useEffect(() => {
    requestCallPermissions();
    return () => {
      cleanupWebRTC();
    };
  }, [cleanupWebRTC, requestCallPermissions]);

  // Pulsing ring animation while calling / ringing / incoming
  useEffect(() => {
    if (status === 'connected' || status === 'ended') return undefined;

    const createLoop = (anim, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 1800,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const l1 = createLoop(pulse1, 0);
    const l2 = createLoop(pulse2, 700);
    l1.start();
    l2.start();
    return () => {
      l1.stop();
      l2.stop();
    };
  }, [pulse1, pulse2, status]);

  // Real-time ringing sound:
  // - Incoming call: plays custom Catwoman BGM (assets/ringtone.mp3) on Web & Mobile + Vibration
  // - Outgoing call: plays soft ringback tone on Web
  useEffect(() => {
    const shouldRing =
      status === 'calling' || status === 'ringing' || status === 'incoming';
    if (!shouldRing) {
      if (Platform.OS !== 'web') {
        try {
          Vibration.cancel();
        } catch {}
      }
      return undefined;
    }

    let htmlRingtone = null;
    let nativePlayer = null;
    let ctx = null;
    let intervalId = null;
    let usedInCallRing = false;
    let usedInCallRingback = false;
    let cancelled = false;

    if (status === 'incoming') {
      // Mobile haptic vibration alongside ringtone
      if (Platform.OS !== 'web') {
        try {
          Vibration.vibrate([0, 650, 450, 650], true);
        } catch {}

        // Ensure audio plays loudly even if device is in silent mode, then play ringtone
        const startMobileRing = async () => {
          const expoAudio = getExpoAudio();
          const inCall = getInCallManager();
          let startedCustom = false;

          if (expoAudio?.createAudioPlayer) {
            try {
              if (typeof expoAudio.setAudioModeAsync === 'function') {
                await expoAudio.setAudioModeAsync({
                  playsInSilentMode: true,
                  shouldPlayInBackground: false,
                  interruptionMode: 'doNotMix',
                });
              }
              if (cancelled) return;
              const player = expoAudio.createAudioPlayer(RINGTONE_SOURCE);
              player.loop = true;
              try {
                player.volume = 1;
              } catch {}
              player.play?.();
              nativePlayer = player;
              startedCustom = true;
            } catch {
              nativePlayer = null;
              startedCustom = false;
            }
          }

          // Reliable system ringtone fallback if expo-audio isn't built or throws
          if (!startedCustom && !cancelled && inCall?.startRingtone) {
            try {
              inCall.startRingtone('_DEFAULT_');
              usedInCallRing = true;
            } catch {}
          }
        };

        startMobileRing();
      } else if (typeof window !== 'undefined' && typeof window.Audio === 'function') {
        // Web browser: play custom Catwoman BGM MP3 directly
        try {
          const uri =
            typeof RINGTONE_SOURCE === 'string'
              ? RINGTONE_SOURCE
              : RINGTONE_SOURCE?.default || RINGTONE_SOURCE?.uri || '';
          if (uri) {
            htmlRingtone = new window.Audio(uri);
            htmlRingtone.loop = true;
            htmlRingtone.volume = 0.85;
            htmlRingtone.play?.().catch(() => {});
          }
        } catch {}
      }
    }

    // Outgoing ringback tone ("dru-dru") on Mobile via expo-audio (with InCallManager fallback)
    if ((status === 'calling' || status === 'ringing') && Platform.OS !== 'web') {
      const startMobileRingback = async () => {
        const expoAudio = getExpoAudio();
        const inCall = getInCallManager();
        let started = false;

        if (expoAudio?.createAudioPlayer) {
          try {
            if (typeof expoAudio.setAudioModeAsync === 'function') {
              await expoAudio.setAudioModeAsync({
                playsInSilentMode: true,
                shouldPlayInBackground: false,
                interruptionMode: 'doNotMix',
              });
            }
            if (cancelled) return;
            const player = expoAudio.createAudioPlayer(RINGBACK_SOURCE);
            player.loop = true;
            try {
              player.volume = 1;
            } catch {}
            player.play?.();
            nativePlayer = player;
            started = true;
          } catch {
            nativePlayer = null;
            started = false;
          }
        }

        if (!started && !cancelled && inCall?.startRingback) {
          try {
            inCall.startRingback('_DEFAULT_');
            usedInCallRingback = true;
          } catch {}
        }
      };

      startMobileRingback();
    }

    // Outgoing ringback tone on Web
    if (
      (status === 'calling' || status === 'ringing') &&
      Platform.OS === 'web' &&
      typeof window !== 'undefined'
    ) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
          const playRingBurst = () => {
            if (!ctx || ctx.state === 'closed') return;
            if (ctx.state === 'suspended') {
              ctx.resume?.().catch(() => {});
            }
            const now = ctx.currentTime;
            [440, 480].forEach((f) => {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(f, now);
              gain.gain.setValueAtTime(0.001, now);
              gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
              gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start(now);
              osc.stop(now + 0.9);
            });
          };

          playRingBurst();
          intervalId = setInterval(playRingBurst, 3200);
        } catch {}
      }
    }

    return () => {
      cancelled = true;
      if (htmlRingtone) {
        try {
          htmlRingtone.pause?.();
          htmlRingtone.currentTime = 0;
        } catch {}
      }
      if (nativePlayer) {
        try {
          nativePlayer.pause?.();
          nativePlayer.remove?.();
        } catch {}
      }
      if (usedInCallRing) {
        try {
          getInCallManager()?.stopRingtone?.();
        } catch {}
      }
      if (usedInCallRingback) {
        try {
          getInCallManager()?.stopRingback?.();
        } catch {}
      }
      if (intervalId) clearInterval(intervalId);
      if (ctx && ctx.state !== 'closed') {
        ctx.close?.().catch(() => {});
      }
      if (Platform.OS !== 'web') {
        try {
          Vibration.cancel();
        } catch {}
      }
    };
  }, [status]);

  // Pause call duration timer if media is reconnecting/ended
  useEffect(() => {
    if (status !== 'connected' || mediaState === 'failed') return undefined;
    const timer = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [mediaState, status]);

  // Auto-end unanswered outgoing call after 45 seconds
  useEffect(() => {
    if (status !== 'calling' && status !== 'ringing') return undefined;
    const timeout = setTimeout(() => {
      cleanupWebRTC();
      socketRef.current?.emit('end_call', {
        targetUserId,
        callId: callIdRef.current,
        conversationId,
      });
      setStatus('ended');
      setToast({ message: 'No answer', type: 'info', id: Date.now() });
      setTimeout(() => closeCallScreen(), 1200);
    }, 45000);
    return () => clearTimeout(timeout);
  }, [cleanupWebRTC, closeCallScreen, conversationId, status, targetUserId]);

  // Real-time Socket.IO + WebRTC SDP/ICE signaling
  useEffect(() => {
    let mounted = true;

    const setup = async () => {
      const socket = await connectSocket();
      if (!socket || !mounted) return;
      socketRef.current = socket;

      const onAccepted = async ({ callId: cId }) => {
        if (callIdRef.current && cId && cId !== callIdRef.current) return;
        setStatus('connected');

        // Prevent duplicate offers / mismatched m-line order errors
        if (hasCreatedOfferRef.current) return;

        // Caller creates and sends WebRTC SDP Offer strictly once per call
        const webrtc = getWebRTC();
        if (!webrtc) return;
        try {
          const pc = await createPeerConnection();
          if (!pc) return;
          if (hasCreatedOfferRef.current || pc.signalingState !== 'stable') {
            return;
          }
          hasCreatedOfferRef.current = true;
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: isVideo,
          });
          await pc.setLocalDescription(offer);
          socket.emit('webrtc_offer', {
            targetUserId,
            callId: callIdRef.current,
            sdp: offer,
          });
        } catch (err) {
          setToast({
            message: err?.message || 'Could not establish call stream.',
            type: 'error',
            id: Date.now(),
          });
        }
      };

      const onOffer = async ({ callId: cId, sdp }) => {
        if (callIdRef.current && cId && cId !== callIdRef.current) return;
        const webrtc = getWebRTC();
        if (!webrtc || !sdp) return;

        // If callee hasn't pressed Accept yet, store the offer until Accept
        if (!pcRef.current) {
          pendingOfferRef.current = sdp;
          return;
        }

        try {
          if (pcRef.current.signalingState !== 'stable') return;
          await pcRef.current.setRemoteDescription(
            new webrtc.RTCSessionDescription(sdp)
          );
          await flushPendingIce(pcRef.current);
          const answer = await pcRef.current.createAnswer();
          await pcRef.current.setLocalDescription(answer);
          socket.emit('webrtc_answer', {
            targetUserId,
            callId: callIdRef.current,
            sdp: answer,
          });
        } catch (err) {
          setToast({
            message: err?.message || 'Could not answer call stream.',
            type: 'error',
            id: Date.now(),
          });
        }
      };

      const onAnswer = async ({ callId: cId, sdp }) => {
        if (callIdRef.current && cId && cId !== callIdRef.current) return;
        const webrtc = getWebRTC();
        if (!webrtc || !pcRef.current || !sdp) return;
        if (pcRef.current.signalingState !== 'have-local-offer') return;
        try {
          await pcRef.current.setRemoteDescription(
            new webrtc.RTCSessionDescription(sdp)
          );
          await flushPendingIce(pcRef.current);
        } catch {}
      };

      const onIceCandidate = async ({ callId: cId, candidate }) => {
        if (callIdRef.current && cId && cId !== callIdRef.current) return;
        const webrtc = getWebRTC();
        if (!webrtc || !candidate) return;
        if (pcRef.current?.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(
              new webrtc.RTCIceCandidate(candidate)
            );
          } catch {}
        } else {
          pendingIceRef.current.push(candidate);
        }
      };

      const onRejected = ({ callId: cId }) => {
        if (callIdRef.current && cId && cId !== callIdRef.current) return;
        cleanupWebRTC();
        setStatus('ended');
        setToast({ message: 'Call declined', type: 'info', id: Date.now() });
        setTimeout(() => closeCallScreen(), 900);
      };

      const onEnded = ({ callId: cId, reason } = {}) => {
        if (callIdRef.current && cId && cId !== callIdRef.current) return;
        cleanupWebRTC();
        setStatus('ended');
        setToast({
          message:
            reason === 'network_lost'
              ? 'Call ended · Partner lost connection'
              : 'Call ended',
          type: 'info',
          id: Date.now(),
        });
        setTimeout(() => closeCallScreen(), 1100);
      };

      // Always clear any stale listeners first so offer/answer never fire twice
      socket.off('call_accepted');
      socket.off('webrtc_offer');
      socket.off('webrtc_answer');
      socket.off('webrtc_ice_candidate');
      socket.off('call_rejected');
      socket.off('call_ended');

      socket.on('call_accepted', onAccepted);
      socket.on('webrtc_offer', onOffer);
      socket.on('webrtc_answer', onAnswer);
      socket.on('webrtc_ice_candidate', onIceCandidate);
      socket.on('call_rejected', onRejected);
      socket.on('call_ended', onEnded);

      if (direction === 'outgoing' && targetUserId && !hasStartedCallRef.current) {
        hasStartedCallRef.current = true;
        socket.emit(
          'call_user',
          { targetUserId, conversationId, callType },
          (res) => {
            if (!mounted) return;
            if (res?.success) {
              setCallId(res.callId);
              setStatus(res.online ? 'ringing' : 'calling');
            } else {
              setToast({
                message: res?.message || 'Could not start call.',
                type: 'error',
                id: Date.now(),
              });
            }
          }
        );
      }

      return () => {
        socket.off('call_accepted', onAccepted);
        socket.off('webrtc_offer', onOffer);
        socket.off('webrtc_answer', onAnswer);
        socket.off('webrtc_ice_candidate', onIceCandidate);
        socket.off('call_rejected', onRejected);
        socket.off('call_ended', onEnded);
      };
    };

    const cleanupPromise = setup();
    return () => {
      mounted = false;
      cleanupPromise?.then?.((fn) => fn?.());
    };
  }, [
    callType,
    cleanupWebRTC,
    closeCallScreen,
    conversationId,
    createPeerConnection,
    direction,
    flushPendingIce,
    isVideo,
    targetUserId,
  ]);

  const handleAccept = async () => {
    const ok = await requestCallPermissions();
    if (!ok) return;

    // Unlock browser audio playback directly inside the user click gesture
    if (Platform.OS === 'web' && remoteAudioRef.current) {
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = 1.0;
      remoteAudioRef.current.play?.().catch(() => {});
    }

    setMediaState('connecting');
    setStatus('connected');

    const webrtc = getWebRTC();
    let pc = null;
    if (webrtc) {
      try {
        // Prepare local peer connection + mic/camera tracks BEFORE emitting accept_call
        pc = await createPeerConnection();
      } catch (err) {
        setToast({
          message: err?.message || 'Could not start microphone/camera.',
          type: 'error',
          id: Date.now(),
        });
      }
    }

    socketRef.current?.emit('accept_call', {
      targetUserId,
      callId: callIdRef.current,
      conversationId,
    });

    if (webrtc && pc && pendingOfferRef.current) {
      try {
        const sdp = pendingOfferRef.current;
        pendingOfferRef.current = null;
        await pc.setRemoteDescription(new webrtc.RTCSessionDescription(sdp));
        await flushPendingIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socketRef.current?.emit('webrtc_answer', {
          targetUserId,
          callId: callIdRef.current,
          sdp: answer,
        });
      } catch (err) {
        setToast({
          message: err?.message || 'Could not connect call media.',
          type: 'error',
          id: Date.now(),
        });
      }
    }
  };

  const handleReject = () => {
    cleanupWebRTC();
    socketRef.current?.emit('reject_call', {
      targetUserId,
      callId: callIdRef.current,
      conversationId,
    });
    setStatus('ended');
    closeCallScreen();
  };

  const handleEndCall = () => {
    cleanupWebRTC();
    socketRef.current?.emit('end_call', {
      targetUserId,
      callId: callIdRef.current,
      conversationId,
      duration: elapsed,
      callType,
    });
    setStatus('ended');
    closeCallScreen();
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    localStreamRef.current?.getAudioTracks()?.forEach((track) => {
      track.enabled = !nextMuted;
    });
  };

  // Start native audio routing (Loudspeaker vs Earpiece) when call connects
  useEffect(() => {
    if (status !== 'connected') return undefined;
    const inCall = getInCallManager();
    if (inCall) {
      try {
        inCall.start?.({ media: isVideo ? 'video' : 'audio', auto: true });
        inCall.setForceSpeakerphoneOn?.(speaker);
        inCall.setSpeakerphoneOn?.(speaker);
      } catch {}
    }
    return () => {
      // Stop is called in cleanupWebRTC() on hang up / unmount
    };
  }, [isVideo, status]);

  const toggleSpeaker = () => {
    const nextSpeaker = !speaker;
    setSpeaker(nextSpeaker);

    const inCall = getInCallManager();
    if (inCall) {
      try {
        inCall.setForceSpeakerphoneOn?.(nextSpeaker);
        inCall.setSpeakerphoneOn?.(nextSpeaker);
        setToast({
          message: nextSpeaker ? 'Speaker ON' : 'Earpiece ON',
          type: 'info',
          id: Date.now(),
        });
      } catch {}
      return;
    }

    if (Platform.OS === 'web' && remoteAudioRef.current) {
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = nextSpeaker ? 1.0 : 0.4;
      setToast({
        message: nextSpeaker ? 'Speaker volume: High' : 'Speaker volume: Low',
        type: 'info',
        id: Date.now(),
      });
      return;
    }

    // Older APK without react-native-incall-manager compiled yet
    setToast({
      message: 'Rebuild Android APK (eas build) to switch Earpiece / Speaker.',
      type: 'info',
      id: Date.now(),
    });
  };

  const toggleVideo = () => {
    const nextVideo = !videoEnabled;
    setVideoEnabled(nextVideo);
    localStreamRef.current?.getVideoTracks()?.forEach((track) => {
      track.enabled = nextVideo;
    });
  };

  const flipCamera = () => {
    setFrontCamera((p) => !p);
    localStreamRef.current?.getVideoTracks()?.forEach((track) => {
      if (typeof track._switchCamera === 'function') {
        track._switchCamera();
      }
    });
  };

  const getStatusText = () => {
    if (status === 'incoming') {
      return isVideo ? 'Incoming video call...' : 'Incoming voice call...';
    }
    if (status === 'ringing') return 'Ringing...';
    if (status === 'calling') return 'Calling...';
    if (status === 'connected') return formatDuration(elapsed);
    return 'Call ended';
  };

  const webrtcMod = getWebRTC();
  const RTCView = webrtcMod?.RTCView || null;
  const expoCamMod = getExpoCamera();
  const CameraView = expoCamMod?.CameraView || null;

  const showRemoteVideo = Boolean(
    isVideo &&
      ((RTCView && remoteStreamURL) || (Platform.OS === 'web' && remoteMediaStream))
  );
  const showLocalWebRTCPip = Boolean(
    isVideo &&
      videoEnabled &&
      ((RTCView && localStreamURL) || (Platform.OS === 'web' && localMediaStream))
  );
  const showFallbackLocalCamera =
    !RTCView &&
    Platform.OS !== 'web' &&
    Boolean(CameraView) &&
    isVideo &&
    videoEnabled &&
    camGranted === true;

  const missingPermission =
    micGranted === false || (isVideo && camGranted === false);

  const fullOpacity = minAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [1, 0.15, 0],
  });
  const fullScale = minAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.88],
  });
  const fullTranslateY = minAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -60],
  });
  const pillOpacity = minAnim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0.25, 1],
  });
  const pillTranslateY = minAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-70, 0],
  });

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
      }}
    >
      {/* Always-mounted Browser Audio Element (stays live even while minimized!) */}
      {Platform.OS === 'web' ? (
        <audio ref={remoteAudioRef} autoPlay playsInline style={{ display: 'none' }} />
      ) : null}

      {/* Full-Screen Call Stage (stays mounted so audio/video never drop!) */}
      <Animated.View
        pointerEvents={minimized ? 'none' : 'auto'}
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: '#0F172A',
            opacity: fullOpacity,
            transform: [{ translateY: fullTranslateY }, { scale: fullScale }],
          },
        ]}
      >

      {/* Full-screen Remote Video Stream (or Fallback Preview / Gradient) */}
      {showRemoteVideo && Platform.OS === 'web' ? (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : showRemoteVideo ? (
        <RTCView
          streamURL={remoteStreamURL}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
        />
      ) : showLocalWebRTCPip && Platform.OS === 'web' ? (
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: frontCamera ? 'scaleX(-1)' : 'none',
          }}
        />
      ) : showLocalWebRTCPip ? (
        <RTCView
          streamURL={localStreamURL}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
          mirror={frontCamera}
        />
      ) : showFallbackLocalCamera ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing={frontCamera ? 'front' : 'back'}
          mute={muted}
        />
      ) : (
        <LinearGradient
          colors={['#1E3A8A', '#2563EB', '#0EA5E9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      {(showRemoteVideo || showLocalWebRTCPip || showFallbackLocalCamera) && (
        <LinearGradient
          colors={['rgba(15,23,42,0.55)', 'rgba(15,23,42,0.12)', 'rgba(15,23,42,0.75)']}
          style={StyleSheet.absoluteFill}
        />
      )}

      <StatusBar barStyle="light-content" />
      <SafeAreaView className="flex-1 justify-between px-6 py-4">
        <Toast toast={toast} onHide={() => setToast(null)} />

        {/* Top Bar (Minimize arrow / X keeps call running!) */}
        <View className="flex-row items-start justify-between">
          <TouchableOpacity
            onPress={() => minimizeCallSession()}
            activeOpacity={0.8}
            className="w-10 h-10 rounded-full bg-black/30 items-center justify-center"
          >
            <Ionicons name="chevron-down" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View className="items-center">
            <View className="flex-row items-center bg-black/35 px-3.5 py-1.5 rounded-full">
              <Ionicons
                name={isVideo ? 'videocam' : 'call'}
                size={14}
                color="#FFFFFF"
              />
              <Text className="text-white text-xs font-bold ml-1.5">
                {isVideo ? 'ChatPie Video' : 'ChatPie Audio'}
              </Text>
              <Text className="text-white/60 text-xs mx-1.5">{'\u00B7'}</Text>
              <Text className="text-white text-xs font-extrabold tracking-wide">
                {getStatusText()}
              </Text>
            </View>

            {status === 'connected' && hasWebRTC && (
              <View className="mt-1.5 flex-row items-center bg-black/30 px-2.5 py-0.5 rounded-full">
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    marginRight: 5,
                    backgroundColor:
                      mediaState === 'live'
                        ? '#4ADE80'
                        : mediaState === 'failed'
                        ? '#F87171'
                        : '#FACC15',
                  }}
                />
                <Text className="text-white/90 text-[10px] font-semibold">
                  {mediaState === 'live'
                    ? isVideo
                      ? 'HD Video & Audio Live'
                      : 'Audio Live'
                    : mediaState === 'reconnecting'
                    ? 'Reconnecting...'
                    : mediaState === 'failed'
                    ? 'Poor connection'
                    : 'Connecting...'}
                </Text>
              </View>
            )}
          </View>

          <View className="flex-row items-center gap-1.5">
            {isVideo && (showRemoteVideo || showLocalWebRTCPip || showFallbackLocalCamera) ? (
              <TouchableOpacity
                onPress={flipCamera}
                className="w-10 h-10 rounded-full bg-black/30 items-center justify-center"
              >
                <Ionicons name="camera-reverse-outline" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => minimizeCallSession()}
              activeOpacity={0.8}
              className="w-10 h-10 rounded-full bg-black/30 items-center justify-center"
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Floating Local PiP preview when remote video is active */}
        {showRemoteVideo && showLocalWebRTCPip && (
          <View
            style={{
              position: 'absolute',
              top: 76,
              right: 18,
              width: 104,
              height: 152,
              borderRadius: 18,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: 'rgba(255,255,255,0.6)',
              backgroundColor: '#0F172A',
              zIndex: 20,
            }}
          >
            {Platform.OS === 'web' ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: frontCamera ? 'scaleX(-1)' : 'none',
                }}
              />
            ) : (
              <RTCView
                streamURL={localStreamURL}
                style={{ width: '100%', height: '100%' }}
                objectFit="cover"
                mirror={frontCamera}
                zOrder={1}
              />
            )}
          </View>
        )}

        {/* Center Caller Stage */}
        <View className="items-center justify-center flex-1">
          {!showRemoteVideo && !showLocalWebRTCPip && !showFallbackLocalCamera && (
            <View className="items-center justify-center w-52 h-52">
              {status !== 'connected' && status !== 'ended' && (
                <>
                  <Animated.View
                    style={{
                      position: 'absolute',
                      width: 132,
                      height: 132,
                      borderRadius: 66,
                      borderWidth: 2,
                      borderColor: 'rgba(255,255,255,0.55)',
                      opacity: pulse1.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.7, 0],
                      }),
                      transform: [
                        {
                          scale: pulse1.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1, 1.85],
                          }),
                        },
                      ],
                    }}
                  />
                  <Animated.View
                    style={{
                      position: 'absolute',
                      width: 132,
                      height: 132,
                      borderRadius: 66,
                      borderWidth: 2,
                      borderColor: 'rgba(255,255,255,0.45)',
                      opacity: pulse2.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.6, 0],
                      }),
                      transform: [
                        {
                          scale: pulse2.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1, 1.85],
                          }),
                        },
                      ],
                    }}
                  />
                </>
              )}

              <View className="p-1.5 rounded-full bg-white/25">
                <Avatar uri={otherAvatar} size={120} />
              </View>
            </View>
          )}

          {!showRemoteVideo && (
            <>
              <Text className="text-white text-2xl font-extrabold mt-4 text-center">
                {otherUser?.name || otherUser?.username || 'ChatPie User'}
              </Text>
              {otherUser?.username ? (
                <Text className="text-white/80 text-sm font-medium mt-0.5">
                  @{otherUser.username}
                </Text>
              ) : null}
            </>
          )}

          {missingPermission && (
            <View className="mt-5 bg-black/55 border border-white/20 rounded-2xl px-4 py-3.5 items-center max-w-[290px]">
              <Ionicons name="shield-checkmark-outline" size={22} color="#93C5FD" />
              <Text className="text-white text-xs font-bold text-center mt-1.5">
                {isVideo
                  ? 'Allow Camera & Microphone access'
                  : 'Allow Microphone access'}
              </Text>
              <Text className="text-white/75 text-[11px] text-center mt-1">
                Required for live {isVideo ? 'video and voice' : 'voice'} calls on ChatPie.
              </Text>
              <TouchableOpacity
                onPress={() =>
                  canAskAgain ? requestCallPermissions() : Linking.openSettings()
                }
                className="mt-3 bg-blue-600 px-4 py-2 rounded-full"
              >
                <Text className="text-white text-xs font-extrabold">
                  {canAskAgain ? 'Allow Access' : 'Open Settings'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {!hasWebRTC && !missingPermission && (
            <View className="mt-4 bg-black/45 border border-white/15 rounded-2xl px-4 py-2.5 max-w-[290px]">
              <Text className="text-white/90 text-[11px] font-semibold text-center">
                Rebuild your Android APK (eas build) to activate live two-way WebRTC voice &amp; video.
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Controls */}
        <View className="pb-4">
          {status === 'incoming' ? (
            <View className="flex-row items-center justify-around px-6">
              <TouchableOpacity
                onPress={handleReject}
                className="items-center"
                activeOpacity={0.85}
              >
                <View className="w-16 h-16 rounded-full bg-red-500 items-center justify-center shadow-lg">
                  <Ionicons
                    name="call"
                    size={28}
                    color="#FFFFFF"
                    style={{ transform: [{ rotate: '135deg' }] }}
                  />
                </View>
                <Text className="text-white/90 text-xs font-bold mt-2">
                  Decline
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleAccept}
                className="items-center"
                activeOpacity={0.85}
              >
                <View className="w-16 h-16 rounded-full bg-emerald-500 items-center justify-center shadow-lg">
                  <Ionicons
                    name={isVideo ? 'videocam' : 'call'}
                    size={28}
                    color="#FFFFFF"
                  />
                </View>
                <Text className="text-white/90 text-xs font-bold mt-2">
                  Accept
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="flex-row items-center justify-around bg-black/35 rounded-[32px] py-4 px-3">
              <TouchableOpacity onPress={toggleMute} className="items-center">
                <View
                  className={`p-3.5 rounded-full items-center justify-center ${
                    muted ? 'bg-white dark:bg-[#111827]' : 'bg-white/20'
                  }`}
                >
                  <Ionicons
                    name={muted ? 'mic-off' : 'mic'}
                    size={22}
                    color={muted ? '#0F172A' : '#FFFFFF'}
                  />
                </View>
                <Text className="text-white/85 text-[11px] font-semibold mt-1.5">
                  {muted ? 'Unmute' : 'Mute'}
                </Text>
              </TouchableOpacity>

              {isVideo && (
                <TouchableOpacity onPress={toggleVideo} className="items-center">
                  <View
                    className={`p-3.5 rounded-full items-center justify-center ${
                      !videoEnabled ? 'bg-white dark:bg-[#111827]' : 'bg-white/20'
                    }`}
                  >
                    <Ionicons
                      name={videoEnabled ? 'videocam' : 'videocam-off'}
                      size={22}
                      color={!videoEnabled ? '#0F172A' : '#FFFFFF'}
                    />
                  </View>
                  <Text className="text-white/85 text-[11px] font-semibold mt-1.5">
                    {videoEnabled ? 'Video' : 'Cam Off'}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={toggleSpeaker}
                className="items-center"
              >
                <View
                  className={`p-3.5 rounded-full items-center justify-center ${
                    speaker ? 'bg-white dark:bg-[#111827]' : 'bg-white/20'
                  }`}
                >
                  <Ionicons
                    name={speaker ? 'volume-high' : 'volume-medium-outline'}
                    size={22}
                    color={speaker ? '#0F172A' : '#FFFFFF'}
                  />
                </View>
                <Text className="text-white/85 text-[11px] font-semibold mt-1.5">
                  Speaker
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleEndCall}
                className="items-center"
                activeOpacity={0.85}
              >
                <View className="p-3.5 rounded-full bg-red-500 items-center justify-center">
                  <Ionicons
                    name="call"
                    size={22}
                    color="#FFFFFF"
                    style={{ transform: [{ rotate: '135deg' }] }}
                  />
                </View>
                <Text className="text-red-200 text-[11px] font-bold mt-1.5">
                  End
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </SafeAreaView>
      </Animated.View>

      {/* Smooth Floating Minimized Ongoing-Call Bar (tap anywhere to restore call UI!) */}
      <Animated.View
        pointerEvents={minimized ? 'auto' : 'none'}
        style={{
          position: 'absolute',
          top: Platform.OS === 'ios' ? 50 : 14,
          left: 14,
          right: 14,
          alignItems: 'center',
          opacity: pillOpacity,
          transform: [{ translateY: pillTranslateY }],
          zIndex: 10000,
        }}
      >
        <TouchableOpacity
          onPress={() => restoreCallSession()}
          activeOpacity={0.92}
          style={{
            width: '100%',
            maxWidth: 460,
            borderRadius: 999,
            overflow: 'hidden',
            shadowColor: '#2563EB',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.35,
            shadowRadius: 16,
            elevation: 10,
          }}
        >
          <LinearGradient
            colors={['#1E3A8A', '#2563EB', '#0EA5E9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 8,
              paddingLeft: 10,
              paddingRight: 10,
            }}
          >
            <Avatar uri={otherAvatar} size={36} online />

            <View className="flex-1 ml-2.5 mr-2">
              <Text numberOfLines={1} className="text-white text-xs font-extrabold">
                {otherUser?.name || otherUser?.username || 'Ongoing Call'}
              </Text>
              <View className="flex-row items-center mt-0.5">
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: '#4ADE80',
                    marginRight: 5,
                  }}
                />
                <Text className="text-blue-100 text-[10px] font-bold">
                  {status === 'connected'
                    ? `${getStatusText()} · Tap to return`
                    : `${getStatusText()} · Ongoing`}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={(e) => {
                e?.stopPropagation?.();
                toggleMute();
              }}
              className={`w-9 h-9 rounded-full items-center justify-center mr-1.5 ${
                muted ? 'bg-white dark:bg-[#111827]' : 'bg-white/20'
              }`}
            >
              <Ionicons
                name={muted ? 'mic-off' : 'mic'}
                size={17}
                color={muted ? '#0F172A' : '#FFFFFF'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={(e) => {
                e?.stopPropagation?.();
                handleEndCall();
              }}
              className="w-9 h-9 rounded-full bg-red-500 items-center justify-center"
            >
              <Ionicons
                name="call"
                size={16}
                color="#FFFFFF"
                style={{ transform: [{ rotate: '135deg' }] }}
              />
            </TouchableOpacity>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}
