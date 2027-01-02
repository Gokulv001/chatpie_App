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
import { useAppTheme } from '../../../../utils/theme';

export default function CommentsModal({ post, visible, onClose, onAddComment }) {
  const { colors } = useAppTheme();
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
        className="flex-1 bg-black/50"
        activeOpacity={1}
        onPress={onClose}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          maxHeight: '70%',
          minHeight: '45%',
        }}
      >
        <View
          style={{
            alignItems: 'center',
            paddingTop: 12,
            paddingBottom: 8,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 8 }} />
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>Comments</Text>
        </View>

        <FlatList
          data={post.comments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 14 }}
          ListEmptyComponent={
            <View className="items-center py-10">
              <Ionicons name="chatbubble-outline" size={32} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 8 }}>
                No comments yet. Be the first to say hi!
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View className="flex-row items-start">
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.soft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
                  {item.username.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View className="flex-1">
                <Text style={{ fontSize: 14, color: colors.text, lineHeight: 20 }}>
                  <Text style={{ fontWeight: '700' }}>{item.username} </Text>
                  {item.text}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{item.time}</Text>
              </View>
            </View>
          )}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.card,
          }}
        >
          <TextInput
            style={{
              flex: 1,
              backgroundColor: colors.inputBg,
              borderRadius: 999,
              paddingHorizontal: 16,
              paddingVertical: 10,
              fontSize: 14,
              color: colors.text,
            }}
            placeholder={`Comment on ${post.user.username}'s post...`}
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={handleSubmit}
          />
          <TouchableOpacity
            onPress={handleSubmit}
            style={{
              marginLeft: 12,
              paddingHorizontal: 16,
              paddingVertical: 9,
              borderRadius: 999,
              backgroundColor: colors.primary,
            }}
          >
            <Text className="text-white font-bold text-xs">Post</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
