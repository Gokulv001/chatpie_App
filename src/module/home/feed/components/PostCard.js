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
import { useAppTheme } from '../../../../utils/theme';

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
  const { isDark, colors } = useAppTheme();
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
        style={{
          marginHorizontal: 16,
          marginBottom: 16,
          backgroundColor: colors.card,
          borderRadius: 28,
          padding: 14,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDark ? 0.3 : 0.06,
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
                style={{ fontSize: 14, fontWeight: '800', color: colors.text }}
                numberOfLines={1}
              >
                {post.user.name || post.user.username}
              </Text>
              {post.user.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted }}>
              @{post.user.username} {'\u00B7'} {(post.timestamp || '').toLowerCase()}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setReportMode(false);
            setMenuVisible(true);
          }}
          style={{
            width: 36,
            height: 36,
            borderRadius: 14,
            backgroundColor: colors.cardAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="ellipsis-horizontal" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Caption above media */}
      {post.caption ? (
        <Text style={{ fontSize: 14, color: colors.textSecondary, lineHeight: 20, marginBottom: 12 }}>
          {post.caption}
        </Text>
      ) : null}

      {/* Rounded Inset Media Card */}
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={handleImagePress}
        className="rounded-[22px] overflow-hidden relative bg-gray-100 dark:bg-[#1E293B]"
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
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: post.isLiked ? colors.soft : colors.cardAlt,
            }}
          >
            <Ionicons
              name={post.isLiked ? 'heart' : 'heart-outline'}
              size={18}
              color={post.isLiked ? colors.primary : colors.textSecondary}
            />
            {!post.hideLikes ? (
              <Text
                style={{
                  marginLeft: 6,
                  fontSize: 12,
                  fontWeight: '700',
                  color: post.isLiked ? colors.primary : colors.textSecondary,
                }}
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
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: colors.cardAlt,
              opacity: post.allowComments === false ? 0.5 : 1,
            }}
          >
            <Ionicons
              name={
                post.allowComments === false
                  ? 'chatbubble-ellipses-outline'
                  : 'chatbubble-outline'
              }
              size={17}
              color={colors.textSecondary}
            />
            {post.allowComments !== false ? (
              <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                {(post.comments || []).length}
              </Text>
            ) : (
              <Text style={{ marginLeft: 4, fontSize: 10, fontWeight: '700', color: colors.textMuted }}>
                Off
              </Text>
            )}
          </TouchableOpacity>

          {/* Views / share count (hidden when hideShares is ON) */}
          {!post.hideShares ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: colors.cardAlt,
              }}
            >
              <Ionicons name="eye-outline" size={16} color={colors.textMuted} />
              <Text style={{ marginLeft: 4, fontSize: 12, fontWeight: '700', color: colors.textMuted }}>
                {(post.viewsCount || 0).toLocaleString()}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={handleShare}
            activeOpacity={0.8}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.cardAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-redo-outline" size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Download button near Share */}
          <TouchableOpacity
            onPress={handleDownload}
            disabled={downloading}
            activeOpacity={0.8}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.cardAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {downloading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="download-outline" size={18} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => onSave(post.id)}
          activeOpacity={0.8}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: post.isSaved ? colors.primary : colors.cardAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons
            name={post.isSaved ? 'bookmark' : 'bookmark-outline'}
            size={17}
            color={post.isSaved ? '#FFFFFF' : colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Top comment preview */}
      {(post.comments || []).length > 0 && (
        <TouchableOpacity
          onPress={() => onComment(post)}
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTopWidth: 1,
            borderTopColor: colors.borderSoft,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textMuted, flex: 1, marginRight: 8 }}>
            <Text style={{ fontWeight: '700', color: colors.text }}>
              {post.comments[post.comments.length - 1].username}{' '}
            </Text>
            {post.comments[post.comments.length - 1].text}
          </Text>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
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
        <View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 28,
            borderTopWidth: isDark ? 1 : 0,
            borderTopColor: colors.border,
          }}
        >
          <View className="items-center mb-4">
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
          </View>

          {!reportMode ? (
            <View className="gap-2">
              <Text style={{ fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, color: colors.textMuted, marginBottom: 4 }}>
                Post Options
              </Text>

              <TouchableOpacity
                onPress={handleSelectNotInterested}
                activeOpacity={0.8}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name="eye-off-outline" size={18} color={colors.text} />
                </View>
                <View className="flex-1">
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                    Not Interested
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    Hide this post from your ChatPie feed
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setReportMode(true)}
                activeOpacity={0.8}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
                  borderRadius: 16,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: isDark ? 'rgba(239,68,68,0.22)' : '#FEE2E2', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name="flag-outline" size={18} color="#EF4444" />
                </View>
                <View className="flex-1">
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#EF4444' }}>
                    Report Post
                  </Text>
                  <Text style={{ fontSize: 11, color: isDark ? '#FCA5A5' : '#F87171' }}>
                    Let us know if something is wrong
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#EF4444" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={closeMenu}
                style={{ marginTop: 8, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.cardAlt, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textSecondary }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="gap-2">
              <View className="flex-row items-center mb-1">
                <TouchableOpacity
                  onPress={() => setReportMode(false)}
                  className="mr-2 p-1"
                >
                  <Ionicons name="arrow-back" size={20} color={colors.text} />
                </TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                  Why are you reporting?
                </Text>
              </View>

              {REPORT_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason}
                  onPress={() => handleSelectReportReason(reason)}
                  activeOpacity={0.8}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.cardAlt, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                    {reason}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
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
