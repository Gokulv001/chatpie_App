import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { requireOptionalNativeModule } from 'expo-modules-core';
import Avatar from '../../../../components/Avatar';
import FloatingInput from '../../../../components/FloatingInput';
import KeyboardAwareContainer from '../../../../components/KeyboardAwareContainer';
import Toast from '../../../../components/Toast';
import { createPostApi } from '../api/createPostApi';
import { createStoryApi } from '../../../home/feed/api/feedApi';
import { useAppTheme } from '../../../../utils/theme';

const ASPECT_RATIOS = [
  { key: '1:1', label: 'Square', ratio: 1 },
  { key: '4:5', label: 'Portrait', ratio: 4 / 5 },
  { key: '16:9', label: 'Wide', ratio: 16 / 9 },
];

const FILTERS = [
  { key: 'original', label: 'Original', overlay: 'transparent' },
  { key: 'vibrant', label: 'Vibrant', overlay: 'rgba(37,99,235,0.10)' },
  { key: 'warm', label: 'Warm', overlay: 'rgba(251,146,60,0.14)' },
  { key: 'cool', label: 'Cool', overlay: 'rgba(14,165,233,0.15)' },
  { key: 'sunset', label: 'Sunset', overlay: 'rgba(244,63,94,0.12)' },
  { key: 'fade', label: 'Fade', overlay: 'rgba(255,255,255,0.18)' },
];

const QUICK_EMOJIS = [
  '\uD83D\uDD25',
  '\u2728',
  '\u2764\uFE0F',
  '\uD83D\uDCF8',
  '\uD83C\uDF1F',
  '\uD83D\uDE0D',
];

const QUICK_TAGS = ['#vibes', '#travel', '#mood', '#daily', '#friends', '#weekend'];
const QUICK_LOCATIONS = ['Chennai', 'Erode', 'Coimbatore', 'Bengaluru', 'Home', 'Cafe'];
const MAX_CAPTION = 500;

const TAMIL_TRENDING_AUDIO = [
  { id: 'ta1', title: 'Katchi Sera', artist: 'Sai Abhyankkar', duration: '0:30', tag: 'Trending #1' },
  { id: 'ta2', title: 'Aasa Kooda', artist: 'Sai Abhyankkar', duration: '0:30', tag: 'Trending #2' },
  { id: 'ta3', title: 'Hukum', artist: 'Anirudh Ravichander', duration: '0:30', tag: 'Viral' },
  { id: 'ta4', title: 'Naa Ready', artist: 'Anirudh, Thalapathy Vijay', duration: '0:30', tag: 'Hot' },
  { id: 'ta5', title: 'Arabic Kuthu', artist: 'Anirudh, Jonita Gandhi', duration: '0:30', tag: 'Trending' },
  { id: 'ta6', title: 'Kaavaalaa', artist: 'Anirudh, Shilpa Rao', duration: '0:30', tag: 'Popular' },
  { id: 'ta7', title: 'Vaa Vaathi', artist: 'G.V. Prakash, Shweta Mohan', duration: '0:30', tag: 'Melody' },
  { id: 'ta8', title: 'Rowdy Baby', artist: 'Dhanush, Yuvan Shankar Raja', duration: '0:30', tag: 'Classic Hit' },
  { id: 'ta9', title: 'Aalaporan Thamizhan', artist: 'A.R. Rahman', duration: '0:30', tag: 'Anthem' },
  { id: 'ta10', title: 'Chikitu Vibe', artist: 'Anirudh Ravichander', duration: '0:30', tag: 'New' },
];

// Safe lazy loader for expo-audio on Android/iOS (zero crash on older APKs)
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

