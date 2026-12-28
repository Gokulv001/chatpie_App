import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';

export default function StoryViewerModal({ story, visible, onClose }) {
  const [reply, setReply] = useState('');
  const [liked, setLiked] = useState(false);

  if (!story) return null;

  const handleSend = () => {
    setReply('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View className="flex-1 bg-black">
        <Image
          source={{ uri: story.image }}
          className="absolute inset-0 w-full h-full"
          resizeMode="cover"
        />
        <View className="absolute inset-0 bg-black/25" />

        <SafeAreaView className="flex-1 justify-between">
          <View className="px-4 pt-3">
            <View className="h-0.5 bg-white/35 rounded-full overflow-hidden mb-3">
              <View className="h-full w-3/5 bg-white rounded-full" />
            </View>
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Avatar uri={story.user.avatar} size={36} />
                <Text className="text-white font-bold text-sm ml-2.5">
                  {story.user.username}
                </Text>
                <Text className="text-white/75 text-xs ml-2">{story.time}</Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                className="w-9 h-9 rounded-full bg-black/40 items-center justify-center"
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View className="px-4 pb-5">
              {story.caption ? (
                <Text className="text-white text-sm mb-4 bg-black/35 px-3.5 py-2.5 rounded-2xl">
                  {story.caption}
                </Text>
              ) : null}

              <View className="flex-row items-center gap-3">
                <TextInput
                  className="flex-1 border border-white/60 rounded-full px-4 py-2.5 text-white text-sm bg-black/30"
                  placeholder="Send message..."
                  placeholderTextColor="rgba(255,255,255,0.75)"
                  value={reply}
                  onChangeText={setReply}
                  onSubmitEditing={handleSend}
                />
                <TouchableOpacity onPress={() => setLiked((p) => !p)}>
                  <Ionicons
                    name={liked ? 'heart' : 'heart-outline'}
                    size={28}
                    color={liked ? '#2563EB' : '#FFFFFF'}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSend}>
                  <Ionicons name="paper-plane-outline" size={25} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
