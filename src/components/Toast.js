import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../utils/theme';

const VARIANTS = {
  success: {
    bg: '#111827',
    icon: 'checkmark-circle',
    iconColor: '#34D399',
  },
  error: {
    bg: '#991B1B',
    icon: 'alert-circle',
    iconColor: '#FCA5A5',
  },
  info: {
    bg: '#1F2937',
    icon: 'information-circle',
    iconColor: '#93C5FD',
  },
};

export default function Toast({ toast, onHide, duration = 2600 }) {
  const { isDark, colors } = useAppTheme();
  const translateY = useRef(new Animated.Value(80)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast?.message) return;

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 90,
        friction: 10,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 80,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => onHide?.());
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onHide, opacity, toast, translateY]);

  if (!toast?.message) return null;

  const variant = VARIANTS[toast.type] || VARIANTS.success;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: 24,
        left: 16,
        right: 16,
        zIndex: 9999,
        alignItems: 'center',
      }}
    >
      <Animated.View
        style={{
          transform: [{ translateY }],
          opacity,
          backgroundColor:
            toast.type === 'error'
              ? variant.bg
              : isDark
              ? '#1E293B'
              : '#0F172A',
          borderWidth: isDark ? 1 : 0,
          borderColor: colors.border,
          paddingHorizontal: 16,
          paddingVertical: 11,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          maxWidth: 420,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.18,
          shadowRadius: 12,
          elevation: 6,
        }}
      >
        <Ionicons name={variant.icon} size={18} color={variant.iconColor} />
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: '600',
            marginLeft: 8,
            flexShrink: 1,
          }}
        >
          {toast.message}
        </Text>
      </Animated.View>
    </View>
  );
}