const fetchItunesPreview = async (term) => {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(
        term
      )}&media=music&entity=song&country=IN&limit=1`
    );
    const json = await res.json();
    const hit = json?.results?.[0];
    if (!hit?.previewUrl) return null;
    return {
      previewUrl: hit.previewUrl,
      artwork: hit.artworkUrl100 || hit.artworkUrl60 || '',
    };
  } catch {
    return null;
  }
};

export default function CreatePostScreen({ navigation, user }) {
  const { colors } = useAppTheme();
  const [selectedImage, setSelectedImage] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [aspectKey, setAspectKey] = useState('1:1');
  const [filterKey, setFilterKey] = useState('original');
  const [allowComments, setAllowComments] = useState(true);
  const [hideLikes, setHideLikes] = useState(false);
  const [hideShares, setHideShares] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState(null);
  const [draftAudio, setDraftAudio] = useState(null);
  const [playingId, setPlayingId] = useState('');
  const [loadingAudioId, setLoadingAudioId] = useState('');
  const [liveTracks, setLiveTracks] = useState([]);
  const [searchingAudio, setSearchingAudio] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [audioQuery, setAudioQuery] = useState('');
  const [shareAsStory, setShareAsStory] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [picking, setPicking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const webAudioRef = useRef(null);
  const nativePlayerRef = useRef(null);
  const previewCacheRef = useRef({});

  const stopAudioPreview = useCallback(() => {
    if (webAudioRef.current) {
      try {
        webAudioRef.current.pause?.();
        webAudioRef.current.src = '';
      } catch {}
      webAudioRef.current = null;
    }
    if (nativePlayerRef.current) {
      try {
        nativePlayerRef.current.pause?.();
        nativePlayerRef.current.remove?.();
      } catch {}
      nativePlayerRef.current = null;
    }
    setPlayingId('');
  }, []);

  useEffect(() => {
    return () => {
      stopAudioPreview();
    };
  }, [stopAudioPreview]);

  // Live search real songs via iTunes Search API (India catalog)
  useEffect(() => {
    if (!audioModalOpen) return undefined;
    const q = audioQuery.trim();
    if (q.length < 2) {
      setLiveTracks([]);
      setSearchingAudio(false);
      return undefined;
    }

    let cancelled = false;
    setSearchingAudio(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(
            q
          )}&media=music&entity=song&country=IN&limit=12`
        );
        const json = await res.json();
        if (cancelled) return;
        const mapped = (json?.results || [])
          .filter((r) => r.previewUrl)
          .map((r) => ({
            id: `itunes_${r.trackId}`,
            title: r.trackName,
            artist: r.artistName,
            duration: '0:30',
            tag: r.primaryGenreName || 'Audio',
            previewUrl: r.previewUrl,
            artwork: r.artworkUrl100 || r.artworkUrl60 || '',
          }));
        setLiveTracks(mapped);
      } catch {
        if (!cancelled) setLiveTracks([]);
      } finally {
        if (!cancelled) setSearchingAudio(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [audioModalOpen, audioQuery]);

  const openAudioModal = () => {
    setDraftAudio(selectedAudio);
    setAudioQuery('');
    setLiveTracks([]);
    setAudioModalOpen(true);
  };

  const closeAudioModal = () => {
    stopAudioPreview();
    setAudioModalOpen(false);
    setDraftAudio(null);
  };

  const handleConfirmAudio = () => {
    if (!draftAudio) return;
    stopAudioPreview();
    setSelectedAudio(draftAudio);
    setAudioModalOpen(false);
    showToast(`Added "${draftAudio.title}"`, 'success');
  };

  const handleSelectAndPlayAudio = async (track) => {
    // Tapping the currently playing track toggles pause/play
    if (playingId === track.id) {
      stopAudioPreview();
      return;
    }

    stopAudioPreview();
    setDraftAudio(track);
    setLoadingAudioId(track.id);

    try {
      let resolved = track.previewUrl
        ? { previewUrl: track.previewUrl, artwork: track.artwork || '' }
        : previewCacheRef.current[track.id];

      if (!resolved) {
        resolved = await fetchItunesPreview(`${track.title} ${track.artist}`);
        if (resolved) previewCacheRef.current[track.id] = resolved;
      }

      if (!resolved?.previewUrl) {
        showToast('Preview unavailable for this track.', 'info');
        return;
      }

      const enriched = {
        ...track,
        previewUrl: resolved.previewUrl,
        artwork: resolved.artwork || track.artwork || '',
      };
      setDraftAudio(enriched);

      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
        const audioEl = new window.Audio(resolved.previewUrl);
        audioEl.loop = true;
        audioEl.volume = 0.9;
        webAudioRef.current = audioEl;
        await audioEl.play();
        setPlayingId(track.id);
      } else {
        const expoAudio = getExpoAudio();
        if (expoAudio?.createAudioPlayer) {
          const player = expoAudio.createAudioPlayer({ uri: resolved.previewUrl });
          player.loop = true;
          nativePlayerRef.current = player;
          player.play?.();
          setPlayingId(track.id);
        } else {
          showToast('Rebuild Android APK to hear audio previews on mobile.', 'info');
        }
      }
    } catch {
      showToast('Could not play song preview.', 'error');
    } finally {
      setLoadingAudioId('');
    }
  };

  const activeAspect =
    ASPECT_RATIOS.find((a) => a.key === aspectKey) || ASPECT_RATIOS[0];
  const activeFilter = FILTERS.find((f) => f.key === filterKey) || FILTERS[0];

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const applyAsset = (result) => {
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    if (asset.base64) {
      const mime = asset.mimeType || 'image/jpeg';
      const dataUri = asset.base64.startsWith('data:')
        ? asset.base64
        : `data:${mime};base64,${asset.base64}`;
      setSelectedImage(dataUri);
      setPreviewMode(false);
    } else if (asset.uri?.startsWith('data:image/')) {
      setSelectedImage(asset.uri);
      setPreviewMode(false);
    } else {
      showToast('Could not read selected image.', 'error');
    }
  };

  const handlePickGallery = async () => {
    setPicking(true);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showToast('Permission to access photos is required.', 'error');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.65,
        base64: true,
      });
      applyAsset(result);
    } catch (err) {
      showToast(err.message || 'Unable to pick image.', 'error');
    } finally {
      setPicking(false);
    }
  };

  const handleOpenCamera = async () => {
    setPicking(true);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          showToast('Camera permission is required.', 'error');
          return;
        }
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.65,
        base64: true,
      });
      applyAsset(result);
    } catch (err) {
      showToast(err.message || 'Camera is not available on this device.', 'error');
    } finally {
      setPicking(false);
    }
  };

  const handleCaptionChange = (val) => {
    setCaption(val.slice(0, MAX_CAPTION));
  };

  const appendToCaption = (snippet) => {
    setCaption((prev) => {
      const next = prev ? `${prev} ${snippet}` : snippet;
      return next.slice(0, MAX_CAPTION);
    });
  };

  const handlePublish = async () => {
    if (!selectedImage) {
      showToast('Please choose or snap a photo first.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await createPostApi({
        image: selectedImage,
        caption,
        location,
        allowComments,
        hideLikes,
        hideShares,
        audio: selectedAudio
          ? {
              title: selectedAudio.title,
              artist: selectedAudio.artist,
              duration: selectedAudio.duration,
              previewUrl: selectedAudio.previewUrl || '',
              artwork: selectedAudio.artwork || '',
            }
          : null,
      });

      if (shareAsStory) {
        await createStoryApi({ image: selectedImage, caption }).catch(() => {});
      }

      if (res?.success) {
        showToast(
          shareAsStory
            ? 'Post & 24h Story shared!'
            : res.message || 'Post shared!',
          'success'
        );
        setSelectedImage('');
        setCaption('');
        setLocation('');
        setFilterKey('original');
        setAspectKey('1:1');
        setSelectedAudio(null);
        setHideLikes(false);
        setHideShares(false);
        setAllowComments(true);
        setShareAsStory(false);
        setPreviewMode(false);
        setTimeout(() => navigation.navigate('HomeTab'), 650);
      }
    } catch (err) {
      showToast(err.message || 'Could not share post.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const avatarUri =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.fullName || user?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
              Create Post
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted }}>
              Share a moment with your circle
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            {selectedImage ? (
              <TouchableOpacity
                onPress={() => setPreviewMode((p) => !p)}
                activeOpacity={0.8}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: previewMode ? colors.soft : colors.cardAlt,
                  borderColor: previewMode ? colors.primary + '55' : colors.border,
                }}
              >
                <Ionicons
                  name={previewMode ? 'create-outline' : 'eye-outline'}
                  size={14}
                  color={previewMode ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    marginLeft: 4,
                    color: previewMode ? colors.primary : colors.textSecondary,
                  }}
                >
                  {previewMode ? 'Edit' : 'Preview'}
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={handlePublish}
              disabled={loading || picking}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#2563EB', '#0EA5E9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  paddingHorizontal: 18,
                  paddingVertical: 9,
                  borderRadius: 99,
                  opacity: loading || !selectedImage ? 0.55 : 1,
                }}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-white text-xs font-extrabold">
                    Share
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <KeyboardAwareContainer
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: 38,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: 520, gap: 14 }}>
          {/* LIVE FEED CARD PREVIEW MODE */}
          {previewMode && selectedImage ? (
            <View className="bg-white dark:bg-[#111827] rounded-[28px] p-3.5 border border-gray-100 dark:border-slate-800">
              <View className="flex-row items-center mb-3">
                <Avatar uri={avatarUri} size={38} />
                <View className="ml-2.5 flex-1">
                  <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                    {user?.fullName || user?.username || 'You'}
                  </Text>
                  <Text className="text-[11px] text-slate-400">
                    @{user?.username || 'user'} {'\u00B7'} Just now
                  </Text>
                </View>
                <Ionicons name="ellipsis-horizontal" size={18} color="#94A3B8" />
              </View>

              {caption ? (
                <Text className="text-sm text-slate-800 dark:text-slate-100 leading-5 mb-2.5">
                  {caption}
                </Text>
              ) : null}

              <View
                style={{ aspectRatio: activeAspect.ratio }}
                className="w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#1E293B] relative"
              >
                <Image
                  source={{ uri: selectedImage }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: activeFilter.overlay },
                  ]}
                />
                {location ? (
                  <View className="absolute top-3 left-3 bg-black/55 rounded-full px-2.5 py-1 flex-row items-center">
                    <Ionicons name="location" size={11} color="#FFFFFF" />
                    <Text className="text-[11px] font-bold text-white ml-1">
                      {location}
                    </Text>
                  </View>
                ) : null}

                {selectedAudio ? (
                  <View className="absolute bottom-3 left-3 max-w-[82%] bg-black/60 rounded-full px-3 py-1.5 flex-row items-center">
                    <Ionicons name="musical-notes" size={12} color="#38BDF8" />
                    <Text
                      numberOfLines={1}
                      className="text-[11px] font-bold text-white ml-1.5"
                    >
                      {selectedAudio.title} {'\u00B7'} {selectedAudio.artist}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View className="flex-row items-center justify-between pt-3 px-1">
                <View className="flex-row items-center gap-4">
                  <View className="flex-row items-center gap-1">
                    <Ionicons name="heart-outline" size={21} color="#334155" />
                    {!hideLikes ? (
                      <Text className="text-xs font-bold text-slate-500 dark:text-slate-400">0</Text>
                    ) : null}
                  </View>
                  <Ionicons name="chatbubble-outline" size={19} color={allowComments ? '#334155' : '#CBD5E1'} />
                  {!hideShares ? (
                    <Ionicons name="eye-outline" size={19} color="#334155" />
                  ) : null}
                  <Ionicons name="paper-plane-outline" size={19} color="#334155" />
                </View>
                <Ionicons name="bookmark-outline" size={20} color="#334155" />
              </View>
            </View>
          ) : (
            <>
              {/* PHOTO STUDIO CARD */}
              <View className="bg-white dark:bg-[#111827] rounded-[28px] overflow-hidden border border-gray-100 dark:border-slate-800">
                {selectedImage ? (
                  <View>
                    <View
                      style={{ width: '100%', aspectRatio: activeAspect.ratio }}
                      className="bg-slate-100 dark:bg-[#1E293B] relative"
                    >
                      <Image
                        source={{ uri: selectedImage }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                      <View
                        pointerEvents="none"
                        style={[
                          StyleSheet.absoluteFill,
                          { backgroundColor: activeFilter.overlay },
                        ]}
                      />

                      {location ? (
                        <View className="absolute top-3 left-3 bg-black/55 rounded-full px-2.5 py-1 flex-row items-center">
                          <Ionicons name="location" size={11} color="#FFFFFF" />
                          <Text className="text-[11px] font-bold text-white ml-1">
                            {location}
                          </Text>
                        </View>
                      ) : null}

                      {/* Top-right remove button */}
                      <TouchableOpacity
                        onPress={() => setSelectedImage('')}
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 items-center justify-center"
                      >
                        <Ionicons name="close" size={17} color="#FFFFFF" />
                      </TouchableOpacity>

                      {/* Bottom-right Change / Camera buttons */}
                      <View className="absolute bottom-3 right-3 flex-row gap-2">
                        <TouchableOpacity
                          onPress={handleOpenCamera}
                          className="bg-black/60 px-3 py-1.5 rounded-full flex-row items-center"
                        >
                          <Ionicons name="camera-outline" size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={handlePickGallery}
                          className="bg-black/60 px-3.5 py-1.5 rounded-full flex-row items-center"
                        >
                          <Ionicons name="image-outline" size={14} color="#FFFFFF" />
                          <Text className="text-white text-[11px] font-bold ml-1">
                            Change
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Aspect Ratio Switcher */}
                    <View className="flex-row items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-slate-800">
                      <Text className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Frame
                      </Text>
                      <View className="flex-row gap-1.5">
                        {ASPECT_RATIOS.map((a) => {
                          const active = aspectKey === a.key;
                          return (
                            <TouchableOpacity
                              key={a.key}
                              onPress={() => setAspectKey(a.key)}
                              className={`px-3 py-1 rounded-full ${
                                active ? 'bg-chatpie-primary' : 'bg-slate-100 dark:bg-[#1E293B]'
                              }`}
                            >
                              <Text
                                className={`text-[11px] font-bold ${
                                  active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {a.key}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    {/* Photo Mood / Filter Strip */}
                    <View className="py-3">
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 14, gap: 10 }}
                      >
                        {FILTERS.map((f) => {
                          const active = filterKey === f.key;
                          return (
                            <TouchableOpacity
                              key={f.key}
                              onPress={() => setFilterKey(f.key)}
                              className="items-center"
                            >
                              <View
                                style={{
                                  width: 54,
                                  height: 54,
                                  borderRadius: 14,
                                  overflow: 'hidden',
                                  borderWidth: active ? 2.5 : 1,
                                  borderColor: active ? '#2563EB' : '#E2E8F0',
                                }}
                              >
                                <Image
                                  source={{ uri: selectedImage }}
                                  style={{ width: '100%', height: '100%' }}
                                  resizeMode="cover"
                                />
                                <View
                                  style={[
                                    StyleSheet.absoluteFill,
                                    { backgroundColor: f.overlay },
                                  ]}
                                />
                              </View>
                              <Text
                                className={`text-[10px] mt-1 font-bold ${
                                  active ? 'text-chatpie-primary' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {f.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                ) : (
                  /* Instagram-style New Post Viewfinder & Recents Toolbar */
                  <View>
                    <TouchableOpacity
                      onPress={handlePickGallery}
                      disabled={picking}
                      activeOpacity={0.92}
                      style={{
                        width: '100%',
                        aspectRatio: activeAspect.ratio,
                        maxHeight: 330,
                        backgroundColor: '#0F172A',
                        position: 'relative',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {/* Subtle 3x3 Instagram rule-of-thirds grid */}
                      <View
                        pointerEvents="none"
                        style={[
                          StyleSheet.absoluteFill,
                          { flexDirection: 'row' },
                        ]}
                      >
                        <View
                          style={{
                            flex: 1,
                            borderRightWidth: 0.6,
                            borderColor: 'rgba(255,255,255,0.10)',
                          }}
                        />
                        <View
                          style={{
                            flex: 1,
                            borderRightWidth: 0.6,
                            borderColor: 'rgba(255,255,255,0.10)',
                          }}
                        />
                        <View style={{ flex: 1 }} />
                      </View>
                      <View
                        pointerEvents="none"
                        style={[StyleSheet.absoluteFill]}
                      >
                        <View
                          style={{
                            flex: 1,
                            borderBottomWidth: 0.6,
                            borderColor: 'rgba(255,255,255,0.10)',
                          }}
                        />
                        <View
                          style={{
                            flex: 1,
                            borderBottomWidth: 0.6,
                            borderColor: 'rgba(255,255,255,0.10)',
                          }}
                        />
                        <View style={{ flex: 1 }} />
                      </View>

                      <View className="items-center px-6">
                        <View
                          style={{
                            width: 66,
                            height: 66,
                            borderRadius: 33,
                            backgroundColor: 'rgba(37,99,235,0.22)',
                            borderWidth: 1.5,
                            borderColor: 'rgba(96,165,250,0.55)',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: 12,
                          }}
                        >
                          {picking ? (
                            <ActivityIndicator color="#FFFFFF" size="small" />
                          ) : (
                            <Ionicons name="add" size={32} color="#FFFFFF" />
                          )}
                        </View>
                        <Text className="text-white text-sm font-extrabold">
                          Tap to select a photo
                        </Text>
                        <Text className="text-slate-400 text-[11px] font-medium mt-1">
                          Choose from Recents or open Camera
                        </Text>
                      </View>

                      {/* Bottom-left aspect ratio quick pill */}
                      <View className="absolute bottom-3 left-3 bg-black/55 border border-white/15 px-2.5 py-1 rounded-full flex-row items-center">
                        <Ionicons name="scan-outline" size={12} color="#FFFFFF" />
                        <Text className="text-white text-[10px] font-bold ml-1">
                          {aspectKey}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* Instagram-style Recents Toolbar */}
                    <View className="flex-row items-center justify-between px-4 py-3 bg-white dark:bg-[#111827] border-t border-gray-100 dark:border-slate-800">
                      <TouchableOpacity
                        onPress={handlePickGallery}
                        disabled={picking}
                        activeOpacity={0.8}
                        className="flex-row items-center"
                      >
                        <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                          Recents
                        </Text>
                        <Ionicons
                          name="chevron-down"
                          size={16}
                          color="#0F172A"
                          style={{ marginLeft: 4 }}
                        />
                      </TouchableOpacity>

                      <View className="flex-row items-center gap-2">
                        <TouchableOpacity
                          onPress={handlePickGallery}
                          disabled={picking}
                          activeOpacity={0.82}
                          className="h-9 px-3.5 rounded-full bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 flex-row items-center justify-center"
                        >
                          <Ionicons name="copy-outline" size={15} color="#0F172A" />
                          <Text className="text-[11px] font-bold text-slate-800 dark:text-slate-100 ml-1.5">
                            Gallery
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={handleOpenCamera}
                          disabled={picking}
                          activeOpacity={0.82}
                          className="w-9 h-9 rounded-full bg-chatpie-primary items-center justify-center"
                        >
                          <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                )}
              </View>

              {/* CAPTION STUDIO CARD */}
              <View className="bg-white dark:bg-[#111827] rounded-[28px] p-4 border border-gray-100 dark:border-slate-800">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50">
                    Caption
                  </Text>
                  <Text className="text-[11px] font-semibold text-slate-400">
                    {caption.length}/{MAX_CAPTION}
                  </Text>
                </View>

                <FloatingInput
                  label="Write something memorable..."
                  value={caption}
                  onChangeText={handleCaptionChange}
                  multiline
                  numberOfLines={3}
                />

                {/* Quick Emojis */}
                <View className="flex-row items-center gap-2 mt-3">
                  {QUICK_EMOJIS.map((em) => (
                    <TouchableOpacity
                      key={em}
                      onPress={() => appendToCaption(em)}
                      className="w-9 h-9 rounded-full bg-slate-50 dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 items-center justify-center"
                    >
                      <Text className="text-base">{em}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Quick Hashtag Pills */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, marginTop: 10 }}
                >
                  {QUICK_TAGS.map((tag) => (
                    <TouchableOpacity
                      key={tag}
                      onPress={() => appendToCaption(tag)}
                      className="bg-blue-50 dark:bg-[#1E293B] border border-blue-100 dark:border-slate-700 px-3 py-1 rounded-full"
                    >
                      <Text className="text-[11px] font-bold text-chatpie-primary">
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* LOCATION CARD */}
              <View className="bg-white dark:bg-[#111827] rounded-[28px] p-4 border border-gray-100 dark:border-slate-800">
                <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50 mb-2">
                  Add Location
                </Text>
                <FloatingInput
                  label="Where was this taken?"
                  value={location}
                  onChangeText={setLocation}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, marginTop: 10 }}
                >
                  {QUICK_LOCATIONS.map((loc) => {
                    const active = location === loc;
                    return (
                      <TouchableOpacity
                        key={loc}
                        onPress={() => setLocation(active ? '' : loc)}
                        className={`px-3 py-1.5 rounded-full flex-row items-center border ${
                          active
                            ? 'bg-chatpie-primary border-chatpie-primary'
                            : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Ionicons
                          name="location-outline"
                          size={12}
                          color={active ? '#FFFFFF' : '#64748B'}
                        />
                        <Text
                          className={`text-[11px] font-bold ml-1 ${
                            active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {loc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* TAMIL TRENDING AUDIO CARD */}
              <View className="bg-white dark:bg-[#111827] rounded-[28px] p-4 border border-gray-100 dark:border-slate-800">
                <TouchableOpacity
                  onPress={openAudioModal}
                  activeOpacity={0.85}
                  className="flex-row items-center justify-between"
                >
                  <View className="flex-row items-center flex-1 mr-3">
                    <LinearGradient
                      colors={['#2563EB', '#0EA5E9']}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 14,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12,
                      }}
                    >
                      <Ionicons name="musical-notes" size={19} color="#FFFFFF" />
                    </LinearGradient>
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-extrabold text-slate-900 dark:text-slate-50"
                      >
                        {selectedAudio ? selectedAudio.title : 'Add Audio'}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-[11px] font-medium text-slate-400"
                      >
                        {selectedAudio
                          ? `${selectedAudio.artist} · ${selectedAudio.duration}`
                          : 'Tamil Trending songs & viral beats'}
                      </Text>
                    </View>
                  </View>

                  {selectedAudio ? (
                    <TouchableOpacity
                      onPress={() => setSelectedAudio(null)}
                      className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1E293B] items-center justify-center"
                    >
                      <Ionicons name="close" size={16} color="#475569" />
                    </TouchableOpacity>
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  )}
                </TouchableOpacity>
              </View>

              {/* OPTIONS CARD */}
              <View className="bg-white dark:bg-[#111827] rounded-[28px] p-4 border border-gray-100 dark:border-slate-800 gap-3">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-3">
                    <View className="w-9 h-9 rounded-xl bg-rose-50 items-center justify-center mr-3">
                      <Ionicons name="heart-dislike-outline" size={18} color="#E11D48" />
                    </View>
                    <View>
                      <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        Hide like count
                      </Text>
                      <Text className="text-[11px] text-slate-400">
                        Others won&apos;t see total likes on this post
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={hideLikes}
                    onValueChange={setHideLikes}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                </View>

                <View className="h-px bg-gray-100 dark:bg-[#1E293B]" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-3">
                    <View className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-[#1E293B] items-center justify-center mr-3">
                      <Ionicons name="chatbubble-outline" size={18} color="#2563EB" />
                    </View>
                    <View>
                      <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        Turn off commenting
                      </Text>
                      <Text className="text-[11px] text-slate-400">
                        Prevent people from commenting on this post
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={!allowComments}
                    onValueChange={(off) => setAllowComments(!off)}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                </View>

                <View className="h-px bg-gray-100 dark:bg-[#1E293B]" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-3">
                    <View className="w-9 h-9 rounded-xl bg-indigo-50 items-center justify-center mr-3">
                      <Ionicons name="eye-off-outline" size={18} color="#4F46E5" />
                    </View>
                    <View>
                      <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        Hide share &amp; view count
                      </Text>
                      <Text className="text-[11px] text-slate-400">
                        Hide view/share numbers from this post
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={hideShares}
                    onValueChange={setHideShares}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                </View>

                <View className="h-px bg-gray-100 dark:bg-[#1E293B]" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-3">
                    <View className="w-9 h-9 rounded-xl bg-sky-50 items-center justify-center mr-3">
                      <Ionicons name="sparkles-outline" size={18} color="#0EA5E9" />
                    </View>
                    <View>
                      <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        Also share to Moments
                      </Text>
                      <Text className="text-[11px] text-slate-400">
                        Post to your 24h story at the same time
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={shareAsStory}
                    onValueChange={setShareAsStory}
                    trackColor={{ false: '#E5E7EB', true: '#0EA5E9' }}
                  />
                </View>
              </View>
            </>
          )}
        </View>
      </KeyboardAwareContainer>

      {/* Tamil Trending Audio Picker Modal (Auto-play preview + Done to add) */}
      <Modal
        visible={audioModalOpen}
        transparent
        animationType="slide"
        onRequestClose={closeAudioModal}
      >
        <TouchableOpacity
          className="flex-1 bg-black/45"
          activeOpacity={1}
          onPress={closeAudioModal}
        />
        <View className="bg-white dark:bg-[#111827] rounded-t-3xl max-h-[80%] min-h-[55%] px-4 pt-3 pb-5">
          <View className="items-center mb-3">
            <View className="w-10 h-1 rounded-full bg-gray-300" />
          </View>

          <View className="flex-row items-center justify-between mb-3">
            <TouchableOpacity onPress={closeAudioModal} className="px-2 py-1">
              <Text className="text-xs font-bold text-slate-500 dark:text-slate-400">Cancel</Text>
            </TouchableOpacity>

            <View className="flex-row items-center">
              <Ionicons name="trending-up" size={17} color="#2563EB" />
              <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50 ml-1.5">
                Tamil Trending Audio
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleConfirmAudio}
              disabled={!draftAudio}
              className={`px-3.5 py-1.5 rounded-full ${
                draftAudio ? 'bg-chatpie-primary' : 'bg-slate-200 dark:bg-[#334155]'
              }`}
            >
              <Text
                className={`text-xs font-extrabold ${
                  draftAudio ? 'text-white' : 'text-slate-400'
                }`}
              >
                Done
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center bg-slate-100 dark:bg-[#1E293B] rounded-full px-3.5 h-10 mb-3">
            <Ionicons name="search" size={16} color="#64748B" />
            <TextInput
              className="flex-1 ml-2 text-sm text-slate-900 dark:text-slate-50"
              placeholder="Search any Tamil or trending song..."
              placeholderTextColor="#94A3B8"
              value={audioQuery}
              onChangeText={setAudioQuery}
              style={{ outlineStyle: 'none' }}
            />
            {searchingAudio ? (
              <ActivityIndicator size="small" color="#2563EB" />
            ) : audioQuery ? (
              <TouchableOpacity onPress={() => setAudioQuery('')}>
                <Ionicons name="close-circle" size={17} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </View>

          <FlatList
            data={
              audioQuery.trim().length >= 2
                ? liveTracks
                : TAMIL_TRENDING_AUDIO
            }
            keyExtractor={(item) => item.id}
            ListEmptyComponent={
              <Text className="text-center text-xs text-slate-400 py-8">
                {searchingAudio
                  ? 'Searching songs...'
                  : 'No matching songs found.'}
              </Text>
            }
            renderItem={({ item }) => {
              const isSelected = draftAudio?.id === item.id;
              const isPlaying = playingId === item.id;
              const isLoading = loadingAudioId === item.id;
              const artUri = item.artwork || previewCacheRef.current[item.id]?.artwork || '';

              return (
                <TouchableOpacity
                  onPress={() => handleSelectAndPlayAudio(item)}
                  activeOpacity={0.82}
                  className={`flex-row items-center py-3 px-2.5 rounded-2xl mb-1 ${
                    isSelected ? 'bg-blue-50 dark:bg-[#1E293B] border border-blue-200 dark:border-blue-900' : ''
                  }`}
                >
                  {artUri ? (
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        overflow: 'hidden',
                        position: 'relative',
                      }}
                    >
                      <Image
                        source={{ uri: artUri }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                      {isPlaying ? (
                        <View className="absolute inset-0 bg-black/45 items-center justify-center">
                          <Ionicons name="pause" size={18} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </View>
                  ) : (
                    <LinearGradient
                      colors={
                        isSelected ? ['#2563EB', '#0EA5E9'] : ['#EFF6FF', '#DBEAFE']
                      }
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name={isPlaying ? 'pause' : 'musical-note'}
                        size={20}
                        color={isSelected ? '#FFFFFF' : '#2563EB'}
                      />
                    </LinearGradient>
                  )}

                  <View className="ml-3 flex-1">
                    <View className="flex-row items-center">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-extrabold text-slate-900 dark:text-slate-50 shrink"
                      >
                        {item.title}
                      </Text>
                      {item.tag ? (
                        <View className="ml-2 bg-blue-50 dark:bg-[#1E293B] px-2 py-0.5 rounded-full">
                          <Text className="text-[9px] font-extrabold text-chatpie-primary">
                            {item.tag}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      className="text-xs text-slate-500 dark:text-slate-400 mt-0.5"
                    >
                      {item.artist} {'\u00B7'} {item.duration}
                    </Text>
                  </View>

                  {isLoading ? (
                    <ActivityIndicator size="small" color="#2563EB" />
                  ) : isPlaying ? (
                    <View className="flex-row items-center bg-chatpie-primary px-2.5 py-1 rounded-full">
                      <Ionicons name="pause" size={13} color="#FFFFFF" />
                      <Text className="text-[10px] font-bold text-white ml-1">
                        Playing
                      </Text>
                    </View>
                  ) : (
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'play-circle-outline'}
                      size={24}
                      color={isSelected ? '#2563EB' : '#64748B'}
                    />
                  )}
                </TouchableOpacity>
              );
            }}
          />

          {/* Bottom Mini Selected Song Preview Bar */}
          {draftAudio ? (
            <View className="mt-2 pt-3 border-t border-gray-100 dark:border-slate-800 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-3">
                <Ionicons
                  name={playingId === draftAudio.id ? 'volume-high' : 'musical-notes'}
                  size={18}
                  color="#2563EB"
                />
                <View className="ml-2 flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-xs font-extrabold text-slate-900 dark:text-slate-50"
                  >
                    {draftAudio.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-[10px] text-slate-500 dark:text-slate-400"
                  >
                    {playingId === draftAudio.id
                      ? 'Preview playing · Tap Done to add'
                      : 'Tap song to replay · Tap Done to add'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={handleConfirmAudio}
                className="bg-chatpie-primary px-4 py-2 rounded-full"
              >
                <Text className="text-white text-xs font-extrabold">Done</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
