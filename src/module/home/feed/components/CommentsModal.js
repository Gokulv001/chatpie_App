import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function CommentsModal({ post, visible, onClose, onAddComment }) {
  const [text, setText] = useState('');

  if (!post) return null;

  const handleSubmit = () => {
    if (!text.trim()) return;
    onAddComment(post.id, text);
    setText('');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity
        className="flex-1 bg-black/40"
        activeOpacity={1}
        onPress={onClose}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="bg-white rounded-t-3xl max-h-[70%] min-h-[45%]"
      >
        <View className="items-center pt-3 pb-2 border-b border-gray-100">
          <View className="w-10 h-1 rounded-full bg-gray-300 mb-2" />
          <Text className="text-base font-bold text-gray-900">Comments</Text>
        </View>

        <FlatList
          data={post.comments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 14 }}
          ListEmptyComponent={
            <View className="items-center py-10">
              <Ionicons name="chatbubble-outline" size={32} color="#D1D5DB" />
              <Text className="text-gray-400 text-sm mt-2">
                No comments yet. Be the first to say hi!
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View className="flex-row items-start">
              <View className="w-8 h-8 rounded-full bg-chatpie-soft items-center justify-center mr-3">
                <Text className="text-chatpie-primary font-bold text-xs">
                  {item.username.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm text-gray-900 leading-5">
                  <Text className="font-bold">{item.username} </Text>
                  {item.text}
                </Text>
                <Text className="text-xs text-gray-400 mt-0.5">{item.time}</Text>
              </View>
            </View>
          )}
        />

        <View className="flex-row items-center px-4 py-3 border-t border-gray-100 bg-white">
          <TextInput
            className="flex-1 bg-gray-100 rounded-full px-4 py-2.5 text-sm text-gray-900"
            placeholder={`Comment on ${post.user.username}'s post...`}
            placeholderTextColor="#9CA3AF"
            value={text}
            onChangeText={setText}
            onSubmitEditing={handleSubmit}
          />
          <TouchableOpacity
            onPress={handleSubmit}
            className="ml-3 px-4 py-2 rounded-full bg-chatpie-primary"
          >
            <Text className="text-white font-bold text-xs">Post</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
