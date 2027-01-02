import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, View } from 'react-native';
import { useAppTheme } from '../utils/theme';

const TILE_SIZE = (Dimensions.get('window').width - 4) / 3;

export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = 10,
  style,
}) {
  const { colors } = useAppTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.95,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.skeletonBase,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function StorySkeletonRow() {
  return (
    <View className="flex-row px-4 pt-2 pb-4" style={{ gap: 10 }}>
      {[0, 1, 2, 3].map((i) => (
        <SkeletonBox key={i} width={104} height={146} borderRadius={24} />
      ))}
    </View>
  );
}

export function PostCardSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        marginHorizontal: 16,
        marginBottom: 16,
        backgroundColor: colors.card,
        borderRadius: 28,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center flex-1">
          <SkeletonBox width={42} height={42} borderRadius={21} />
          <View className="ml-3" style={{ gap: 6 }}>
            <SkeletonBox width={120} height={13} borderRadius={6} />
            <SkeletonBox width={88} height={10} borderRadius={5} />
          </View>
        </View>
        <SkeletonBox width={36} height={36} borderRadius={14} />
      </View>

      <SkeletonBox width="92%" height={13} borderRadius={6} style={{ marginBottom: 6 }} />
      <SkeletonBox width="64%" height={13} borderRadius={6} style={{ marginBottom: 12 }} />

      <SkeletonBox width="100%" height={240} borderRadius={22} />

      <View className="flex-row items-center justify-between mt-3">
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <SkeletonBox width={62} height={34} borderRadius={99} />
          <SkeletonBox width={54} height={34} borderRadius={99} />
          <SkeletonBox width={54} height={34} borderRadius={99} />
          <SkeletonBox width={34} height={34} borderRadius={99} />
        </View>
        <SkeletonBox width={34} height={34} borderRadius={99} />
      </View>
    </View>
  );
}

export function HomeSkeleton() {
  return (
    <View className="pb-6">
      <PostCardSkeleton />
      <PostCardSkeleton />
    </View>
  );
}

export function ExploreGridSkeleton({ count = 12 }) {
  return (
    <View className="flex-row flex-wrap" style={{ gap: 2 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonBox key={i} width={TILE_SIZE} height={TILE_SIZE} borderRadius={0} />
      ))}
    </View>
  );
}

export function ProfileSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 16, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 520, gap: 14 }}>
        <View style={{ backgroundColor: colors.card, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
          <SkeletonBox width="100%" height={84} borderRadius={0} />
          <View className="px-5 pb-5 -mt-12 items-center">
            <View style={{ backgroundColor: colors.card, padding: 4, borderRadius: 999 }}>
              <SkeletonBox width={90} height={90} borderRadius={45} />
            </View>
            <SkeletonBox width={140} height={18} borderRadius={8} style={{ marginTop: 12 }} />
            <SkeletonBox width={180} height={12} borderRadius={6} style={{ marginTop: 8 }} />

            <View className="flex-row w-full mt-5" style={{ gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} className="flex-1">
                  <SkeletonBox width="100%" height={60} borderRadius={16} />
                </View>
              ))}
            </View>

            <View className="flex-row w-full mt-4" style={{ gap: 10 }}>
              <View className="flex-1">
                <SkeletonBox width="100%" height={42} borderRadius={16} />
              </View>
              <View className="flex-1">
                <SkeletonBox width="100%" height={42} borderRadius={16} />
              </View>
            </View>
          </View>
        </View>

        <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 10 }}>
          <View className="flex-row justify-between items-center">
            <SkeletonBox width={150} height={14} borderRadius={6} />
            <SkeletonBox width={46} height={22} borderRadius={99} />
          </View>
          <SkeletonBox width="100%" height={10} borderRadius={99} />
        </View>

        <View style={{ backgroundColor: colors.card, borderRadius: 28, padding: 16, borderWidth: 1, borderColor: colors.border }}>
          <SkeletonBox width="100%" height={44} borderRadius={16} style={{ marginBottom: 16 }} />
          <SkeletonBox width="100%" height={120} borderRadius={20} />
        </View>
      </View>
    </View>
  );
}

