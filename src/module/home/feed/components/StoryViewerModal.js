import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import { UserListSkeleton } from '../../../../components/Skeleton';
import {
  addStoryCommentApi,
  deleteStoryApi,
  fetchStoryInsightsApi,
  toggleStoryLikeApi,
} from '../api/feedApi';

const QUICK_REACTIONS = [
  '\u2764\uFE0F',
  '\uD83D\uDD25',
  '\uD83D\uDE0D',
  '\uD83D\uDE02',
  '\uD83D\uDC4F',
];

export default function StoryViewerModal({ story, visible, onClose, onStoryDeleted }) {
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [liked, setLiked] = useState(Boolean(story?.isLiked));
  const [likesCount, setLikesCount] = useState(story?.likesCount || 0);
  const [viewsCount, setViewsCount] = useState(story?.viewsCount || 0);
  const [commentsCount, setCommentsCount] = useState(story?.commentsCount || 0);

  // Owner Story Insights Sheet
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsTab, setInsightsTab] = useState('viewers'); // 'viewers' | 'comments'
  const [insights, setInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!story) return;
    setLiked(Boolean(story.isLiked));
    setLikesCount(story.likesCount || 0);
    setViewsCount(story.viewsCount || 0);
    setCommentsCount(story.commentsCount || 0);
    setReply('');
    setInsightsOpen(false);
    setConfirmDelete(false);
    setInsights(null);
  }, [story, visible]);

  if (!story) return null;

  const storyId = story.storyId || story.id;
  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const handleToggleLike = async () => {
    const prevLiked = liked;
    setLiked(!prevLiked);
    setLikesCount((c) => Math.max(0, c + (!prevLiked ? 1 : -1)));
    try {
      const res = await toggleStoryLikeApi(storyId);
      setLiked(Boolean(res?.isLiked));
      if (typeof res?.likesCount === 'number') setLikesCount(res.likesCount);
    } catch {
      setLiked(prevLiked);
      setLikesCount((c) => Math.max(0, c + (prevLiked ? 1 : -1)));
    }
  };

  const handleSendReply = async (customText) => {
    const clean = String(customText !== undefined ? customText : reply).trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      const res = await addStoryCommentApi(storyId, clean);
      if (customText === undefined) setReply('');
      if (typeof res?.commentsCount === 'number') {
        setCommentsCount(res.commentsCount);
      } else {
        setCommentsCount((c) => c + 1);
      }
      showToast('Reply sent!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not send reply.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleOpenInsights = async () => {
    setInsightsOpen(true);
    setLoadingInsights(true);
    try {
      const data = await fetchStoryInsightsApi(storyId);
      if (data) {
        setInsights(data);
        setViewsCount(data.viewsCount ?? viewsCount);
        setLikesCount(data.likesCount ?? likesCount);
        setCommentsCount(data.commentsCount ?? commentsCount);
      }
    } catch (err) {
      showToast(err.message || 'Could not load story activity.', 'error');
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleDeleteStory = async () => {
    setDeleting(true);
    try {
      await deleteStoryApi(storyId);
      setConfirmDelete(false);
      onStoryDeleted?.(storyId);
      onClose?.();
    } catch (err) {
      showToast(err.message || 'Could not delete story.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const getAvatar = (u) =>
    u?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      u?.name || u?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black">
        <Toast toast={toast} onHide={() => setToast(null)} />

        <Image
          source={{ uri: story.image }}
          className="absolute inset-0 w-full h-full"
          resizeMode="cover"
        />
        {story.filterOverlay ? (
          <View
            pointerEvents="none"
            className="absolute inset-0"
            style={{ backgroundColor: story.filterOverlay }}
          />
        ) : null}
        <View className="absolute inset-0 bg-black/20" />

        {/* Rendered Text Overlay */}
        {story.textOverlay?.text ? (
          <View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 24,
                right: 24,
                alignItems: 'center',
              },
              story.textOverlay.position === 'top'
                ? { top: 96 }
                : story.textOverlay.position === 'bottom'
                ? { bottom: 135 }
                : { top: '42%' },
            ]}
          >
            <View
              style={
                story.textOverlay.style === 'pill'
                  ? {
                      backgroundColor:
                        story.textOverlay.color === '#FFFFFF'
                          ? 'rgba(15,23,42,0.72)'
                          : 'rgba(255,255,255,0.9)',
                      paddingHorizontal: 18,
                      paddingVertical: 9,
                      borderRadius: 16,
                    }
                  : story.textOverlay.style === 'outline'
                  ? {
                      borderWidth: 2,
                      borderColor: story.textOverlay.color || '#FFFFFF',
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 14,
                      backgroundColor: 'rgba(0,0,0,0.32)',
                    }
                  : { paddingHorizontal: 10, paddingVertical: 4 }
              }
            >
              <Text
                style={{
                  color: story.textOverlay.color || '#FFFFFF',
                  fontSize: story.textOverlay.style === 'outline' ? 24 : 22,
                  fontWeight: '900',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.45)',
                  textShadowOffset: { width: 0, height: 2 },
                  textShadowRadius: 6,
                }}
              >
                {story.textOverlay.text}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Rendered Sticker */}
        {story.sticker ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 120,
              right: 22,
              backgroundColor: 'rgba(255,255,255,0.92)',
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 99,
              transform: [{ rotate: '6deg' }],
            }}
          >
            <Text
              style={{
                fontSize: story.sticker.length <= 3 ? 26 : 13,
                fontWeight: '900',
                color: '#0F172A',
              }}
            >
              {story.sticker}
            </Text>
          </View>
        ) : null}

        <SafeAreaView className="flex-1 justify-between">
          {/* Top Progress + User Header */}
          <View className="px-4 pt-3">
            <View className="h-0.5 bg-white/35 rounded-full overflow-hidden mb-3">
              <View className="h-full w-3/4 bg-white dark:bg-[#111827] rounded-full" />
            </View>
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Avatar uri={getAvatar(story.user)} size={36} />
                <Text className="text-white font-bold text-sm ml-2.5">
                  {story.user.username}
                </Text>
                <Text className="text-white/75 text-xs ml-2">{story.time}</Text>
              </View>

              <View className="flex-row items-center gap-2">
                {story.isOwn ? (
                  <TouchableOpacity
                    onPress={() => setConfirmDelete(true)}
                    className="w-9 h-9 rounded-full bg-black/45 items-center justify-center"
                  >
                    <Ionicons name="trash-outline" size={18} color="#FCA5A5" />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={onClose}
                  className="w-9 h-9 rounded-full bg-black/45 items-center justify-center"
                >
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Bottom Bar: Owner Insights vs Viewer Reply + Like + Quick Reactions */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View className="px-4 pb-5">
              {story.caption ? (
                <Text className="text-white text-sm mb-3 bg-black/40 px-3.5 py-2.5 rounded-2xl">
                  {story.caption}
                </Text>
              ) : null}

              {story.isOwn ? (
                /* Owner Bottom Bar: Seen by / Likes / Replies */
                <TouchableOpacity
                  onPress={handleOpenInsights}
                  activeOpacity={0.85}
                  className="flex-row items-center justify-between bg-black/50 border border-white/20 rounded-2xl px-4 py-3"
                >
                  <View className="flex-row items-center gap-4">
                    <View className="flex-row items-center">
                      <Ionicons name="eye" size={17} color="#FFFFFF" />
                      <Text className="text-white text-xs font-extrabold ml-1.5">
                        {viewsCount} Seen
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <Ionicons name="heart" size={16} color="#FCA5A5" />
                      <Text className="text-white text-xs font-extrabold ml-1.5">
                        {likesCount}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <Ionicons name="chatbubble" size={15} color="#93C5FD" />
                      <Text className="text-white text-xs font-extrabold ml-1.5">
                        {commentsCount}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center">
                    <Text className="text-white/85 text-xs font-bold mr-1">
                      Activity
                    </Text>
                    <Ionicons name="chevron-up" size={16} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>
              ) : (
                /* Other User Bottom Bar: Quick Emoji Reactions + Reply + Like */
                <View>
                  <View className="flex-row items-center justify-around mb-3 px-2">
                    {QUICK_REACTIONS.map((emoji) => (
                      <TouchableOpacity
                        key={emoji}
                        onPress={() => handleSendReply(emoji)}
                        activeOpacity={0.75}
                        className="w-10 h-10 rounded-full bg-black/40 border border-white/20 items-center justify-center"
                      >
                        <Text className="text-lg">{emoji}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View className="flex-row items-center gap-3">
                    <TextInput
                      className="flex-1 border border-white/60 rounded-full px-4 py-2.5 text-white text-sm bg-black/35"
                      placeholder={`Reply to ${story.user.username}...`}
                      placeholderTextColor="rgba(255,255,255,0.75)"
                      value={reply}
                      onChangeText={setReply}
                      onSubmitEditing={() => handleSendReply()}
                      style={{ outlineStyle: 'none' }}
                    />
                    <TouchableOpacity onPress={handleToggleLike} activeOpacity={0.8}>
                      <Ionicons
                        name={liked ? 'heart' : 'heart-outline'}
                        size={28}
                        color={liked ? '#EF4444' : '#FFFFFF'}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleSendReply()}
                      disabled={sending || !reply.trim()}
                      activeOpacity={0.8}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Ionicons
                          name="paper-plane-outline"
                          size={24}
                          color={reply.trim() ? '#FFFFFF' : 'rgba(255,255,255,0.5)'}
                        />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>

        {/* Owner Delete Confirm Overlay */}
        {confirmDelete ? (
          <View className="absolute inset-0 bg-black/70 items-center justify-center p-6">
            <View className="w-full max-w-[320px] bg-white dark:bg-[#111827] rounded-3xl p-5 items-center">
              <View className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/40 items-center justify-center mb-3">
                <Ionicons name="trash-outline" size={24} color="#EF4444" />
              </View>
              <Text className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                Delete this moment?
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1">
                All views, likes, and replies on this story will be removed.
              </Text>
              <View className="flex-row gap-2.5 w-full mt-5">
                <TouchableOpacity
                  onPress={() => setConfirmDelete(false)}
                  className="flex-1 bg-slate-100 dark:bg-[#1E293B] rounded-full py-2.5 items-center"
                >
                  <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDeleteStory}
                  disabled={deleting}
                  className="flex-1 bg-red-500 rounded-full py-2.5 items-center"
                >
                  {deleting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text className="text-xs font-extrabold text-white">Delete</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        {/* Owner Story Viewers & Replies Sheet */}
        <Modal
          visible={insightsOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setInsightsOpen(false)}
        >
          <TouchableOpacity
            className="flex-1 bg-black/50"
            activeOpacity={1}
            onPress={() => setInsightsOpen(false)}
          />
          <View className="bg-white dark:bg-[#111827] rounded-t-3xl max-h-[68%] min-h-[45%] px-4 pt-3 pb-6">
            <View className="items-center mb-2.5">
              <View className="w-10 h-1 rounded-full bg-gray-300" />
            </View>

            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                Moment Activity
              </Text>
              <TouchableOpacity
                onPress={() => setInsightsOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1E293B] items-center justify-center"
              >
                <Ionicons name="close" size={18} color="#0F172A" />
              </TouchableOpacity>
            </View>

            {/* 2 Equal Tabs: Viewers / Replies */}
            <View className="flex-row gap-2 mb-3">
              <TouchableOpacity
                onPress={() => setInsightsTab('viewers')}
                className={`flex-1 py-2.5 rounded-2xl flex-row items-center justify-center border ${
                  insightsTab === 'viewers'
                    ? 'bg-chatpie-primary border-chatpie-primary'
                    : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                }`}
              >
                <Ionicons
                  name="eye"
                  size={14}
                  color={insightsTab === 'viewers' ? '#FFFFFF' : '#64748B'}
                />
                <Text
                  className={`text-xs font-extrabold ml-1.5 ${
                    insightsTab === 'viewers' ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Viewers ({insights?.viewers?.length ?? viewsCount})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setInsightsTab('comments')}
                className={`flex-1 py-2.5 rounded-2xl flex-row items-center justify-center border ${
                  insightsTab === 'comments'
                    ? 'bg-chatpie-primary border-chatpie-primary'
                    : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                }`}
              >
                <Ionicons
                  name="chatbubble"
                  size={13}
                  color={insightsTab === 'comments' ? '#FFFFFF' : '#64748B'}
                />
                <Text
                  className={`text-xs font-extrabold ml-1.5 ${
                    insightsTab === 'comments' ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Replies ({insights?.comments?.length ?? commentsCount})
                </Text>
              </TouchableOpacity>
            </View>

            {loadingInsights ? (
              <UserListSkeleton count={4} />
            ) : (
              <FlatList
                data={
                  insightsTab === 'viewers'
                    ? insights?.viewers || []
                    : insights?.comments || []
                }
                keyExtractor={(item, idx) =>
                  `${item.userId || item.commentId}_${idx}`
                }
                ListEmptyComponent={
                  <View className="py-12 items-center">
                    <Ionicons
                      name={
                        insightsTab === 'viewers'
                          ? 'eye-outline'
                          : 'chatbubble-outline'
                      }
                      size={30}
                      color="#CBD5E1"
                    />
                    <Text className="text-xs font-semibold text-slate-400 mt-2">
                      {insightsTab === 'viewers'
                        ? 'No viewers yet'
                        : 'No replies yet'}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <View className="flex-row items-center py-2.5 border-b border-gray-100 dark:border-slate-800">
                    <Avatar uri={getAvatar(item)} size={40} />
                    <View className="ml-3 flex-1">
                      <View className="flex-row items-center">
                        <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                          {item.name || item.username}
                        </Text>
                        {item.verified ? <VerifiedBadge size={13} /> : null}
                      </View>
                      {insightsTab === 'comments' ? (
                        <Text className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {item.text}{' '}
                          <Text className="text-slate-400">
                            {'\u00B7'} {item.time}
                          </Text>
                        </Text>
                      ) : (
                        <Text className="text-xs text-slate-500 dark:text-slate-400">
                          @{item.username}
                        </Text>
                      )}
                    </View>
                    {insightsTab === 'viewers' && item.liked ? (
                      <Ionicons name="heart" size={18} color="#EF4444" />
                    ) : null}
                  </View>
                )}
              />
            )}
          </View>
        </Modal>
      </View>
    </Modal>
  );
}
