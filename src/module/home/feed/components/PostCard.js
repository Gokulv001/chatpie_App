import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Platform,
  AppState,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo-modules-core';
import Avatar from '../../../../components/Avatar';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import { FadeInView } from '../../../../components/Motion';
import { downloadPostImage } from '../utils/downloadPost';
import {
  recordDownloadPostApi,
  recordSharePostApi,
} from '../api/feedApi';

// Module-level active post audio controller so only one post plays at a time
let activeStopCallback = null;
const audioPreviewCache = {};

export const stopActivePostAudio = () => {
  if (activeStopCallback) {
    try {
      activeStopCallback();
    } catch {}
    activeStopCallback = null;
  }
};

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

const resolvePostPreviewUrl = async (audio) => {
  if (audio?.previewUrl) return audio.previewUrl;
  const key = `${audio?.title || ''}|${audio?.artist || ''}`;
  if (audioPreviewCache[key]) return audioPreviewCache[key];
  try {
    const term = `${audio?.title || ''} ${audio?.artist || ''}`.trim();
    if (!term) return '';
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(
        term
      )}&media=music&entity=song&country=IN&limit=1`
    );
    const json = await res.json();
    const url = json?.results?.[0]?.previewUrl || '';
    if (url) audioPreviewCache[key] = url;
    return url;
  } catch {
    return '';
  }
};

const REPORT_REASONS = [
  'Spam or misleading',
  'Inappropriate content',
  'Harassment or bullying',
  'Violence or harmful content',
  'Other',
];

export default function PostCard({
  post,
  onLike,
  onSave,
  onComment,
  onNotInterested,
  onReport,
  onToast,
  onPressUser,
}) {
  const lastTapRef = useRef(0);
  const [showBigHeart, setShowBigHeart] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [reportMode, setReportMode] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);

  const webAudioRef = useRef(null);
  const nativePlayerRef = useRef(null);
  const isFocused = useIsFocused();
  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const stopAudio = () => {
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
    setIsPlayingAudio(false);
  };

  // Stop playing automatically when navigating to another tab or screen
  useEffect(() => {
    if (!isFocused) {
      stopAudio();
      if (activeStopCallback === stopAudio) {
        activeStopCallback = null;
      }
    }
  }, [isFocused]);

  // Stop playing when app goes to background or screen locks
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        stopAudio();
        if (activeStopCallback === stopAudio) {
          activeStopCallback = null;
        }
      }
    });
    return () => {
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (activeStopCallback === stopAudio) {
        activeStopCallback = null;
      }
      stopAudio();
    };
  }, []);

  const handleToggleAudio = async () => {
    if (!post?.audio?.title || loadingAudio) return;

    // If currently playing -> Mute / Stop
    if (isPlayingAudio) {
      stopAudio();
      if (activeStopCallback === stopAudio) activeStopCallback = null;
      return;
    }

    // Stop any other post's audio first
    if (activeStopCallback && activeStopCallback !== stopAudio) {
      try {
        activeStopCallback();
      } catch {}
    }

    setLoadingAudio(true);
    try {
      const previewUrl = await resolvePostPreviewUrl(post.audio);
      if (!previewUrl) {
        onToast?.('Audio preview unavailable.', 'info');
        return;
      }

      // If user switched tab/page while loading preview, don't start playing
      if (!isFocusedRef.current) {
        return;
      }

      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
        const audioEl = new window.Audio(previewUrl);
        audioEl.loop = true;
        audioEl.volume = 0.85;
        webAudioRef.current = audioEl;
        await audioEl.play();
        activeStopCallback = stopAudio;
        setIsPlayingAudio(true);
      } else {
        const expoAudio = getExpoAudio();
        if (expoAudio?.createAudioPlayer) {
          const player = expoAudio.createAudioPlayer({ uri: previewUrl });
          player.loop = true;
          nativePlayerRef.current = player;
          player.play?.();
          activeStopCallback = stopAudio;
          setIsPlayingAudio(true);
        } else {
          onToast?.('Rebuild Android APK to play post audio on mobile.', 'info');
        }
      }
    } catch {
      onToast?.('Could not play audio.', 'error');
    } finally {
      setLoadingAudio(false);
    }
  };

  const handleImagePress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (!post.isLiked) onLike(post.id);
      setShowBigHeart(true);
      setTimeout(() => setShowBigHeart(false), 650);
    }
    lastTapRef.current = now;
  };

  const handleShare = () => {
    const shareText = `${post.user.username} on ChatPie: ${post.caption || ''}`;
    if (Platform.OS === 'web' && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    recordSharePostApi(post.id).catch(() => {});
    onToast?.('Post link copied to share!', 'info');
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const result = await downloadPostImage(post);
      recordDownloadPostApi(post.id).catch(() => {});
      onToast?.(`Saved to ${result.path}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not download post.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const closeMenu = () => {
    setMenuVisible(false);
    setReportMode(false);
  };

  const handleSelectNotInterested = () => {
    closeMenu();
    onNotInterested?.(post.id);
  };

  const handleSelectReportReason = (reason) => {
    closeMenu();
    onReport?.(post.id, reason);
  };

  const authorAvatar =
    post.user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      post.user?.name || post.user?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <FadeInView duration={360} distance={18}>
      <View
        className="mx-4 mb-4 bg-white rounded-[28px] p-3.5 border border-gray-100"
      style={{
        shadowColor: '#111827',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 16,
        elevation: 3,
      }}
    >
      {/* Author Header (clickable -> opens user profile like Instagram) */}
      <View className="flex-row items-center justify-between mb-3">
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => onPressUser?.(post.user)}
          className="flex-row items-center flex-1 mr-2"
        >
          <Avatar uri={authorAvatar} size={42} hasStory={!post.isLiked} />
          <View className="ml-3 flex-1">
            <View className="flex-row items-center">
              <Text
                className="text-[14px] font-extrabold text-gray-900"
                numberOfLines={1}
              >
                {post.user.name || post.user.username}
              </Text>
              {post.user.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text className="text-[11px] font-medium text-gray-400">
              @{post.user.username} {'\u00B7'} {(post.timestamp || '').toLowerCase()}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setReportMode(false);
            setMenuVisible(true);
          }}
          className="w-9 h-9 rounded-2xl bg-gray-100 items-center justify-center"
        >
          <Ionicons name="ellipsis-horizontal" size={18} color="#374151" />
        </TouchableOpacity>
      </View>

      {/* Caption above media */}
      {post.caption ? (
        <Text className="text-[14px] text-gray-800 leading-5 mb-3">
          {post.caption}
        </Text>
      ) : null}

      {/* Rounded Inset Media Card */}
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={handleImagePress}
        className="rounded-[22px] overflow-hidden relative bg-gray-100"
      >
        <Image
          source={{ uri: post.image }}
          style={{ width: '100%', height: 270 }}
          resizeMode="cover"
        />

        {/* Floating location pill */}
        {post.location ? (
          <View className="absolute top-3 left-3 flex-row items-center bg-black/50 px-3 py-1.5 rounded-full">
            <Ionicons name="location" size={12} color="#FFFFFF" />
            <Text className="text-white text-[11px] font-semibold ml-1">
              {post.location}
            </Text>
          </View>
        ) : null}

        {/* Floating Tamil / Trending Audio pill (tap to Play / Mute) */}
        {post.audio?.title ? (
          <>
            <TouchableOpacity
              onPress={handleToggleAudio}
              activeOpacity={0.85}
              className="absolute bottom-3 left-3 max-w-[74%] flex-row items-center bg-black/60 px-3 py-1.5 rounded-full"
            >
              <Ionicons
                name={isPlayingAudio ? 'volume-high' : 'musical-notes'}
                size={12}
                color={isPlayingAudio ? '#4ADE80' : '#38BDF8'}
              />
              <Text
                numberOfLines={1}
                className="text-white text-[11px] font-bold ml-1.5"
              >
                {post.audio.title}
                {post.audio.artist ? ` · ${post.audio.artist}` : ''}
              </Text>
            </TouchableOpacity>

            {/* Bottom-right Instagram-style Play / Mute Speaker Toggle */}
            <TouchableOpacity
              onPress={handleToggleAudio}
              activeOpacity={0.85}
              className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/65 border border-white/20 items-center justify-center"
            >
              {loadingAudio ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons
                  name={isPlayingAudio ? 'volume-high' : 'volume-mute'}
                  size={15}
                  color={isPlayingAudio ? '#4ADE80' : '#FFFFFF'}
                />
              )}
            </TouchableOpacity>
          </>
        ) : null}

        {showBigHeart && (
          <View className="absolute inset-0 items-center justify-center bg-black/15">
            <Ionicons name="heart" size={88} color="rgba(37,99,235,0.95)" />
          </View>
        )}
      </TouchableOpacity>

      {/* Modern Pill Action Dock (Like, Comment, Share, Download, Bookmark) */}
      <View className="flex-row items-center justify-between mt-3">
        <View className="flex-row items-center gap-2">
          <TouchableOpacity
            onPress={() => onLike(post.id)}
            activeOpacity={0.8}
            className={`flex-row items-center px-3.5 py-2 rounded-full ${
              post.isLiked ? 'bg-chatpie-soft' : 'bg-gray-100'
            }`}
          >
            <Ionicons
              name={post.isLiked ? 'heart' : 'heart-outline'}
              size={18}
              color={post.isLiked ? '#2563EB' : '#374151'}
            />
            {!post.hideLikes ? (
              <Text
                className={`ml-1.5 text-xs font-bold ${
                  post.isLiked ? 'text-chatpie-primary' : 'text-gray-700'
                }`}
              >
                {(post.likes || 0).toLocaleString()}
              </Text>
            ) : null}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (post.allowComments === false) {
                onToast?.('Comments are turned off for this post.', 'info');
                return;
              }
              onComment(post);
            }}
            activeOpacity={0.8}
            className={`flex-row items-center px-3.5 py-2 rounded-full bg-gray-100 ${
              post.allowComments === false ? 'opacity-50' : ''
            }`}
          >
            <Ionicons
              name={
                post.allowComments === false
                  ? 'chatbubble-ellipses-outline'
                  : 'chatbubble-outline'
              }
              size={17}
              color="#374151"
            />
            {post.allowComments !== false ? (
              <Text className="ml-1.5 text-xs font-bold text-gray-700">
                {(post.comments || []).length}
              </Text>
            ) : (
              <Text className="ml-1 text-[10px] font-bold text-gray-500">
                Off
              </Text>
            )}
          </TouchableOpacity>

          {/* Views / share count (hidden when hideShares is ON) */}
          {!post.hideShares ? (
            <View className="flex-row items-center px-3 py-2 rounded-full bg-gray-100">
              <Ionicons name="eye-outline" size={16} color="#6B7280" />
              <Text className="ml-1 text-xs font-bold text-gray-600">
                {(post.viewsCount || 0).toLocaleString()}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={handleShare}
            activeOpacity={0.8}
            className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center"
          >
            <Ionicons name="arrow-redo-outline" size={18} color="#374151" />
          </TouchableOpacity>

          {/* Download button near Share */}
          <TouchableOpacity
            onPress={handleDownload}
            disabled={downloading}
            activeOpacity={0.8}
            className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center"
          >
            {downloading ? (
              <ActivityIndicator size="small" color="#2563EB" />
            ) : (
              <Ionicons name="download-outline" size={18} color="#374151" />
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => onSave(post.id)}
          activeOpacity={0.8}
          className={`w-9 h-9 rounded-full items-center justify-center ${
            post.isSaved ? 'bg-gray-900' : 'bg-gray-100'
          }`}
        >
          <Ionicons
            name={post.isSaved ? 'bookmark' : 'bookmark-outline'}
            size={17}
            color={post.isSaved ? '#FFFFFF' : '#374151'}
          />
        </TouchableOpacity>
      </View>

      {/* Top comment preview */}
      {(post.comments || []).length > 0 && (
        <TouchableOpacity
          onPress={() => onComment(post)}
          className="mt-3 pt-2.5 border-t border-gray-100 flex-row items-center justify-between"
        >
          <Text numberOfLines={1} className="text-xs text-gray-500 flex-1 mr-2">
            <Text className="font-bold text-gray-800">
              {post.comments[post.comments.length - 1].username}{' '}
            </Text>
            {post.comments[post.comments.length - 1].text}
          </Text>
          <Text className="text-[11px] font-bold text-chatpie-primary">
            View all
          </Text>
        </TouchableOpacity>
      )}

      {/* Three-Dot Options Bottom Sheet (Not Interested & Report) */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="slide"
        onRequestClose={closeMenu}
      >
        <TouchableOpacity
          className="flex-1 bg-black/40"
          activeOpacity={1}
          onPress={closeMenu}
        />
        <View className="bg-white rounded-t-3xl px-5 pt-3 pb-7">
          <View className="items-center mb-4">
            <View className="w-10 h-1 rounded-full bg-gray-300" />
          </View>

          {!reportMode ? (
            <View className="gap-2">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-1">
                Post Options
              </Text>

              <TouchableOpacity
                onPress={handleSelectNotInterested}
                activeOpacity={0.8}
                className="flex-row items-center bg-gray-50 rounded-2xl px-4 py-3.5"
              >
                <View className="w-9 h-9 rounded-xl bg-gray-200 items-center justify-center mr-3">
                  <Ionicons name="eye-off-outline" size={18} color="#374151" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-gray-900">
                    Not Interested
                  </Text>
                  <Text className="text-[11px] text-gray-500">
                    Hide this post from your ChatPie feed
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setReportMode(true)}
                activeOpacity={0.8}
                className="flex-row items-center bg-red-50 rounded-2xl px-4 py-3.5"
              >
                <View className="w-9 h-9 rounded-xl bg-red-100 items-center justify-center mr-3">
                  <Ionicons name="flag-outline" size={18} color="#EF4444" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-red-600">
                    Report Post
                  </Text>
                  <Text className="text-[11px] text-red-400">
                    Let us know if something is wrong
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#EF4444" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={closeMenu}
                className="mt-2 py-3 rounded-2xl bg-gray-100 items-center"
              >
                <Text className="text-sm font-bold text-gray-700">Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="gap-2">
              <View className="flex-row items-center mb-1">
                <TouchableOpacity
                  onPress={() => setReportMode(false)}
                  className="mr-2 p-1"
                >
                  <Ionicons name="arrow-back" size={20} color="#111827" />
                </TouchableOpacity>
                <Text className="text-base font-extrabold text-gray-900">
                  Why are you reporting?
                </Text>
              </View>

              {REPORT_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason}
                  onPress={() => handleSelectReportReason(reason)}
                  activeOpacity={0.8}
                  className="flex-row items-center justify-between bg-gray-50 rounded-2xl px-4 py-3.5"
                >
                  <Text className="text-sm font-semibold text-gray-800">
                    {reason}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </Modal>
    </View>
    </FadeInView>
  );
}
