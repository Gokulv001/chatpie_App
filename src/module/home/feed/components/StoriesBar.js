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
import { useAppTheme } from '../../../../utils/theme';

export default function StoriesBar({
  stories = [],
  user,
  addingStory = false,
  onPressStory,
  onAddStory,
}) {
  const { colors } = useAppTheme();
  const unseenCount = stories.filter((s) => !s.seen && !s.isOwn).length;
  const userAvatar =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.fullName || user?.name || user?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <View className="pt-2 pb-3">
      <View className="flex-row items-center justify-between px-4 mb-2.5">
        <Text
          style={{
            fontSize: 11,
            fontWeight: '800',
            textTransform: 'uppercase',
            letterSpacing: 1.2,
            color: colors.textMuted,
          }}
        >
          Moments Now
        </Text>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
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
          style={{
            width: 104,
            height: 146,
            borderRadius: 24,
            overflow: 'hidden',
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
          }}
          className="relative"
        >
          <Image
            source={{ uri: userAvatar }}
            style={{ width: '100%', height: '65%', backgroundColor: colors.cardAlt }}
            resizeMode="cover"
          />
          <View
            style={{
              flex: 1,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingBottom: 12,
              paddingHorizontal: 8,
            }}
            className="relative"
          >
            <LinearGradient
              colors={[colors.primary, colors.secondary]}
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
                borderColor: colors.card,
              }}
            >
              {addingStory ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="add" size={18} color="#FFFFFF" />
              )}
            </LinearGradient>
            <Text
              numberOfLines={1}
              style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}
            >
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
                    borderColor: colors.primary,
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
            className="justify-center px-5 rounded-3xl bg-white dark:bg-[#111827] border border-dashed border-gray-300"
          >
            <View className="flex-row items-center">
              <Ionicons name="people-outline" size={18} color="#9CA3AF" />
              <Text className="text-xs font-bold text-gray-600 dark:text-slate-300 ml-2">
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
