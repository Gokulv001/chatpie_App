import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { ExploreGridSkeleton } from '../../../../components/Skeleton';
import { fetchExploreApi, recordExplorePostViewApi } from '../api/exploreApi';

export default function ExploreScreen() {
  const { width } = useWindowDimensions();
  const containerWidth = Math.min(width, 900);
  const columns = width >= 768 ? 4 : 3;
  const tileSize = Math.floor((containerWidth - (columns - 1) * 2) / columns);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'error') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadExplore = useCallback(async (q = query) => {
    try {
      setConnectionLost(false);
      const res = await fetchExploreApi(q);
      setItems(res.items);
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
  }, [query]);

  useFocusEffect(
    useCallback(() => {
      loadExplore(query);
    }, [loadExplore, query])
  );

  const handleSearchChange = (text) => {
    setQuery(text);
    loadExplore(text);
  };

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

  const getAvatar = (user) =>
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.name || user?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Search Bar */}
      <View
        style={{ width: '100%', maxWidth: 900, alignSelf: 'center' }}
        className="px-4 py-3"
      >
        <View className="flex-row items-center bg-gray-100 rounded-2xl px-3.5 h-11">
          <Ionicons name="search" size={18} color="#6B7280" />
          <TextInput
            className="flex-1 ml-2.5 text-sm text-gray-900"
            placeholder="Search public posts, users, places..."
            placeholderTextColor="#9CA3AF"
            value={query}
            onChangeText={handleSearchChange}
            style={{ outlineStyle: 'none' }}
          />
          {query ? (
            <TouchableOpacity onPress={() => handleSearchChange('')}>
              <Ionicons name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* 3-Column Public Posts Grid (Instagram style) */}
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
          <View
            style={{
              width: '100%',
              maxWidth: 900,
              alignSelf: 'center',
              gap: 2,
            }}
            className="flex-row flex-wrap"
          >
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
                  style={{ width: '100%', height: '100%', backgroundColor: '#F3F4F6' }}
                  resizeMode="cover"
                />
                {/* Views count badge like Instagram */}
                <View className="absolute bottom-2 left-2 flex-row items-center bg-black/55 px-2 py-0.5 rounded-full">
                  <Ionicons name="eye-outline" size={11} color="#FFFFFF" />
                  <Text className="text-white text-[10px] font-bold ml-1">
                    {item.viewsCount || 0}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View className="items-center justify-center py-20 px-6">
            <Ionicons name="globe-outline" size={42} color="#D1D5DB" />
            <Text className="text-gray-700 font-bold text-sm mt-3">
              No public posts found
            </Text>
            <Text className="text-gray-400 text-xs mt-1 text-center">
              {query
                ? `No public results for "${query}".`
                : 'Posts from public accounts will appear here automatically.'}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Quick Preview Modal with Author + Views + Likes */}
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
            <View className="bg-white rounded-3xl overflow-hidden w-full max-w-sm">
              <View className="flex-row items-center justify-between px-4 py-3">
                <View className="flex-row items-center">
                  <Avatar uri={getAvatar(selectedItem.user)} size={34} />
                  <View className="ml-2.5">
                    <Text className="text-sm font-bold text-gray-900">
                      {selectedItem.user?.name || selectedItem.user?.username}
                    </Text>
                    <Text className="text-[11px] text-gray-400">
                      @{selectedItem.user?.username}
                      {selectedItem.location ? ` Â· ${selectedItem.location}` : ''}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setSelectedItem(null)}>
                  <Ionicons name="close" size={22} color="#374151" />
                </TouchableOpacity>
              </View>
              <Image
                source={{ uri: selectedItem.image }}
                style={{ width: '100%', height: 320 }}
                resizeMode="cover"
              />
              <View className="px-4 py-3">
                {selectedItem.caption ? (
                  <Text numberOfLines={2} className="text-sm text-gray-800 mb-2.5">
                    {selectedItem.caption}
                  </Text>
                ) : null}
                <View className="flex-row items-center gap-2.5">
                  <View className="flex-row items-center bg-chatpie-soft px-3 py-1 rounded-full">
                    <Ionicons name="heart" size={14} color="#2563EB" />
                    <Text className="ml-1 text-xs font-bold text-chatpie-primary">
                      {selectedItem.likes || 0}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-gray-100 px-3 py-1 rounded-full">
                    <Ionicons name="eye-outline" size={14} color="#4B5563" />
                    <Text className="ml-1 text-xs font-bold text-gray-700">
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
