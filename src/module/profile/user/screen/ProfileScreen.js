import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { FadeInView } from '../../../../components/Motion';
import { ProfileSkeleton } from '../../../../components/Skeleton';
import { getProfileApi, logoutApi } from '../api/profileApi';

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
  const [profile, setProfile] = useState(user || null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const [connectionLost, setConnectionLost] = useState(false);
  const [activeTab, setActiveTab] = useState('posts');
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const fetchRealProfile = useCallback(async () => {
    setError('');
    setConnectionLost(false);
    try {
      const res = await getProfileApi();
      if (res?.success && res?.user) {
        setProfile(res.user);
      }
    } catch (err) {
      if (err.isConnectionLost) {
        setConnectionLost(true);
      } else {
        setError(err.message || 'Connection lost. Please try again.');
      }
    } finally {
      setLoading(false);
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
      await logoutApi();
      showToast('Signed out successfully.', 'success');
      setTimeout(() => onSignOut?.(), 250);
    } catch (err) {
      setLoggingOut(false);
      showToast(err.message || 'Failed to log out.', 'error');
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
      <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
        <ProfileSkeleton />
      </SafeAreaView>
    );
  }

  if (connectionLost && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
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
    <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />
      {/* Modern Top Header */}
      <View className="bg-[#F1F5F9] border-b border-gray-200/70">
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View className="flex-row items-center bg-white border border-gray-200/80 rounded-full pl-1.5 pr-3 py-1">
            <View className="w-6 h-6 rounded-full bg-chatpie-soft items-center justify-center mr-1.5">
              <Ionicons name="at" size={14} color="#2563EB" />
            </View>
            <Text className="text-sm font-extrabold text-gray-900">
              {username}
            </Text>
            {profile?.verified ? <VerifiedBadge size={14} /> : null}
            {profile?.authProvider === 'google' ? (
              <View className="ml-1.5 w-4 h-4 rounded-full bg-gray-100 items-center justify-center">
                <Ionicons name="logo-google" size={10} color="#DB4437" />
              </View>
            ) : null}
          </View>

          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateTab')}
              className="w-9 h-9 rounded-2xl bg-white border border-gray-200/80 items-center justify-center"
            >
              <Ionicons name="add" size={22} color="#111827" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              className="w-9 h-9 rounded-2xl bg-white border border-gray-200/80 items-center justify-center"
            >
              <Ionicons name="settings-outline" size={19} color="#111827" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleLogoutPress}
              disabled={loggingOut}
              className="flex-row items-center bg-red-50 border border-red-200/80 px-3 py-2 rounded-2xl"
            >
              {loggingOut ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <>
                  <Ionicons name="log-out-outline" size={16} color="#EF4444" />
                  <Text className="text-xs font-bold text-red-500 ml-1">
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
            <View className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 flex-row items-center">
              <Ionicons name="alert-circle" size={18} color="#EF4444" />
              <Text className="text-red-600 text-xs ml-2 flex-1">{error}</Text>
            </View>
          ) : null}

          {/* Hero Profile Card */}
          <FadeInView delay={40} distance={14}>
          <View
            className="bg-white rounded-[28px] overflow-hidden border border-gray-100"
            style={{
              shadowColor: '#111827',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.05,
              shadowRadius: 16,
              elevation: 3,
            }}
          >
            <LinearGradient
              colors={['#2563EB', '#0EA5E9', '#1D4ED8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ height: 84, width: '100%' }}
            />

            <View className="px-5 pb-5 -mt-12">
              <View className="items-center">
                <View
                  style={{
                    width: 98,
                    height: 98,
                    borderRadius: 49,
                    backgroundColor: '#FFFFFF',
                    padding: 4,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.12,
                    shadowRadius: 8,
                    elevation: 4,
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
                      colors={['#2563EB', '#1D4ED8']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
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
                </View>

                <Text className="text-xl font-extrabold text-gray-900 mt-3">
                  {displayName}
                </Text>

                {profile?.bio ? (
                  <Text className="text-sm text-gray-600 text-center leading-5 mt-1.5 px-2">
                    {profile.bio}
                  </Text>
                ) : (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('EditProfile')}
                    className="mt-1.5 flex-row items-center bg-chatpie-soft px-3 py-1 rounded-full"
                  >
                    <Ionicons name="add-circle-outline" size={14} color="#2563EB" />
                    <Text className="text-xs font-bold text-chatpie-primary ml-1">
                      Add a bio
                    </Text>
                  </TouchableOpacity>
                )}

                {profile?.website ? (
                  <View className="flex-row items-center bg-gray-100 px-3 py-1 rounded-full mt-2">
                    <Ionicons name="link-outline" size={13} color="#2563EB" />
                    <Text className="text-xs font-semibold text-chatpie-primary ml-1">
                      {profile.website}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* 3-Tile Stats Row */}
              <View className="flex-row gap-2.5 mt-5">
                <View className="flex-1 bg-gray-50 rounded-2xl py-3 items-center border border-gray-100">
                  <Text className="text-lg font-extrabold text-gray-900">
                    {profile?.postsCount ?? 0}
                  </Text>
                  <Text className="text-[11px] font-semibold text-gray-500 mt-0.5">
                    Posts
                  </Text>
                </View>
                <View className="flex-1 bg-gray-50 rounded-2xl py-3 items-center border border-gray-100">
                  <Text className="text-lg font-extrabold text-gray-900">
                    {(profile?.followers ?? 0).toLocaleString()}
                  </Text>
                  <Text className="text-[11px] font-semibold text-gray-500 mt-0.5">
                    Followers
                  </Text>
                </View>
                <View className="flex-1 bg-gray-50 rounded-2xl py-3 items-center border border-gray-100">
                  <Text className="text-lg font-extrabold text-gray-900">
                    {(profile?.following ?? 0).toLocaleString()}
                  </Text>
                  <Text className="text-[11px] font-semibold text-gray-500 mt-0.5">
                    Following
                  </Text>
                </View>
              </View>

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
                  className="flex-1 bg-gray-100 rounded-2xl py-3 flex-row items-center justify-center border border-gray-200/70"
                >
                  <Ionicons name="share-social-outline" size={16} color="#111827" />
                  <Text className="text-xs font-bold text-gray-900 ml-1.5">
                    Share Profile
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
          </FadeInView>

          {/* Complete Your Profile Card (shown when < 100%) */}
          {showCompletionCard && (
            <TouchableOpacity
              onPress={() => navigation.navigate('EditProfile')}
              activeOpacity={0.88}
              className="bg-white rounded-[24px] p-4 border border-blue-200/70"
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
                    <Text className="text-sm font-extrabold text-gray-900">
                      Complete your profile
                    </Text>
                    <Text className="text-[11px] text-gray-500">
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

              <View className="h-2.5 bg-gray-100 rounded-full overflow-hidden mb-3">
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
                    className="flex-row items-center bg-chatpie-soft border border-blue-200 rounded-full px-3 py-1"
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
            className="bg-white rounded-[28px] p-4 border border-gray-100"
            style={{
              shadowColor: '#111827',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.05,
              shadowRadius: 16,
              elevation: 3,
            }}
          >
            <View className="flex-row bg-gray-100 rounded-2xl p-1 mb-4">
              <TouchableOpacity
                onPress={() => setActiveTab('posts')}
                className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
                  activeTab === 'posts' ? 'bg-white' : ''
                }`}
              >
                <Ionicons
                  name="grid-outline"
                  size={17}
                  color={activeTab === 'posts' ? '#2563EB' : '#6B7280'}
                />
                <Text
                  className={`text-xs font-bold ml-1.5 ${
                    activeTab === 'posts' ? 'text-gray-900' : 'text-gray-500'
                  }`}
                >
                  Posts
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setActiveTab('saved')}
                className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
                  activeTab === 'saved' ? 'bg-white' : ''
                }`}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={17}
                  color={activeTab === 'saved' ? '#2563EB' : '#6B7280'}
                />
                <Text
                  className={`text-xs font-bold ml-1.5 ${
                    activeTab === 'saved' ? 'text-gray-900' : 'text-gray-500'
                  }`}
                >
                  Saved
                </Text>
              </TouchableOpacity>
            </View>

            {/* Real Empty State */}
            <View className="items-center py-10 px-4">
              <View className="w-16 h-16 rounded-2xl bg-gray-100 items-center justify-center mb-3">
                <Ionicons
                  name={activeTab === 'saved' ? 'bookmark-outline' : 'camera-outline'}
                  size={30}
                  color="#9CA3AF"
                />
              </View>
              <Text className="text-base font-extrabold text-gray-800">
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
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