export function SettingsSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View style={{ width: '100%', maxWidth: 520, gap: 16 }}>
      <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center' }}>
        <SkeletonBox width={52} height={52} borderRadius={26} />
        <View className="ml-3.5 flex-1" style={{ gap: 6 }}>
          <SkeletonBox width={120} height={14} borderRadius={6} />
          <SkeletonBox width={170} height={11} borderRadius={5} />
        </View>
      </View>

      {[0, 1].map((group) => (
        <View key={group} style={{ gap: 8 }}>
          <SkeletonBox width={110} height={10} borderRadius={5} style={{ marginLeft: 8 }} />
          <View style={{ backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 16 }}>
            {[0, 1, 2].map((row) => (
              <View key={row} className="flex-row items-center justify-between">
                <View className="flex-row items-center flex-1">
                  <SkeletonBox width={36} height={36} borderRadius={12} />
                  <View className="ml-3" style={{ gap: 6 }}>
                    <SkeletonBox width={130} height={13} borderRadius={6} />
                    <SkeletonBox width={180} height={10} borderRadius={5} />
                  </View>
                </View>
                <SkeletonBox width={44} height={24} borderRadius={99} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function AppLaunchSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
      <SkeletonBox width={68} height={68} borderRadius={20} style={{ marginBottom: 16 }} />
      <SkeletonBox width={120} height={22} borderRadius={8} style={{ marginBottom: 10 }} />
      <SkeletonBox width={190} height={12} borderRadius={6} />
    </View>
  );
}

export function NotificationsSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View style={{ width: '100%', maxWidth: 520, gap: 14 }}>
      {[0, 1].map((group) => (
        <View key={group} style={{ gap: 8 }}>
          <SkeletonBox width={90} height={12} borderRadius={6} style={{ marginLeft: 8 }} />
          <View style={{ backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 16 }}>
            {[0, 1, 2].map((row) => (
              <View key={row} className="flex-row items-center justify-between">
                <View className="flex-row items-center flex-1">
                  <SkeletonBox width={44} height={44} borderRadius={22} />
                  <View className="ml-3 flex-1" style={{ gap: 6 }}>
                    <SkeletonBox width="78%" height={12} borderRadius={6} />
                    <SkeletonBox width="38%" height={10} borderRadius={5} />
                  </View>
                </View>
                <SkeletonBox width={44} height={44} borderRadius={12} style={{ marginLeft: 10 }} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function ChatListSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View className="px-4 pt-3" style={{ gap: 14 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border }}>
          <SkeletonBox width={52} height={52} borderRadius={26} />
          <View className="ml-3 flex-1" style={{ gap: 6 }}>
            <SkeletonBox width="45%" height={13} borderRadius={6} />
            <SkeletonBox width="72%" height={11} borderRadius={5} />
          </View>
          <SkeletonBox width={30} height={10} borderRadius={5} />
        </View>
      ))}
    </View>
  );
}

/**
 * Shimmer skeleton for 1-to-1 chat message bubbles
 */
export function ChatMessagesSkeleton() {
  const rows = [
    { me: false, width: '58%' },
    { me: true, width: '48%' },
    { me: false, width: '70%' },
    { me: true, width: '62%' },
    { me: false, width: '42%' },
    { me: true, width: '55%' },
  ];
  return (
    <View className="flex-1 px-4 pt-4" style={{ gap: 12 }}>
      {rows.map((r, i) => (
        <View
          key={i}
          style={{
            alignSelf: r.me ? 'flex-end' : 'flex-start',
            width: r.width,
          }}
        >
          <SkeletonBox
            width="100%"
            height={i % 3 === 2 ? 56 : 42}
            borderRadius={18}
          />
        </View>
      ))}
    </View>
  );
}

/**
 * Shimmer skeleton for user lists (Followers, Following, New Chat, Insights, Story Viewers)
 */
export function UserListSkeleton({ count = 5 }) {
  return (
    <View className="py-2" style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} className="flex-row items-center py-1.5">
          <SkeletonBox width={42} height={42} borderRadius={21} />
          <View className="ml-3 flex-1" style={{ gap: 6 }}>
            <SkeletonBox width="48%" height={13} borderRadius={6} />
            <SkeletonBox width="32%" height={11} borderRadius={5} />
          </View>
          <SkeletonBox width={22} height={22} borderRadius={11} />
        </View>
      ))}
    </View>
  );
}

/**
 * Shimmer skeleton for 3-column Profile Posts / Saved grid
 */
export function ProfileGridSkeleton({ count = 6 }) {
  return (
    <View className="flex-row flex-wrap -mx-1">
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ width: '33.3333%', padding: 4 }}>
          <View style={{ aspectRatio: 1 }}>
            <SkeletonBox width="100%" height="100%" borderRadius={16} />
          </View>
        </View>
      ))}
    </View>
  );
}
