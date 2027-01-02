import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  FlatList,
  TouchableOpacity,
  Text,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import BrandLogo from '../../../../components/BrandLogo';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { HomeSkeleton, StorySkeletonRow } from '../../../../components/Skeleton';
import StoriesBar from '../components/StoriesBar';
import PostCard, { stopActivePostAudio } from '../components/PostCard';
import StoryViewerModal from '../components/StoryViewerModal';
import StoryEditorModal from '../components/StoryEditorModal';
import CommentsModal from '../components/CommentsModal';
import {
  addCommentApi,
  createStoryApi,
  fetchFeedApi,
  fetchStoriesApi,
  markStoryViewedApi,
  notInterestedPostApi,
  recordPostViewApi,
  reportPostApi,
  toggleLikePostApi,
  toggleSavePostApi,
} from '../api/feedApi';
import { fetchNotificationsApi } from '../../../notifications/activity/api/notificationApi';
import { connectSocket } from '../../../../utils/socketClient';
import { useAppTheme } from '../../../../utils/theme';

export default function HomeScreen({ navigation, user, unreadChatCount = 0 }) {
  const { isDark, colors } = useAppTheme();
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [activeStory, setActiveStory] = useState(null);
  const [commentPostId, setCommentPostId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingStory, setAddingStory] = useState(false);
  const [draftStoryUri, setDraftStoryUri] = useState('');
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [connectionLost, setConnectionLost] = useState(false);
  const [toast, setToast] = useState(null);
  const viewedIdsRef = useRef(new Set());

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const trackViews = useCallback(
    async (loadedPosts) => {
      const currentUserId = user?.userId || user?.id;
      const toTrack = loadedPosts.filter(
        (p) =>
          p?.id &&
          p.user?.id !== currentUserId &&
          !viewedIdsRef.current.has(p.id)
      );

      toTrack.forEach(async (p) => {
        viewedIdsRef.current.add(p.id);
        try {
          const res = await recordPostViewApi(p.id);
          if (typeof res?.viewsCount === 'number') {
            setPosts((prev) =>
              prev.map((item) =>
                item.id === p.id
                  ? { ...item, viewsCount: res.viewsCount }
                  : item
              )
            );
          }
        } catch {
          // Non-blocking
        }
      });
    },
    [user?.id, user?.userId]
  );

  const loadFeedAndStories = useCallback(async () => {
    try {
      setConnectionLost(false);
      const [feedRes, storiesRes, notifRes] = await Promise.all([
        fetchFeedApi({ scope: 'feed' }),
        fetchStoriesApi(),
        fetchNotificationsApi().catch(() => ({ unreadCount: 0 })),
      ]);
      setPosts(feedRes.posts);
      setStories(storiesRes);
      setUnreadNotifCount(notifRes?.unreadCount || 0);
      trackViews(feedRes.posts);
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
  }, [trackViews]);

  useFocusEffect(
    useCallback(() => {
      loadFeedAndStories();
      return () => {
        stopActivePostAudio();
      };
    }, [loadFeedAndStories])
  );

  useEffect(() => {
    if (activeStory) {
      stopActivePostAudio();
    }
  }, [activeStory]);

  // Real-time Socket.IO listener to show notification dot instantly
  useEffect(() => {
    let activeSocket = null;
    let mounted = true;

    const bindSocket = async () => {
      activeSocket = await connectSocket();
      if (!activeSocket || !mounted) return;

      activeSocket.on('new_notification', () => {
        setUnreadNotifCount((prev) => prev + 1);
      });
    };

    bindSocket();
    return () => {
      mounted = false;
      activeSocket?.off('new_notification');
    };
  }, []);

  const activeCommentPost = posts.find((p) => p.id === commentPostId) || null;
  const firstName = (user?.fullName || user?.name || 'Friend').split(' ')[0];
  const userAvatar =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      firstName
    )}&background=2563EB&color=fff`;

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeedAndStories();
  };

  const handleAddStory = async () => {
    if (addingStory) return;
    setAddingStory(true);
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
        aspect: [9, 16],
        quality: 0.6,
        base64: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      let dataUri = '';
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        dataUri = asset.base64.startsWith('data:')
          ? asset.base64
          : `data:${mime};base64,${asset.base64}`;
      } else if (asset.uri?.startsWith('data:image/')) {
        dataUri = asset.uri;
      }

      if (!dataUri) {
        showToast('Could not read selected story image.', 'error');
        return;
      }

      // Open Instagram-style Story Editor before publishing
      setDraftStoryUri(dataUri);
    } catch (err) {
      showToast(err.message || 'Failed to add moment.', 'error');
    } finally {
      setAddingStory(false);
    }
  };

  const handlePublishStory = async (payload) => {
    setAddingStory(true);
    try {
      const res = await createStoryApi(payload);
      if (res?.story) {
        setStories((prev) => [res.story, ...prev]);
        setDraftStoryUri('');
        showToast(res.message || 'Moment shared!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Failed to share moment.', 'error');
    } finally {
      setAddingStory(false);
    }
  };

  const handleOpenStory = async (story) => {
    setActiveStory(story);
    if (!story.seen && !story.isOwn) {
      setStories((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, seen: true } : s))
      );
      try {
        await markStoryViewedApi(story.id);
      } catch {
        // Non-blocking
      }
    }
  };

  const handleLike = async (postId) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              isLiked: !p.isLiked,
              likes: p.isLiked ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p
      )
    );
    try {
      const res = await toggleLikePostApi(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, isLiked: res.isLiked, likes: res.likes } : p
        )
      );
    } catch (err) {
      showToast(err.message || 'Failed to update like.', 'error');
      loadFeedAndStories();
    }
  };

  const handleSave = async (postId) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, isSaved: !p.isSaved } : p))
    );
    try {
      const res = await toggleSavePostApi(postId);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isSaved: res.isSaved } : p))
      );
      showToast(res.message || 'Updated bookmark.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save post.', 'error');
      loadFeedAndStories();
    }
  };

  const handleAddComment = async (postId, text) => {
    try {
      const res = await addCommentApi(postId, text);
      if (res?.comment) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, comments: [...(p.comments || []), res.comment] }
              : p
          )
        );
        showToast('Comment posted!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Failed to post comment.', 'error');
    }
  };

  const handleNotInterested = async (postId) => {
    try {
      const res = await notInterestedPostApi(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      showToast(res.message || 'Post hidden from your feed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not hide post.', 'error');
    }
  };

  const handleReport = async (postId, reason) => {
    try {
      const res = await reportPostApi(postId, reason);
      showToast(res.message || 'Report submitted.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit report.', 'error');
    }
  };

  const renderHeader = () => (
    <View>
      {/* Quick Composer Pill */}
      <TouchableOpacity
        onPress={() => navigation.navigate('CreateTab')}
        activeOpacity={0.85}
        style={{
          marginHorizontal: 16,
          marginTop: 12,
          marginBottom: 4,
          backgroundColor: colors.card,
          borderRadius: 18,
          paddingHorizontal: 14,
          paddingVertical: 10,
          flexDirection: 'row',
          alignItems: 'center',
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Avatar uri={userAvatar} size={36} />
        <Text
          style={{
            flex: 1,
            marginLeft: 12,
            fontSize: 14,
            color: colors.textMuted,
            fontWeight: '500',
          }}
        >
          Share a moment, {firstName}...
        </Text>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            backgroundColor: colors.soft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="camera" size={18} color={colors.primary} />
        </View>
      </TouchableOpacity>

      {/* Real Followed-Only Stories Bar */}
      {loading && stories.length === 0 ? (
        <StorySkeletonRow />
      ) : (
        <StoriesBar
          stories={stories}
          user={user}
          addingStory={addingStory}
          onPressStory={handleOpenStory}
          onAddStory={handleAddStory}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Floating Header Bar */}
      <View
        style={{
          backgroundColor: colors.headerBg,
          borderBottomWidth: isDark ? 1 : 0,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{ width: '100%', maxWidth: 600, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <BrandLogo size="md" />

          <View className="flex-row items-center gap-2.5">
            <TouchableOpacity
              onPress={() => navigation.navigate('Notifications')}
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: colors.cardAlt,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              className="relative"
            >
              <Ionicons name="notifications-outline" size={21} color={colors.text} />
              {unreadNotifCount > 0 ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 10,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors.primary,
                  }}
                />
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('ChatTab')}
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              className="relative"
            >
              <Ionicons name="chatbubble-ellipses" size={19} color="#FFFFFF" />
              {unreadChatCount > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    minWidth: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: '#EF4444',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 4,
                    borderWidth: 2,
                    borderColor: colors.headerBg,
                  }}
                >
                  <Text className="text-[9px] font-extrabold text-white">
                    {unreadChatCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Editorial Card Feed (centered on tablets/desktop) */}
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        style={{ width: '100%', maxWidth: 600, alignSelf: 'center' }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#2563EB"
          />
        }
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          loading ? (
            <HomeSkeleton />
          ) : connectionLost ? (
            <ConnectionLost
              onRetry={() => {
                setLoading(true);
                loadFeedAndStories();
              }}
            />
          ) : (
            <View
              style={{
                marginHorizontal: 16,
                marginTop: 16,
                backgroundColor: colors.card,
                borderRadius: 24,
                padding: 40,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Ionicons name="camera-outline" size={34} color={colors.textMuted} />
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 8 }}>
                No posts yet
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4, textAlign: 'center' }}>
                Be the first to share a moment with ChatPie!
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('CreateTab')}
                style={{
                  marginTop: 16,
                  backgroundColor: colors.primary,
                  paddingHorizontal: 20,
                  paddingVertical: 10,
                  borderRadius: 999,
                }}
              >
                <Text className="text-white text-xs font-bold">Create Post</Text>
              </TouchableOpacity>
            </View>
          )
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            onLike={handleLike}
            onSave={handleSave}
            onComment={(p) => setCommentPostId(p.id)}
            onNotInterested={handleNotInterested}
            onReport={handleReport}
            onToast={showToast}
            onPressUser={(author) => {
              const targetId = author?.userId || author?.id;
              if (!targetId) return;
              if (targetId === (user?.userId || user?.id)) {
                navigation.navigate('ProfileTab');
              } else {
                navigation.navigate('UserProfile', {
                  userId: targetId,
                  previewUser: author,
                });
              }
            }}
          />
        )}
        contentContainerStyle={{ paddingBottom: 24 }}
      />

      <StoryEditorModal
        visible={Boolean(draftStoryUri)}
        imageUri={draftStoryUri}
        publishing={addingStory}
        onClose={() => setDraftStoryUri('')}
        onPublish={handlePublishStory}
      />

      <StoryViewerModal
        story={activeStory}
        visible={Boolean(activeStory)}
        onClose={() => setActiveStory(null)}
        onStoryDeleted={(storyId) => {
          setStories((prev) =>
            prev.filter((s) => (s.storyId || s.id) !== storyId)
          );
          setActiveStory(null);
          showToast('Moment deleted.', 'info');
        }}
      />

      <CommentsModal
        post={activeCommentPost}
        visible={Boolean(activeCommentPost)}
        onClose={() => setCommentPostId(null)}
        onAddComment={handleAddComment}
      />
    </SafeAreaView>
  );
}
