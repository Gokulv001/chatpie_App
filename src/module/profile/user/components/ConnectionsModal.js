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
import { useAppTheme } from '../../../../utils/theme';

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
  const { colors } = useAppTheme();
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
      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          maxHeight: '78%',
          minHeight: '52%',
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 24,
        }}
      >
        <View className="items-center mb-2.5">
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
        </View>

        <View className="flex-row items-center justify-between mb-3">
          <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
            @{username || 'user'}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="close" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Followers / Following Segmented Tabs */}
        <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 16, padding: 4, marginBottom: 12 }}>
          <TouchableOpacity
            onPress={() => setActiveTab('followers')}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 12,
              alignItems: 'center',
              backgroundColor: activeTab === 'followers' ? colors.card : 'transparent',
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '800',
                color: activeTab === 'followers' ? colors.primary : colors.textMuted,
              }}
            >
              Followers ({followers.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('following')}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 12,
              alignItems: 'center',
              backgroundColor: activeTab === 'following' ? colors.card : 'transparent',
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '800',
                color: activeTab === 'following' ? colors.primary : colors.textMuted,
              }}
            >
              Following ({following.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.inputBg,
            borderRadius: 999,
            paddingHorizontal: 14,
            height: 40,
            marginBottom: 12,
          }}
        >
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={{ flex: 1, marginLeft: 8, fontSize: 14, color: colors.text, outlineStyle: 'none' }}
            placeholder="Search people..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        {loading ? (
          <UserListSkeleton count={5} />
        ) : isLocked ? (
          <View className="py-12 items-center">
            <Ionicons name="lock-closed-outline" size={32} color="#94A3B8" />
            <Text className="text-sm font-bold text-slate-700 dark:text-slate-200 mt-2">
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
                    <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {item.name || item.username}
                    </Text>
                    {item.verified ? <VerifiedBadge size={13} /> : null}
                  </View>
                  <Text className="text-xs text-slate-500 dark:text-slate-400">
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
