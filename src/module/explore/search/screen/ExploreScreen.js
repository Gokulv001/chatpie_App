import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import VerifiedBadge from '../../../../components/VerifiedBadge';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { ExploreGridSkeleton } from '../../../../components/Skeleton';
import {
  fetchExploreApi,
  recordExplorePostViewApi,
  searchUsersExploreApi,
} from '../api/exploreApi';
import { useAppTheme } from '../../../../utils/theme';

export default function ExploreScreen({ navigation }) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const containerWidth = Math.min(width, 900);
  const columns = width >= 768 ? 4 : 3;
  const tileSize = Math.floor((containerWidth - (columns - 1) * 2) / columns);

  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [matchedUsers, setMatchedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [toast, setToast] = useState(null);

  const debounceRef = useRef(null);
  const requestIdRef = useRef(0);

  const showToast = (message, type = 'error') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadExplore = useCallback(async (q = '') => {
    const reqId = ++requestIdRef.current;
    try {
      setConnectionLost(false);
      const trimmed = String(q || '').trim();
      const [postsRes, usersRes] = await Promise.all([
        fetchExploreApi(trimmed),
        trimmed ? searchUsersExploreApi(trimmed).catch(() => []) : Promise.resolve([]),
      ]);

      if (reqId !== requestIdRef.current) return;
      setItems(postsRes.items);
      setMatchedUsers(usersRes);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      if (err.isConnectionLost) {
        setConnectionLost(true);
      } else {
        showToast(err.message || 'Connection lost. Please try again.', 'error');
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadExplore(query);
    }, [loadExplore, query])
  );

  // Debounced search as user types
  const handleSearchChange = (text) => {
    setQuery(text);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      loadExplore(text);
    }, 300);
  };

  useEffect(() => {
    return () => clearTimeout(debounceRef.current);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadExplore(query);
  };

  const handleOpenPost = async (item) => {
    setSelectedItem(item);
    try {
      const res = await recordExplorePostViewApi(item.id);
      if (typeof res?.viewsCount === 'number') {
        setItems((prev) =>
          prev.map((p) =>
            p.id === item.id ? { ...p, viewsCount: res.viewsCount } : p
          )
        );
        setSelectedItem((prev) =>
          prev && prev.id === item.id
            ? { ...prev, viewsCount: res.viewsCount }
            : prev
        );
      }
    } catch {
      // Non-blocking
    }
  };

  const openUserProfile = (person) => {
    const targetId = person?.userId || person?.id;
    if (!targetId) return;
    setSelectedItem(null);
    navigation?.navigate('UserProfile', {
      userId: targetId,
      previewUser: person,
    });
  };

  const getAvatar = (user) =>
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.name || user?.username || 'U'
    )}&background=2563EB&color=fff`;

  const isSearching = Boolean(query.trim());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Search Bar */}
      <View
        style={{ width: '100%', maxWidth: 900, alignSelf: 'center' }}
        className="px-4 py-3"
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 16,
            paddingHorizontal: 14,
            height: 44,
          }}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={{
              flex: 1,
              marginLeft: 10,
              fontSize: 14,
              color: colors.text,
              outlineStyle: 'none',
            }}
            placeholder="Search username, location, or caption..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={handleSearchChange}
          />
          {query ? (
            <TouchableOpacity onPress={() => handleSearchChange('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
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
      >
        <View style={{ width: '100%', maxWidth: 900, alignSelf: 'center' }}>
          {/* Matching Users Section (shown while searching) */}
          {isSearching && matchedUsers.length > 0 && (
            <View className="px-4 pb-3">
              <Text className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Accounts
              </Text>
              <View
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.border,
                  overflow: 'hidden',
                }}
              >
                {matchedUsers.map((person, idx) => (
                  <TouchableOpacity
                    key={person.id}
                    onPress={() => openUserProfile(person)}
                    activeOpacity={0.75}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderBottomWidth: idx < matchedUsers.length - 1 ? 1 : 0,
                      borderBottomColor: colors.borderSoft,
                    }}
                  >
                    <Avatar uri={getAvatar(person)} size={40} />
                    <View className="ml-3 flex-1">
                      <View className="flex-row items-center">
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                          {person.name}
                        </Text>
                        {person.verified ? <VerifiedBadge size={13} /> : null}
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        @{person.username}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Section label when searching */}
          {isSearching && items.length > 0 && (
            <Text className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-4 pb-2">
              Posts
            </Text>
          )}

          {/* Posts Grid */}
          {loading ? (
            <ExploreGridSkeleton count={12} />
          ) : connectionLost ? (
            <ConnectionLost
              onRetry={() => {
                setLoading(true);
                loadExplore(query);
              }}
            />
          ) : items.length > 0 ? (
            <View className="flex-row flex-wrap" style={{ gap: 2 }}>
              {items.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.85}
                  onPress={() => handleOpenPost(item)}
                  style={{ width: tileSize, height: tileSize }}
                  className="relative"
                >
                  <Image
                    source={{ uri: item.image }}
                    style={{ width: '100%', height: '100%', backgroundColor: '#F1F5F9' }}
                    resizeMode="cover"
                  />

                  {/* Top location badge if present */}
                  {item.location ? (
                    <View className="absolute top-1.5 left-1.5 right-1.5 flex-row">
                      <View className="flex-row items-center bg-black/55 px-2 py-0.5 rounded-full max-w-full">
                        <Ionicons name="location" size={9} color="#FFFFFF" />
                        <Text
                          numberOfLines={1}
                          className="text-white text-[9px] font-bold ml-0.5"
                        >
                          {item.location}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* Bottom username + views count pills */}
                  <View className="absolute bottom-1.5 left-1.5 right-1.5 flex-row items-center justify-between gap-1">
                    <View className="flex-row items-center bg-black/55 px-2 py-0.5 rounded-full flex-shrink">
                      <Text
                        numberOfLines={1}
                        className="text-white text-[9px] font-bold"
                      >
                        @{item.user?.username}
                      </Text>
                    </View>

                    <View className="flex-row items-center bg-black/55 px-1.5 py-0.5 rounded-full">
                      <Ionicons name="eye-outline" size={10} color="#FFFFFF" />
                      <Text className="text-white text-[9px] font-bold ml-0.5">
                        {item.viewsCount || 0}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : matchedUsers.length === 0 ? (
            <View className="items-center justify-center py-20 px-6">
              <Ionicons name="search-outline" size={42} color="#CBD5E1" />
              <Text className="text-slate-700 dark:text-slate-200 font-bold text-sm mt-3">
                {isSearching ? 'No matching users or posts' : 'No public posts found'}
              </Text>
              <Text className="text-slate-400 text-xs mt-1 text-center">
                {isSearching
                  ? `No users, locations, or posts matched "${query}".`
                  : 'Posts from public accounts will appear here automatically.'}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Quick Preview Modal with clickable Author -> UserProfile */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedItem(null)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/75 items-center justify-center px-5"
          activeOpacity={1}
          onPress={() => setSelectedItem(null)}
        >
          {selectedItem ? (
            <View className="bg-white dark:bg-[#111827] rounded-3xl overflow-hidden w-full max-w-sm">
              <View className="flex-row items-center justify-between px-4 py-3">
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => openUserProfile(selectedItem.user)}
                  className="flex-row items-center flex-1 mr-2"
                >
                  <Avatar uri={getAvatar(selectedItem.user)} size={34} />
                  <View className="ml-2.5">
                    <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {selectedItem.user?.name || selectedItem.user?.username}
                    </Text>
                    <Text className="text-[11px] text-slate-400">
                      @{selectedItem.user?.username}
                      {selectedItem.location ? ` · ${selectedItem.location}` : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSelectedItem(null)}>
                  <Ionicons name="close" size={22} color="#334155" />
                </TouchableOpacity>
              </View>
              <Image
                source={{ uri: selectedItem.image }}
                style={{ width: '100%', height: 320 }}
                resizeMode="cover"
              />
              <View className="px-4 py-3">
                {selectedItem.caption ? (
                  <Text numberOfLines={2} className="text-sm text-slate-800 dark:text-slate-100 mb-2.5">
                    {selectedItem.caption}
                  </Text>
                ) : null}
                <View className="flex-row items-center gap-2.5">
                  <View className="flex-row items-center bg-blue-50 dark:bg-[#1E293B] px-3 py-1 rounded-full">
                    <Ionicons name="heart" size={14} color="#2563EB" />
                    <Text className="ml-1 text-xs font-bold text-chatpie-primary">
                      {selectedItem.likes || 0}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-slate-100 dark:bg-[#1E293B] px-3 py-1 rounded-full">
                    <Ionicons name="eye-outline" size={14} color="#475569" />
                    <Text className="ml-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                      {selectedItem.viewsCount || 0} views
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}
