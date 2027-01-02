import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import { UserListSkeleton } from '../../../../components/Skeleton';
import { getUserConnectionsApi } from '../api/profileApi';

/**
 * Instagram-style Followers / Following modal sheet.
 */
export default function ConnectionsModal({
  visible,
  initialTab = 'followers',
  targetUserId = '',
  username = '',
  onClose,
  onSelectUser,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [isLocked, setIsLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, visible]);

  useEffect(() => {
    if (!visible || !targetUserId) return;
    let mounted = true;

    const load = async () => {
      setLoading(true);
      setQuery('');
      try {
        const res = await getUserConnectionsApi(targetUserId);
        if (!mounted) return;
        setIsLocked(Boolean(res?.isLocked));
        setFollowers(Array.isArray(res?.followers) ? res.followers : []);
        setFollowing(Array.isArray(res?.following) ? res.following : []);
      } catch {
        if (!mounted) return;
        setFollowers([]);
        setFollowing([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [targetUserId, visible]);

  const rawList = activeTab === 'followers' ? followers : following;
  const search = query.trim().toLowerCase();
  const list = search
    ? rawList.filter(
        (u) =>
          (u.name || '').toLowerCase().includes(search) ||
          (u.username || '').toLowerCase().includes(search)
      )
    : rawList;

  const getAvatar = (u) =>
    u?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      u?.name || u?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        className="flex-1 bg-black/45"
        activeOpacity={1}
        onPress={onClose}
      />
      <View className="bg-white rounded-t-3xl max-h-[78%] min-h-[52%] px-4 pt-3 pb-6">
        <View className="items-center mb-2.5">
          <View className="w-10 h-1 rounded-full bg-gray-300" />
        </View>

        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-sm font-extrabold text-slate-900">
            @{username || 'user'}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
          >
            <Ionicons name="close" size={18} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* Followers / Following Segmented Tabs */}
        <View className="flex-row bg-slate-100 rounded-2xl p-1 mb-3">
          <TouchableOpacity
            onPress={() => setActiveTab('followers')}
            className={`flex-1 py-2 rounded-xl items-center ${
              activeTab === 'followers' ? 'bg-white' : ''
            }`}
          >
            <Text
              className={`text-xs font-extrabold ${
                activeTab === 'followers'
                  ? 'text-chatpie-primary'
                  : 'text-slate-500'
              }`}
            >
              Followers ({followers.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('following')}
            className={`flex-1 py-2 rounded-xl items-center ${
              activeTab === 'following' ? 'bg-white' : ''
            }`}
          >
            <Text
              className={`text-xs font-extrabold ${
                activeTab === 'following'
                  ? 'text-chatpie-primary'
                  : 'text-slate-500'
              }`}
            >
              Following ({following.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View className="flex-row items-center bg-slate-100 rounded-full px-3.5 h-10 mb-3">
          <Ionicons name="search" size={16} color="#64748B" />
          <TextInput
            className="flex-1 ml-2 text-sm text-slate-900"
            placeholder="Search people..."
            placeholderTextColor="#94A3B8"
            value={query}
            onChangeText={setQuery}
            style={{ outlineStyle: 'none' }}
          />
        </View>

        {loading ? (
          <UserListSkeleton count={5} />
        ) : isLocked ? (
          <View className="py-12 items-center">
            <Ionicons name="lock-closed-outline" size={32} color="#94A3B8" />
            <Text className="text-sm font-bold text-slate-700 mt-2">
              This account is private
            </Text>
            <Text className="text-xs text-slate-400 mt-1">
              Follow to see their followers and following.
            </Text>
          </View>
        ) : (
          <FlatList
            data={list}
            keyExtractor={(u) => u.userId}
            ListEmptyComponent={
              <View className="py-12 items-center">
                <Ionicons name="people-outline" size={32} color="#CBD5E1" />
                <Text className="text-xs font-semibold text-slate-400 mt-2">
                  No {activeTab} yet
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  onClose?.();
                  onSelectUser?.(item.userId);
                }}
                activeOpacity={0.8}
                className="flex-row items-center py-2.5 border-b border-gray-50"
              >
                <Avatar uri={getAvatar(item)} size={44} />
                <View className="ml-3 flex-1">
                  <View className="flex-row items-center">
                    <Text className="text-sm font-bold text-slate-900">
                      {item.name || item.username}
                    </Text>
                    {item.verified ? <VerifiedBadge size={13} /> : null}
                  </View>
                  <Text className="text-xs text-slate-500">
                    @{item.username}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
              </TouchableOpacity>
            )}
          />
        )}
      </View>
    </Modal>
  );
}
