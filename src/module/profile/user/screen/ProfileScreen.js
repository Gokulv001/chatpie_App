import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Switch,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import Avatar from '../../../../components/Avatar';
import ConnectionsModal from '../components/ConnectionsModal';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { FadeInView } from '../../../../components/Motion';
import {
  ProfileGridSkeleton,
  ProfileSkeleton,
  UserListSkeleton,
} from '../../../../components/Skeleton';
import { getProfileApi, logoutApi } from '../api/profileApi';
import {
  deletePostApi,
  fetchFeedApi,
  fetchPostInsightsApi,
  updatePostApi,
} from '../../../home/feed/api/feedApi';
import { useAppTheme } from '../../../../utils/theme';

const computeLocalCompletion = (profile) => {
  const checks = [
    { key: 'fullName', label: 'Full name', done: Boolean(profile?.fullName?.trim() || profile?.name?.trim()) },
    { key: 'username', label: 'Username', done: Boolean(profile?.username?.trim()) },
    { key: 'avatar', label: 'Profile photo', done: Boolean(profile?.avatar?.trim()) },
    { key: 'bio', label: 'Bio', done: Boolean(profile?.bio?.trim()) },
    { key: 'website', label: 'Website', done: Boolean(profile?.website?.trim()) },
  ];
  const completed = checks.filter((c) => c.done);
  const missing = checks.filter((c) => !c.done);
  return {
    percentage: Math.round((completed.length / checks.length) * 100),
    completedCount: completed.length,
    totalCount: checks.length,
    missingFields: missing.map((m) => ({ key: m.key, label: m.label })),
  };
};

