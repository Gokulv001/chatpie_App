import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { ProfileSkeleton } from '../../../../components/Skeleton';
import { FadeInView } from '../../../../components/Motion';
import { getUserProfileApi } from '../api/profileApi';
import ConnectionsModal from '../components/ConnectionsModal';
import { toggleFollowUserApi } from '../../../notifications/activity/api/notificationApi';
import { startConversationApi } from '../../../chat/inbox/api/chatApi';
import { useAppTheme } from '../../../../utils/theme';

export default function UserProfileScreen({ route, navigation }) {
  const { colors } = useAppTheme();
  const { userId, previewUser } = route.params || {};
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 32, 520);
  const tileSize = Math.floor((cardWidth - 36) / 3);

  const [profile, setProfile] = useState(previewUser || null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [messageLoading, setMessageLoading] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [avatarViewerOpen, setAvatarViewerOpen] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState({
    visible: false,
    tab: 'followers',
  });
  const [selectedPost, setSelectedPost] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadUserProfile = useCallback(async () => {
    if (!userId) return;
    setConnectionLost(false);
    try {
      const res = await getUserProfileApi(userId);
      if (res?.success && res?.user) {
        setProfile(res.user);
        setPosts(res.posts || []);
      }
    } catch (err) {
      if (err.isConnectionLost) {
        setConnectionLost(true);
      } else {
        showToast(err.message || 'Could not load profile.', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadUserProfile();
    }, [loadUserProfile])
  );

  const handleToggleFollow = async () => {
    if (!profile || followLoading) return;
    setFollowLoading(true);
    try {
      const res = await toggleFollowUserApi(profile.userId);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              isFollowing: Boolean(res.isFollowing),
              isRequested: Boolean(res.isRequested),
              canMessage: !prev.isPrivate || Boolean(res.isFollowing),
              followers:
                res.isFollowing && !prev.isFollowing
                  ? (prev.followers || 0) + 1
                  : !res.isFollowing && prev.isFollowing
                  ? Math.max(0, (prev.followers || 0) - 1)
                  : prev.followers || 0,
            }
          : prev
      );
      showToast(res.message || 'Updated follow status.', 'success');
      loadUserProfile();
    } catch (err) {
      showToast(err.message || 'Could not update follow status.', 'error');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleMessage = async () => {
    if (!profile || messageLoading) return;
    setMessageLoading(true);
    try {
      const conv = await startConversationApi(profile.userId);
      if (conv) {
        navigation.navigate('ChatDetail', {
          conversationId: conv.conversationId,
          otherUser: conv.user,
        });
      }
    } catch (err) {
      showToast(err.message || 'Could not start chat.', 'error');
    } finally {
      setMessageLoading(false);
    }
  };

  if (loading && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-[#F1F5F9] dark:bg-[#090E1A]" edges={['top']}>
        <ProfileSkeleton />
      </SafeAreaView>
    );
  }

  if (connectionLost && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-[#F1F5F9] dark:bg-[#090E1A]" edges={['top']}>
        <ConnectionLost
          onRetry={() => {
            setLoading(true);
            loadUserProfile();
          }}
        />
      </SafeAreaView>
    );
  }

  const displayName = profile?.fullName || profile?.name || 'User';
  const username = profile?.username || '';
  const initial = (displayName || username || 'U').slice(0, 1).toUpperCase();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Top Header */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>

          <View className="flex-row items-center">
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
              @{username}
            </Text>
            {profile?.verified ? <VerifiedBadge size={15} /> : null}
          </View>

          <View className="w-10" />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadUserProfile();
            }}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 32,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: 520, gap: 14 }}>
          {/* Hero User Card */}
          <FadeInView delay={30} distance={14}>
            <View style={{ backgroundColor: colors.card, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
              <LinearGradient
                colors={[colors.primary, colors.secondary, colors.deep]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ height: 84, width: '100%' }}
              />

              <View className="px-5 pb-5 -mt-12 items-center">
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => profile?.avatar && setAvatarViewerOpen(true)}
                  style={{
                    width: 98,
                    height: 98,
                    borderRadius: 49,
                    backgroundColor: '#FFFFFF',
                    padding: 4,
                  }}
                >
                  {profile?.avatar ? (
                    <Image
                      source={{ uri: profile.avatar }}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 46,
                        backgroundColor: '#F3F4F6',
                      }}
                    />
                  ) : (
                    <LinearGradient
                      colors={['#2563EB', '#0EA5E9']}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 46,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text className="text-white text-3xl font-extrabold">
                        {initial}
                      </Text>
                    </LinearGradient>
                  )}
                </TouchableOpacity>

                <Text className="text-xl font-extrabold text-slate-900 dark:text-slate-50 mt-3">
                  {displayName}
                </Text>

                {profile?.bio ? (
                  <Text className="text-sm text-slate-600 dark:text-slate-300 text-center leading-5 mt-1 px-2">
                    {profile.bio}
                  </Text>
                ) : null}

                {profile?.website ? (
                  <View className="flex-row items-center bg-blue-50 dark:bg-[#1E293B] px-3 py-1 rounded-full mt-2">
                    <Ionicons name="link-outline" size={13} color="#2563EB" />
                    <Text className="text-xs font-semibold text-chatpie-primary ml-1">
                      {profile.website}
                    </Text>
                  </View>
                ) : null}

                {/* Stats */}
                <View className="flex-row w-full gap-2.5 mt-5">
                  <View className="flex-1 bg-slate-50 dark:bg-[#1E293B] rounded-2xl py-3 items-center border border-slate-100 dark:border-slate-800">
                    <Text className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                      {profile?.postsCount ?? posts.length}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Posts
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() =>
                      setConnectionsModal({ visible: true, tab: 'followers' })
                    }
                    className="flex-1 bg-slate-50 dark:bg-[#1E293B] rounded-2xl py-3 items-center border border-slate-100 dark:border-slate-800"
                  >
                    <Text className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                      {(profile?.followers ?? 0).toLocaleString()}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Followers
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() =>
                      setConnectionsModal({ visible: true, tab: 'following' })
                    }
                    className="flex-1 bg-slate-50 dark:bg-[#1E293B] rounded-2xl py-3 items-center border border-slate-100 dark:border-slate-800"
                  >
                    <Text className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                      {(profile?.following ?? 0).toLocaleString()}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Following
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Follow / Message Buttons */}
                {!profile?.isOwnProfile ? (
                  <View className="flex-row w-full gap-2.5 mt-4">
                    <TouchableOpacity
                      onPress={handleToggleFollow}
                      disabled={followLoading}
                      activeOpacity={0.85}
                      className="flex-1 overflow-hidden rounded-2xl"
                    >
                      {profile?.isFollowing ? (
                        <View className="bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 py-3 rounded-2xl items-center justify-center flex-row">
                          <Ionicons name="checkmark" size={16} color="#0F172A" />
                          <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50 ml-1">
                            Following
                          </Text>
                        </View>
                      ) : profile?.isRequested ? (
                        <View className="bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 py-3 rounded-2xl items-center justify-center flex-row">
                          <Ionicons name="time-outline" size={15} color="#475569" />
                          <Text className="text-xs font-extrabold text-slate-700 dark:text-slate-200 ml-1.5">
                            Requested
                          </Text>
                        </View>
                      ) : (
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
                          {followLoading ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Ionicons name="person-add-outline" size={15} color="#FFFFFF" />
                              <Text className="text-xs font-extrabold text-white ml-1.5">
                                Follow
                              </Text>
                            </>
                          )}
                        </LinearGradient>
                      )}
                    </TouchableOpacity>

                    {/* Hide Message button on Private accounts until follow request is accepted */}
                    {(profile?.canMessage ?? (!profile?.isPrivate || profile?.isFollowing)) ? (
                      <TouchableOpacity
                        onPress={handleMessage}
                        disabled={messageLoading}
                        activeOpacity={0.85}
                        className="flex-1 bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl py-3 flex-row items-center justify-center"
                      >
                        {messageLoading ? (
                          <ActivityIndicator size="small" color="#2563EB" />
                        ) : (
                          <>
                            <Ionicons name="chatbubble-outline" size={15} color="#0F172A" />
                            <Text className="text-xs font-bold text-slate-900 dark:text-slate-50 ml-1.5">
                              Message
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('EditProfile')}
                    className="w-full mt-4 bg-blue-50 dark:bg-[#1E293B] border border-blue-200 dark:border-blue-900 rounded-2xl py-3 items-center"
                  >
                    <Text className="text-xs font-extrabold text-chatpie-primary">
                      Edit Your Profile
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </FadeInView>

          {/* Posts Grid or Private Lock */}
          <View className="bg-white dark:bg-[#111827] rounded-[28px] p-4 border border-gray-100 dark:border-slate-800">
            <View className="flex-row items-center mb-3 px-1">
              <Ionicons name="grid-outline" size={17} color="#2563EB" />
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 ml-1.5">
                Posts
              </Text>
            </View>

            {profile?.isLocked ? (
              <View className="items-center py-10 px-4">
                <View className="w-16 h-16 rounded-full bg-blue-50 dark:bg-[#1E293B] items-center justify-center mb-3">
                  <Ionicons name="lock-closed-outline" size={28} color="#2563EB" />
                </View>
                <Text className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  This account is private
                </Text>
                <Text className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1 max-w-[240px]">
                  Follow @{username} to see their posts and moments.
                </Text>
              </View>
            ) : posts.length === 0 ? (
              <View className="items-center py-10">
                <Ionicons name="camera-outline" size={30} color="#CBD5E1" />
                <Text className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-2">
                  No posts yet
                </Text>
              </View>
            ) : (
              <View className="flex-row flex-wrap" style={{ gap: 2 }}>
                {posts.map((post) => (
                  <TouchableOpacity
                    key={post.id}
                    activeOpacity={0.85}
                    onPress={() => setSelectedPost(post)}
                    style={{ width: tileSize, height: tileSize }}
                    className="relative rounded-lg overflow-hidden"
                  >
                    <Image
                      source={{ uri: post.image }}
                      style={{ width: '100%', height: '100%', backgroundColor: '#F1F5F9' }}
                      resizeMode="cover"
                    />
                    <View className="absolute bottom-1.5 left-1.5 flex-row items-center bg-black/55 px-1.5 py-0.5 rounded-full">
                      <Ionicons name="eye-outline" size={10} color="#FFFFFF" />
                      <Text className="text-white text-[9px] font-bold ml-0.5">
                        {post.viewsCount || 0}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Post Preview Modal */}
      <Modal
        visible={Boolean(selectedPost)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPost(null)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/75 items-center justify-center px-5"
          activeOpacity={1}
          onPress={() => setSelectedPost(null)}
        >
          {selectedPost ? (
            <View className="bg-white dark:bg-[#111827] rounded-3xl overflow-hidden w-full max-w-sm">
              <Image
                source={{ uri: selectedPost.image }}
                style={{ width: '100%', height: 320 }}
                resizeMode="cover"
              />
              <View className="p-4">
                {selectedPost.caption ? (
                  <Text className="text-sm text-slate-800 dark:text-slate-100 mb-2">
                    {selectedPost.caption}
                  </Text>
                ) : null}
                <View className="flex-row items-center gap-2">
                  <View className="flex-row items-center bg-blue-50 dark:bg-[#1E293B] px-3 py-1 rounded-full">
                    <Ionicons name="heart" size={13} color="#2563EB" />
                    <Text className="text-xs font-bold text-chatpie-primary ml-1">
                      {selectedPost.likes || 0}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-slate-100 dark:bg-[#1E293B] px-3 py-1 rounded-full">
                    <Ionicons name="eye-outline" size={13} color="#475569" />
                    <Text className="text-xs font-bold text-slate-700 dark:text-slate-200 ml-1">
                      {selectedPost.viewsCount || 0} views
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </TouchableOpacity>
      </Modal>
      {/* Full-Screen Profile Photo Viewer Modal */}
      <Modal
        visible={avatarViewerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAvatarViewerOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setAvatarViewerOpen(false)}
          className="flex-1 bg-black/90 items-center justify-center p-6"
        >
          <TouchableOpacity
            onPress={() => setAvatarViewerOpen(false)}
            className="absolute top-12 right-6 w-10 h-10 rounded-full bg-white/15 items-center justify-center"
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <LinearGradient
            colors={['#2563EB', '#0EA5E9', '#38BDF8']}
            style={{
              width: 276,
              height: 276,
              borderRadius: 138,
              padding: 4,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Image
              source={{ uri: profile?.avatar }}
              style={{
                width: 268,
                height: 268,
                borderRadius: 134,
                backgroundColor: '#0F172A',
              }}
              resizeMode="cover"
            />
          </LinearGradient>

          <Text className="text-white text-lg font-extrabold mt-5">
            {displayName}
          </Text>
          {username ? (
            <Text className="text-white/70 text-sm font-medium mt-0.5">
              @{username}
            </Text>
          ) : null}
        </TouchableOpacity>
      </Modal>
      <ConnectionsModal
        visible={connectionsModal.visible}
        initialTab={connectionsModal.tab}
        targetUserId={profile?.userId || userId || ''}
        username={username}
        onClose={() =>
          setConnectionsModal((prev) => ({ ...prev, visible: false }))
        }
        onSelectUser={(targetId) =>
          navigation.push('UserProfile', { userId: targetId })
        }
      />
    </SafeAreaView>
  );
}
