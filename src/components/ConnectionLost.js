import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../utils/theme';

export default function ConnectionLost({
  title = 'Connection lost',
  subtitle = "We couldn't connect right now. Please check your connection and try again.",
  onRetry,
  retryLabel = 'Try Again',
}) {
  const { isDark, colors } = useAppTheme();

  return (
    <View className="flex-1 items-center justify-center px-6 py-12">
      <View
        style={{
          width: '100%',
          maxWidth: 384,
          backgroundColor: colors.card,
          borderRadius: 28,
          padding: 28,
          alignItems: 'center',
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDark ? 0.3 : 0.05,
          shadowRadius: 16,
          elevation: 3,
        }}
      >
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            backgroundColor: colors.soft,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <Ionicons name="cloud-offline-outline" size={32} color={colors.primary} />
        </View>

        <Text
          style={{
            fontSize: 18,
            fontWeight: '800',
            color: colors.text,
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontSize: 12,
            color: colors.textMuted,
            textAlign: 'center',
            lineHeight: 20,
            marginTop: 6,
            maxWidth: 260,
          }}
        >
          {subtitle}
        </Text>

        {onRetry ? (
          <TouchableOpacity
            onPress={onRetry}
            activeOpacity={0.85}
            style={{ marginTop: 20, overflow: 'hidden', borderRadius: 999 }}
          >
            <LinearGradient
              colors={[colors.primary, colors.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingHorizontal: 26,
                paddingVertical: 11,
                borderRadius: 99,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Ionicons name="refresh" size={16} color="#FFFFFF" />
              <Text className="text-white text-xs font-extrabold ml-1.5">
                {retryLabel}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}
