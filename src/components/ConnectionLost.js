import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export default function ConnectionLost({
  title = 'Connection lost',
  subtitle = "We couldn't connect right now. Please check your connection and try again.",
  onRetry,
  retryLabel = 'Try Again',
}) {
  return (
    <View className="flex-1 items-center justify-center px-6 py-12">
      <View
        className="w-full max-w-sm bg-white rounded-[28px] p-7 items-center border border-gray-100"
        style={{
          shadowColor: '#111827',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.05,
          shadowRadius: 16,
          elevation: 3,
        }}
      >
        <View className="w-16 h-16 rounded-2xl bg-blue-50 items-center justify-center mb-4">
          <Ionicons name="cloud-offline-outline" size={32} color="#2563EB" />
        </View>

        <Text className="text-lg font-extrabold text-gray-900 text-center">
          {title}
        </Text>
        <Text className="text-xs text-gray-500 text-center leading-5 mt-1.5 max-w-[260px]">
          {subtitle}
        </Text>

        {onRetry ? (
          <TouchableOpacity
            onPress={onRetry}
            activeOpacity={0.85}
            className="mt-5 overflow-hidden rounded-full"
          >
            <LinearGradient
              colors={['#2563EB', '#0EA5E9']}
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
