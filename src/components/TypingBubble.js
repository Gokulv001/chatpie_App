import React, { useEffect, useRef } from 'react';
import { Animated, Image, View } from 'react-native';
import { useAppTheme } from '../utils/theme';

/**
 * Instagram-style animated 3-dot typing indicator bubble shown inside the chat box.
 */
export default function TypingBubble({ avatarUri = '', color }) {
  const { isDark, colors } = useAppTheme();
  const dotColor = color || colors.textMuted;
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animateDot = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: -5,
            duration: 280,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 280,
            useNativeDriver: true,
          }),
          Animated.delay(240),
        ])
      );

    const a1 = animateDot(dot1, 0);
    const a2 = animateDot(dot2, 140);
    const a3 = animateDot(dot3, 280);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [dot1, dot2, dot3]);

  const dotStyle = (anim) => ({
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: dotColor,
    marginHorizontal: 2.5,
    opacity: anim.interpolate({
      inputRange: [-5, 0],
      outputRange: [1, 0.45],
    }),
    transform: [{ translateY: anim }],
  });

  return (
    <View className="flex-row items-end justify-start mt-2 mb-3">
      {avatarUri ? (
        <Image
          source={{ uri: avatarUri }}
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            marginRight: 7,
            backgroundColor: colors.cardAlt,
          }}
        />
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 16,
          borderBottomLeftRadius: 4,
          paddingHorizontal: 14,
          paddingVertical: 12,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDark ? 0.25 : 0.04,
          shadowRadius: 4,
          elevation: 1,
        }}
      >
        <Animated.View style={dotStyle(dot1)} />
        <Animated.View style={dotStyle(dot2)} />
        <Animated.View style={dotStyle(dot3)} />
      </View>
    </View>
  );
}