export default function ProfileScreen({ navigation, user, onSignOut }) {
  const { isDark, colors } = useAppTheme();
  const [profile, setProfile] = useState(user || null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const [connectionLost, setConnectionLost] = useState(false);
  const [activeTab, setActiveTab] = useState('posts');
  const [myPosts, setMyPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [selectedPost, setSelectedPost] = useState(null);
  const [modalMode, setModalMode] = useState('view'); // 'view' | 'edit' | 'insights' | 'confirmDelete'
  const [editCaption, setEditCaption] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editAllowComments, setEditAllowComments] = useState(true);
  const [editHideLikes, setEditHideLikes] = useState(false);
  const [editHideShares, setEditHideShares] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [insights, setInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsTab, setInsightsTab] = useState('likes'); // 'likes' | 'comments' | 'shares' | 'downloads'
  const [avatarViewerOpen, setAvatarViewerOpen] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState({
    visible: false,
    tab: 'followers',
  });
  const [toast, setToast] = useState(null);

  const openPostModal = (post) => {
    setSelectedPost(post);
    setModalMode('view');
    setInsights(null);
    setInsightsTab('likes');
    setEditCaption(post.caption || '');
    setEditLocation(post.location || '');
    setEditAllowComments(post.allowComments !== false);
    setEditHideLikes(Boolean(post.hideLikes));
    setEditHideShares(Boolean(post.hideShares));
  };

  const closePostModal = () => {
    setSelectedPost(null);
    setModalMode('view');
    setInsights(null);
  };

  const handleOpenInsights = async () => {
    if (!selectedPost) return;
    setModalMode('insights');
    setLoadingInsights(true);
    try {
      const data = await fetchPostInsightsApi(selectedPost.id || selectedPost.postId);
      setInsights(
        data || {
          likedBy: [],
          commentedBy: [],
          sharedBy: [],
          downloadedBy: [],
          viewsCount: selectedPost.viewsCount || 0,
        }
      );
    } catch (err) {
      showToast(err.message || 'Could not load insights.', 'error');
      setModalMode('view');
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleSavePostEdit = async () => {
    if (!selectedPost) return;
    const postId = selectedPost.id || selectedPost.postId;
    setSavingPost(true);
    try {
      const res = await updatePostApi(postId, {
        caption: editCaption,
        location: editLocation,
        allowComments: editAllowComments,
        hideLikes: editHideLikes,
        hideShares: editHideShares,
      });
      const updated = res?.post || {
        ...selectedPost,
        caption: editCaption.trim(),
        location: editLocation.trim(),
        allowComments: editAllowComments,
        hideLikes: editHideLikes,
        hideShares: editHideShares,
      };
      setSelectedPost(updated);
      setMyPosts((prev) =>
        prev.map((p) => ((p.id || p.postId) === postId ? { ...p, ...updated } : p))
      );
      setSavedPosts((prev) =>
        prev.map((p) => ((p.id || p.postId) === postId ? { ...p, ...updated } : p))
      );
      setModalMode('view');
      showToast('Post updated!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update post.', 'error');
    } finally {
      setSavingPost(false);
    }
  };

  const handleConfirmDeletePost = async () => {
    if (!selectedPost) return;
    const postId = selectedPost.id || selectedPost.postId;
    setDeletingPost(true);
    try {
      await deletePostApi(postId);
      setMyPosts((prev) => prev.filter((p) => (p.id || p.postId) !== postId));
      setSavedPosts((prev) => prev.filter((p) => (p.id || p.postId) !== postId));
      setProfile((prev) =>
        prev ? { ...prev, postsCount: Math.max(0, (prev.postsCount || 1) - 1) } : prev
      );
      closePostModal();
      showToast('Post deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete post.', 'error');
    } finally {
      setDeletingPost(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const fetchRealProfile = useCallback(async () => {
    setError('');
    setConnectionLost(false);
    try {
      const [profileRes, mineRes, savedRes] = await Promise.all([
        getProfileApi(),
        fetchFeedApi({ scope: 'mine' }).catch(() => ({ posts: [] })),
        fetchFeedApi({ scope: 'saved' }).catch(() => ({ posts: [] })),
      ]);
      if (profileRes?.success && profileRes?.user) {
        setProfile(profileRes.user);
      }
      setMyPosts(Array.isArray(mineRes?.posts) ? mineRes.posts : []);
      setSavedPosts(Array.isArray(savedRes?.posts) ? savedRes.posts : []);
    } catch (err) {
      if (err.isConnectionLost) {
        setConnectionLost(true);
      } else {
        setError(err.message || 'Connection lost. Please try again.');
      }
    } finally {
      setLoading(false);
      setLoadingPosts(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchRealProfile();
    }, [fetchRealProfile])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchRealProfile();
  };

  const handleLogoutPress = async () => {
    setLoggingOut(true);
    try {
      await onSignOut?.();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleShareProfile = () => {
    const handle = profile?.username ? `@${profile.username}` : 'ChatPie profile';
    if (Platform.OS === 'web' && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(handle).catch(() => {});
    }
    showToast(`Copied ${handle}`, 'success');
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
            fetchRealProfile();
          }}
        />
      </SafeAreaView>
    );
  }

  const displayName = profile?.fullName || profile?.name || 'User';
  const username = profile?.username || '';
  const initial = (displayName || username || 'U').slice(0, 1).toUpperCase();
  const completion =
    profile?.profileCompletion || computeLocalCompletion(profile);
  const showCompletionCard = completion.percentage < 100;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />
      {/* Modern Top Header */}
      <View style={{ backgroundColor: colors.headerBg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.cardAlt,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 999,
              paddingLeft: 6,
              paddingRight: 12,
              paddingVertical: 4,
            }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: colors.soft,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 6,
              }}
            >
              <Ionicons name="at" size={14} color={colors.primary} />
            </View>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
              {username}
            </Text>
            {profile?.verified ? <VerifiedBadge size={14} /> : null}
            {profile?.authProvider === 'google' ? (
              <View style={{ marginLeft: 6, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="logo-google" size={10} color="#DB4437" />
              </View>
            ) : null}
          </View>

          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateTab')}
              style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="add" size={22} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="settings-outline" size={19} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleLogoutPress}
              disabled={loggingOut}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(239,68,68,0.35)' : '#FECACA',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
              }}
            >
              {loggingOut ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <>
                  <Ionicons name="log-out-outline" size={16} color="#EF4444" />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#EF4444', marginLeft: 4 }}>
                    Logout
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#2563EB"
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
          {error ? (
            <View className="bg-red-50 dark:bg-red-950/40 border border-red-200 rounded-2xl px-4 py-3 flex-row items-center">
              <Ionicons name="alert-circle" size={18} color="#EF4444" />
              <Text className="text-red-600 text-xs ml-2 flex-1">{error}</Text>
            </View>
          ) : null}

          {/* Sleek Modern Profile Header Card (Instagram-style horizontal layout) */}
          <FadeInView delay={40} distance={14}>
            <View
              style={{
                backgroundColor: colors.card,
                borderRadius: 28,
                padding: 20,
                borderWidth: 1,
                borderColor: colors.border,
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isDark ? 0.3 : 0.05,
                shadowRadius: 16,
                elevation: 3,
              }}
            >
              {/* Avatar + 3 Stats Row */}
              <View className="flex-row items-center">
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => profile?.avatar && setAvatarViewerOpen(true)}
                  style={{ position: 'relative' }}
                >
                  <LinearGradient
                    colors={['#2563EB', '#0EA5E9', '#38BDF8']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 88,
                      height: 88,
                      borderRadius: 44,
                      padding: 3,
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        borderRadius: 42,
                        backgroundColor: '#FFFFFF',
                        padding: 2.5,
                      }}
                    >
                      {profile?.avatar ? (
                        <Image
                          source={{ uri: profile.avatar }}
                          style={{
                            width: '100%',
                            height: '100%',
                            borderRadius: 40,
                            backgroundColor: '#F3F4F6',
                          }}
                        />
                      ) : (
                        <LinearGradient
                          colors={['#2563EB', '#1D4ED8']}
                          style={{
                            width: '100%',
                            height: '100%',
                            borderRadius: 40,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text className="text-white text-2xl font-extrabold">
                            {initial}
                          </Text>
                        </LinearGradient>
                      )}
                    </View>
                  </LinearGradient>
                  <View
                    style={{
                      position: 'absolute',
                      bottom: 4,
                      right: 4,
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: '#10B981',
                    borderWidth: 2.5,
                    borderColor: '#FFFFFF',
                  }}
                />
                </TouchableOpacity>

                <View className="flex-1 flex-row justify-around ml-3">
                  <View className="items-center">
                    <Text className="text-xl font-black text-slate-900 dark:text-slate-50">
                      {myPosts.length || profile?.postsCount || 0}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Posts
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() =>
                      setConnectionsModal({ visible: true, tab: 'followers' })
                    }
                    className="items-center"
                  >
                    <Text className="text-xl font-black text-slate-900 dark:text-slate-50">
                      {(profile?.followers ?? 0).toLocaleString()}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Followers
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() =>
                      setConnectionsModal({ visible: true, tab: 'following' })
                    }
                    className="items-center"
                  >
                    <Text className="text-xl font-black text-slate-900 dark:text-slate-50">
                      {(profile?.following ?? 0).toLocaleString()}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Following
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Name, Bio & Website */}
              <View className="mt-4">
                <View className="flex-row items-center">
                  <Text className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                    {displayName}
                  </Text>
                  {profile?.verified ? <VerifiedBadge size={16} /> : null}
                </View>

                {profile?.bio ? (
                  <Text className="text-sm text-slate-600 dark:text-slate-300 leading-5 mt-1">
                    {profile.bio}
                  </Text>
                ) : (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('EditProfile')}
                    className="mt-1.5 self-start flex-row items-center bg-blue-50 dark:bg-[#1E293B] px-3 py-1 rounded-full"
                  >
                    <Ionicons name="add-circle-outline" size={14} color="#2563EB" />
                    <Text className="text-xs font-bold text-chatpie-primary ml-1">
                      Add a bio
                    </Text>
                  </TouchableOpacity>
                )}

                {profile?.website && profile.website.trim().toLowerCase() !== 'no' ? (
                  <View className="self-start flex-row items-center bg-blue-50/80 border border-blue-100 dark:border-slate-700 px-3 py-1 rounded-full mt-2">
                    <Ionicons name="link-outline" size={13} color="#2563EB" />
                    <Text className="text-xs font-semibold text-chatpie-primary ml-1">
                      {profile.website}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Creator Reach Summary Strip (shown when user has posts) */}
              {myPosts.length > 0 ? (
                <View className="flex-row gap-2 mt-4">
                  <View className="flex-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-100 dark:border-slate-800 rounded-2xl px-3 py-2 flex-row items-center justify-center">
                    <Ionicons name="heart" size={14} color="#EF4444" />
                    <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50 ml-1.5">
                      {myPosts.reduce((s, p) => s + (p.likes || 0), 0)}
                    </Text>
                    <Text className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
                      Likes
                    </Text>
                  </View>
                  <View className="flex-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-100 dark:border-slate-800 rounded-2xl px-3 py-2 flex-row items-center justify-center">
                    <Ionicons name="eye" size={14} color="#2563EB" />
                    <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50 ml-1.5">
                      {myPosts.reduce((s, p) => s + (p.viewsCount || 0), 0)}
                    </Text>
                    <Text className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
                      Views
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Action Buttons */}
              <View className="flex-row gap-2.5 mt-4">
                <TouchableOpacity
                  onPress={() => navigation.navigate('EditProfile')}
                  activeOpacity={0.85}
                  className="flex-1 overflow-hidden rounded-2xl"
                >
                  <LinearGradient
                    colors={['#2563EB', '#0EA5E9']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{
                      paddingVertical: 11,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 16,
                      flexDirection: 'row',
                    }}
                  >
                    <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                    <Text className="text-xs font-extrabold text-white ml-1.5">
                      Edit Profile
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleShareProfile}
                  activeOpacity={0.85}
                  className="flex-1 bg-gray-100 dark:bg-[#1E293B] rounded-2xl py-3 flex-row items-center justify-center border border-gray-200/70 dark:border-slate-800"
                >
                  <Ionicons name="share-social-outline" size={16} color="#111827" />
                  <Text className="text-xs font-bold text-gray-900 dark:text-slate-50 ml-1.5">
                    Share Profile
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </FadeInView>

          {/* Complete Your Profile Card (shown when < 100%) */}
          {showCompletionCard && (
            <TouchableOpacity
              onPress={() => navigation.navigate('EditProfile')}
              activeOpacity={0.88}
              className="bg-white dark:bg-[#111827] rounded-[24px] p-4 border border-blue-200/70 dark:border-blue-900"
              style={{
                shadowColor: '#2563EB',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.06,
                shadowRadius: 12,
                elevation: 2,
              }}
            >
              <View className="flex-row items-center justify-between mb-2.5">
                <View className="flex-row items-center">
                  <View className="w-8 h-8 rounded-xl bg-chatpie-soft items-center justify-center mr-2.5">
                    <Ionicons name="sparkles" size={16} color="#2563EB" />
                  </View>
                  <View>
                    <Text className="text-sm font-extrabold text-gray-900 dark:text-slate-50">
                      Complete your profile
                    </Text>
                    <Text className="text-[11px] text-gray-500 dark:text-slate-400">
                      {completion.completedCount} of {completion.totalCount} details added
                    </Text>
                  </View>
                </View>

                <LinearGradient
                  colors={['#2563EB', '#1D4ED8']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 99,
                  }}
                >
                  <Text className="text-xs font-extrabold text-white">
                    {completion.percentage}%
                  </Text>
                </LinearGradient>
              </View>

              <View className="h-2.5 bg-gray-100 dark:bg-[#1E293B] rounded-full overflow-hidden mb-3">
                <LinearGradient
                  colors={['#2563EB', '#0EA5E9', '#1D4ED8']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    height: '100%',
                    width: `${completion.percentage}%`,
                    borderRadius: 99,
                  }}
                />
              </View>

              <View className="flex-row flex-wrap gap-2">
                {completion.missingFields.map((field) => (
                  <View
                    key={field.key}
                    className="flex-row items-center bg-chatpie-soft border border-blue-200 dark:border-blue-900 rounded-full px-3 py-1"
                  >
                    <Ionicons name="add" size={12} color="#2563EB" />
                    <Text className="text-[11px] font-bold text-chatpie-primary ml-1">
                      Add {field.label.toLowerCase()}
                    </Text>
                  </View>
                ))}
              </View>
            </TouchableOpacity>
          )}

          {/* Segmented Posts / Saved Card */}
          <View
            className="bg-white dark:bg-[#111827] rounded-[28px] p-4 border border-gray-100 dark:border-slate-800"
            style={{
              shadowColor: '#111827',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.05,
              shadowRadius: 16,
              elevation: 3,
            }}
          >
            <View className="flex-row bg-gray-100 dark:bg-[#1E293B] rounded-2xl p-1 mb-4">
              <TouchableOpacity
                onPress={() => setActiveTab('posts')}
                className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
                  activeTab === 'posts' ? 'bg-white dark:bg-[#111827]' : ''
                }`}
              >
                <Ionicons
                  name="grid-outline"
                  size={17}
                  color={activeTab === 'posts' ? '#2563EB' : '#6B7280'}
                />
                <Text
                  className={`text-xs font-bold ml-1.5 ${
                    activeTab === 'posts' ? 'text-gray-900 dark:text-slate-50' : 'text-gray-500 dark:text-slate-400'
                  }`}
                >
                  Posts
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setActiveTab('saved')}
                className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
                  activeTab === 'saved' ? 'bg-white dark:bg-[#111827]' : ''
                }`}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={17}
                  color={activeTab === 'saved' ? '#2563EB' : '#6B7280'}
                />
                <Text
                  className={`text-xs font-bold ml-1.5 ${
                    activeTab === 'saved' ? 'text-gray-900 dark:text-slate-50' : 'text-gray-500 dark:text-slate-400'
                  }`}
                >
                  Saved
                </Text>
              </TouchableOpacity>
            </View>

            {/* Real Posts / Saved 3-Column Grid */}
            {loadingPosts ? (
              <ProfileGridSkeleton count={6} />
            ) : (activeTab === 'saved' ? savedPosts : myPosts).length === 0 ? (
              <View className="items-center py-10 px-4">
                <View className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-[#1E293B] items-center justify-center mb-3">
                  <Ionicons
                    name={activeTab === 'saved' ? 'bookmark-outline' : 'camera-outline'}
                    size={30}
                    color="#9CA3AF"
                  />
                </View>
                <Text className="text-base font-extrabold text-gray-800 dark:text-slate-100">
                  {activeTab === 'saved' ? 'No saved posts yet' : 'No posts yet'}
                </Text>
                <Text className="text-xs text-gray-400 text-center mt-1 leading-4 max-w-[240px]">
                  {activeTab === 'saved'
                    ? 'Posts you bookmark will appear neatly right here.'
                    : 'Share your first photo or moment with your circle.'}
                </Text>

                {activeTab === 'posts' && (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('CreateTab')}
                    className="mt-4 bg-gray-900 px-5 py-2.5 rounded-full flex-row items-center"
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text className="text-xs font-bold text-white ml-1">
                      Create first post
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View className="flex-row flex-wrap -mx-1">
                {(activeTab === 'saved' ? savedPosts : myPosts).map((post) => (
                  <TouchableOpacity
                    key={post.id || post.postId}
                    activeOpacity={0.85}
                    onPress={() => openPostModal(post)}
                    style={{ width: '33.3333%', padding: 4 }}
                  >
                    <View className="aspect-square rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#1E293B] relative">
                      <Image
                        source={{ uri: post.image }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                      {post.audio?.title ? (
                        <View className="absolute top-1.5 right-1.5 bg-black/55 rounded-full p-1">
                          <Ionicons name="musical-notes" size={10} color="#38BDF8" />
                        </View>
                      ) : null}
                      <View className="absolute bottom-1.5 left-1.5 right-1.5 flex-row items-center justify-between">
                        <View className="bg-black/55 rounded-full px-1.5 py-0.5 flex-row items-center">
                          <Ionicons name="heart" size={9} color="#FCA5A5" />
                          <Text className="text-[9px] font-bold text-white ml-0.5">
                            {post.likes || 0}
                          </Text>
                        </View>
                        <View className="bg-black/55 rounded-full px-1.5 py-0.5 flex-row items-center">
                          <Ionicons name="eye-outline" size={10} color="#FFFFFF" />
                          <Text className="text-[9px] font-bold text-white ml-0.5">
                            {post.viewsCount || 0}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Post Studio Modal (View, Edit, Delete, Insights: Who Liked / Commented / Shared / Downloaded) */}
      <Modal
        visible={Boolean(selectedPost)}
        transparent
        animationType="slide"
        onRequestClose={closePostModal}
      >
        <View className="flex-1 bg-black/75 items-center justify-end sm:justify-center p-0 sm:p-5">
          {selectedPost ? (
            <View className="w-full max-w-[440px] max-h-[90%] bg-white dark:bg-[#111827] rounded-t-3xl sm:rounded-3xl overflow-hidden">
              {/* Modal Top Bar */}
              <View className="flex-row items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-slate-800">
                {modalMode !== 'view' ? (
                  <TouchableOpacity
                    onPress={() => setModalMode('view')}
                    className="flex-row items-center"
                  >
                    <Ionicons name="arrow-back" size={19} color="#0F172A" />
                    <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50 ml-1">
                      Back
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                    Post Details
                  </Text>
                )}

                <Text className="text-xs font-bold text-chatpie-primary">
                  {modalMode === 'edit'
                    ? 'Edit Post'
                    : modalMode === 'insights'
                    ? 'Post Activity'
                    : modalMode === 'confirmDelete'
                    ? 'Delete Post'
                    : ''}
                </Text>

                <TouchableOpacity
                  onPress={closePostModal}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1E293B] items-center justify-center"
                >
                  <Ionicons name="close" size={18} color="#0F172A" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {modalMode === 'view' && (
                  <View>
                    <View className="relative bg-slate-100 dark:bg-[#1E293B]">
                      <Image
                        source={{ uri: selectedPost.image }}
                        style={{ width: '100%', aspectRatio: 1 }}
                        resizeMode="cover"
                      />
                      {selectedPost.location ? (
                        <View className="absolute top-3 left-3 bg-black/55 rounded-full px-2.5 py-1 flex-row items-center">
                          <Ionicons name="location" size={11} color="#FFFFFF" />
                          <Text className="text-[11px] font-bold text-white ml-1">
                            {selectedPost.location}
                          </Text>
                        </View>
                      ) : null}
                      {selectedPost.audio?.title ? (
                        <View className="absolute bottom-3 left-3 bg-black/60 rounded-full px-3 py-1 flex-row items-center max-w-[85%]">
                          <Ionicons name="musical-notes" size={12} color="#38BDF8" />
                          <Text
                            numberOfLines={1}
                            className="text-[11px] font-bold text-white ml-1.5"
                          >
                            {selectedPost.audio.title}
                            {selectedPost.audio.artist
                              ? ` · ${selectedPost.audio.artist}`
                              : ''}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View className="p-4">
                      {selectedPost.caption ? (
                        <Text className="text-sm text-slate-900 dark:text-slate-50 leading-5 mb-3">
                          {selectedPost.caption}
                        </Text>
                      ) : null}

                      {/* Stats Strip */}
                      <View className="flex-row gap-2 mb-4">
                        <View className="flex-1 bg-slate-50 dark:bg-[#1E293B] rounded-2xl py-2.5 items-center border border-slate-100 dark:border-slate-800">
                          <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                            {selectedPost.likes ?? 0}
                          </Text>
                          <Text className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Likes
                          </Text>
                        </View>
                        <View className="flex-1 bg-slate-50 dark:bg-[#1E293B] rounded-2xl py-2.5 items-center border border-slate-100 dark:border-slate-800">
                          <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                            {(selectedPost.comments || []).length}
                          </Text>
                          <Text className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Comments
                          </Text>
                        </View>
                        <View className="flex-1 bg-slate-50 dark:bg-[#1E293B] rounded-2xl py-2.5 items-center border border-slate-100 dark:border-slate-800">
                          <Text className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                            {selectedPost.viewsCount ?? 0}
                          </Text>
                          <Text className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Views
                          </Text>
                        </View>
                      </View>

                      {/* Owner Action Dock: Insights / Edit / Delete */}
                      {activeTab === 'posts' && (
                        <View className="flex-row gap-2">
                          <TouchableOpacity
                            onPress={handleOpenInsights}
                            activeOpacity={0.85}
                            className="flex-1 bg-blue-50 dark:bg-[#1E293B] border border-blue-200 dark:border-blue-900 rounded-2xl py-3 flex-row items-center justify-center"
                          >
                            <Ionicons name="analytics-outline" size={16} color="#2563EB" />
                            <Text className="text-xs font-extrabold text-chatpie-primary ml-1.5">
                              Insights
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => setModalMode('edit')}
                            activeOpacity={0.85}
                            className="flex-1 bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl py-3 flex-row items-center justify-center"
                          >
                            <Ionicons name="create-outline" size={16} color="#0F172A" />
                            <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-50 ml-1.5">
                              Edit
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => setModalMode('confirmDelete')}
                            activeOpacity={0.85}
                            className="w-12 bg-red-50 dark:bg-red-950/40 border border-red-200 rounded-2xl py-3 items-center justify-center"
                          >
                            <Ionicons name="trash-outline" size={17} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {modalMode === 'edit' && (
                  <View className="p-4 gap-3.5">
                    <View>
                      <Text className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                        Caption
                      </Text>
                      <TextInput
                        className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-50"
                        value={editCaption}
                        onChangeText={setEditCaption}
                        multiline
                        numberOfLines={3}
                        placeholder="Write a caption..."
                        placeholderTextColor="#94A3B8"
                        style={{ outlineStyle: 'none', minHeight: 74, textAlignVertical: 'top' }}
                      />
                    </View>

                    <View>
                      <Text className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                        Location
                      </Text>
                      <TextInput
                        className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-50"
                        value={editLocation}
                        onChangeText={setEditLocation}
                        placeholder="Add location..."
                        placeholderTextColor="#94A3B8"
                        style={{ outlineStyle: 'none' }}
                      />
                    </View>

                    <View className="flex-row items-center justify-between py-1">
                      <Text className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        Hide like count
                      </Text>
                      <Switch
                        value={editHideLikes}
                        onValueChange={setEditHideLikes}
                        trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                      />
                    </View>

                    <View className="flex-row items-center justify-between py-1">
                      <Text className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        Turn off commenting
                      </Text>
                      <Switch
                        value={!editAllowComments}
                        onValueChange={(off) => setEditAllowComments(!off)}
                        trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                      />
                    </View>

                    <View className="flex-row items-center justify-between py-1">
                      <Text className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        Hide share &amp; view count
                      </Text>
                      <Switch
                        value={editHideShares}
                        onValueChange={setEditHideShares}
                        trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                      />
                    </View>

                    <TouchableOpacity
                      onPress={handleSavePostEdit}
                      disabled={savingPost}
                      activeOpacity={0.86}
                      className="mt-2 rounded-full overflow-hidden"
                    >
                      <LinearGradient
                        colors={['#2563EB', '#0EA5E9']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{
                          paddingVertical: 13,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {savingPost ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text className="text-white text-sm font-extrabold">
                            Save Changes
                          </Text>
                        )}
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                )}

                {modalMode === 'confirmDelete' && (
                  <View className="p-6 items-center">
                    <View className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/40 items-center justify-center mb-3">
                      <Ionicons name="trash-outline" size={26} color="#EF4444" />
                    </View>
                    <Text className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                      Delete this post?
                    </Text>
                    <Text className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1 max-w-[260px]">
                      This action cannot be undone. All likes, comments, and insights will be removed.
                    </Text>

                    <View className="flex-row gap-2.5 w-full mt-5">
                      <TouchableOpacity
                        onPress={() => setModalMode('view')}
                        className="flex-1 bg-slate-100 dark:bg-[#1E293B] rounded-full py-3 items-center"
                      >
                        <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Cancel
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleConfirmDeletePost}
                        disabled={deletingPost}
                        className="flex-1 bg-red-500 rounded-full py-3 items-center"
                      >
                        {deletingPost ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text className="text-xs font-extrabold text-white">
                            Delete Post
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {modalMode === 'insights' && (
                  <View className="p-4">
                    {/* 4 Equal-Width Activity Tabs (all visible, zero clipping) */}
                    <View className="flex-row gap-1.5 mb-4">
                      {[
                        {
                          key: 'likes',
                          label: 'Likes',
                          count: insights?.likedBy?.length ?? 0,
                          icon: 'heart',
                        },
                        {
                          key: 'comments',
                          label: 'Comments',
                          count: insights?.commentedBy?.length ?? 0,
                          icon: 'chatbubble',
                        },
                        {
                          key: 'shares',
                          label: 'Shares',
                          count: insights?.sharedBy?.length ?? 0,
                          icon: 'arrow-redo',
                        },
                        {
                          key: 'downloads',
                          label: 'Downloads',
                          count: insights?.downloadedBy?.length ?? 0,
                          icon: 'download',
                        },
                      ].map((t) => {
                        const active = insightsTab === t.key;
                        return (
                          <TouchableOpacity
                            key={t.key}
                            onPress={() => setInsightsTab(t.key)}
                            activeOpacity={0.85}
                            className={`flex-1 items-center justify-center py-2 px-1 rounded-2xl border ${
                              active
                                ? 'bg-chatpie-primary border-chatpie-primary'
                                : 'bg-slate-50 dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <View className="flex-row items-center">
                              <Ionicons
                                name={t.icon}
                                size={12}
                                color={active ? '#FFFFFF' : '#64748B'}
                              />
                              <Text
                                className={`text-xs font-extrabold ml-1 ${
                                  active ? 'text-white' : 'text-slate-900 dark:text-slate-50'
                                }`}
                              >
                                {t.count}
                              </Text>
                            </View>
                            <Text
                              numberOfLines={1}
                              className={`text-[10px] font-bold mt-0.5 ${
                                active ? 'text-white/95' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {t.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {loadingInsights ? (
                      <UserListSkeleton count={4} />
                    ) : (() => {
                      const list =
                        insightsTab === 'likes'
                          ? insights?.likedBy || []
                          : insightsTab === 'comments'
                          ? insights?.commentedBy || []
                          : insightsTab === 'shares'
                          ? insights?.sharedBy || []
                          : insights?.downloadedBy || [];

                      if (list.length === 0) {
                        return (
                          <View className="py-10 items-center">
                            <Ionicons
                              name="people-outline"
                              size={30}
                              color="#CBD5E1"
                            />
                            <Text className="text-xs font-semibold text-slate-400 mt-2">
                              No {insightsTab} yet
                            </Text>
                          </View>
                        );
                      }

                      return list.map((u, idx) => (
                        <TouchableOpacity
                          key={`${u.userId}_${idx}`}
                          onPress={() => {
                            closePostModal();
                            navigation.navigate('UserProfile', {
                              userId: u.userId,
                            });
                          }}
                          className="flex-row items-center py-2.5 border-b border-gray-100 dark:border-slate-800"
                        >
                          <Avatar
                            uri={
                              u.avatar ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                u.name || u.username || 'U'
                              )}&background=2563EB&color=fff`
                            }
                            size={40}
                          />
                          <View className="ml-3 flex-1">
                            <View className="flex-row items-center">
                              <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                                {u.name || u.username}
                              </Text>
                              {u.verified ? <VerifiedBadge size={13} /> : null}
                            </View>
                            {insightsTab === 'comments' ? (
                              <Text className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                {u.text}{' '}
                                <Text className="text-slate-400">
                                  {'\u00B7'} {u.time}
                                </Text>
                              </Text>
                            ) : (
                              <Text className="text-xs text-slate-500 dark:text-slate-400">
                                @{u.username}
                              </Text>
                            )}
                          </View>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color="#CBD5E1"
                          />
                        </TouchableOpacity>
                      ));
                    })()}
                  </View>
                )}
              </ScrollView>
            </View>
          ) : null}
        </View>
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
        targetUserId={profile?.userId || user?.userId || ''}
        username={username}
        onClose={() =>
          setConnectionsModal((prev) => ({ ...prev, visible: false }))
        }
        onSelectUser={(targetId) =>
          navigation.navigate('UserProfile', { userId: targetId })
        }
      />
    </SafeAreaView>
  );
}
