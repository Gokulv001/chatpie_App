import React from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function StoriesBar({
  stories = [],
  user,
  addingStory = false,
  onPressStory,
  onAddStory,
}) {
  const unseenCount = stories.filter((s) => !s.seen && !s.isOwn).length;
  const userAvatar =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.fullName || user?.name || user?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <View className="pt-2 pb-3">
      <View className="flex-row items-center justify-between px-4 mb-2.5">
        <Text className="text-xs font-extrabold uppercase tracking-widest text-gray-500">
          Moments Now
        </Text>
        <Text className="text-xs font-semibold text-chatpie-primary">
          {unseenCount > 0 ? `${unseenCount} new` : 'Following only'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
      >
        {/* Always-present "Add Moment" card for current user */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={onAddStory}
          disabled={addingStory}
          style={{ width: 104, height: 146 }}
          className="rounded-3xl overflow-hidden bg-white border border-gray-200 relative"
        >
          <Image
            source={{ uri: userAvatar }}
            style={{ width: '100%', height: '65%', backgroundColor: '#F3F4F6' }}
            resizeMode="cover"
          />
          <View className="flex-1 bg-white items-center justify-end pb-3 px-2 relative">
            <LinearGradient
              colors={['#2563EB', '#0EA5E9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                position: 'absolute',
                top: -16,
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2.5,
                borderColor: '#FFFFFF',
              }}
            >
              {addingStory ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="add" size={18} color="#FFFFFF" />
              )}
            </LinearGradient>
            <Text numberOfLines={1} className="text-gray-900 text-[11px] font-extrabold">
              Add Moment
            </Text>
          </View>
        </TouchableOpacity>

        {/* Real active stories from you & users you follow */}
        {stories.map((story) => {
          const authorAvatar =
            story.user?.avatar ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(
              story.user?.name || story.user?.username || 'U'
            )}&background=2563EB&color=fff`;

          return (
            <TouchableOpacity
              key={story.id}
              activeOpacity={0.88}
              onPress={() => onPressStory(story)}
              style={{ width: 104, height: 146 }}
              className="rounded-3xl overflow-hidden bg-gray-900 relative"
            >
              <Image
                source={{ uri: story.image }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />

              <LinearGradient
                colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.78)']}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                }}
              />

              {!story.seen && !story.isOwn && (
                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 24,
                    borderWidth: 2.5,
                    borderColor: '#2563EB',
                  }}
                />
              )}

              <View className="absolute top-2.5 left-2.5">
                <Image
                  source={{ uri: authorAvatar }}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    borderWidth: 2,
                    borderColor: story.seen || story.isOwn ? '#FFFFFF' : '#2563EB',
                    backgroundColor: '#E5E7EB',
                  }}
                />
              </View>

              <View className="absolute bottom-2.5 left-2.5 right-2.5">
                <Text numberOfLines={1} className="text-white text-xs font-bold">
                  {story.isOwn ? 'Your Moment' : story.user.username}
                </Text>
                <Text className="text-white/75 text-[10px] font-medium mt-0.5">
                  {story.time}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Helpful empty hint when user hasn't followed anyone with stories yet */}
        {stories.length === 0 && (
          <View
            style={{ height: 146 }}
            className="justify-center px-5 rounded-3xl bg-white border border-dashed border-gray-300"
          >
            <View className="flex-row items-center">
              <Ionicons name="people-outline" size={18} color="#9CA3AF" />
              <Text className="text-xs font-bold text-gray-600 ml-2">
                No active moments
              </Text>
            </View>
            <Text className="text-[11px] text-gray-400 mt-1 max-w-[190px]">
              Stories from people you follow appear here for 24 hours.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
