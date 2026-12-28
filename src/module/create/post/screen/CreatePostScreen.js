import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import FloatingInput from '../../../../components/FloatingInput';
import KeyboardAwareContainer from '../../../../components/KeyboardAwareContainer';
import Toast from '../../../../components/Toast';
import { createPostApi } from '../api/createPostApi';

export default function CreatePostScreen({ navigation }) {
  const [selectedImage, setSelectedImage] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [picking, setPicking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const handlePickImage = async () => {
    setPicking(true);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showToast('Permission to access photos is required.', 'error');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.6,
        base64: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        const dataUri = asset.base64.startsWith('data:')
          ? asset.base64
          : `data:${mime};base64,${asset.base64}`;
        setSelectedImage(dataUri);
      } else if (asset.uri?.startsWith('data:image/')) {
        setSelectedImage(asset.uri);
      } else {
        showToast('Could not read selected image.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Unable to pick image.', 'error');
    } finally {
      setPicking(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedImage) {
      showToast('Please select a photo first.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await createPostApi({
        image: selectedImage,
        caption,
        location,
        allowComments,
      });
      if (res?.success) {
        showToast(res.message || 'Post shared!', 'success');
        setSelectedImage('');
        setCaption('');
        setLocation('');
        setTimeout(() => navigation.navigate('HomeTab'), 600);
      }
    } catch (err) {
      showToast(err.message || 'Could not share post.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View className="bg-[#F1F5F9] border-b border-gray-200/70">
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <Text className="text-lg font-extrabold text-gray-900">New Post</Text>
          <TouchableOpacity
            onPress={handlePublish}
            disabled={loading || picking}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#2563EB', '#0EA5E9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 9,
                borderRadius: 99,
                opacity: loading || !selectedImage ? 0.6 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-white text-xs font-extrabold">Share</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAwareContainer
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 32,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: 520, gap: 14 }}>
          {/* Photo Picker Card */}
          <TouchableOpacity
            onPress={handlePickImage}
            disabled={picking}
            activeOpacity={0.88}
            className="bg-white rounded-[28px] overflow-hidden border border-gray-100"
          >
            {selectedImage ? (
              <View className="relative">
                <Image
                  source={{ uri: selectedImage }}
                  style={{ width: '100%', height: 290, backgroundColor: '#F3F4F6' }}
                  resizeMode="cover"
                />
                <View className="absolute bottom-3 right-3 bg-black/60 px-3.5 py-2 rounded-full flex-row items-center">
                  <Ionicons name="image-outline" size={14} color="#FFFFFF" />
                  <Text className="text-white text-xs font-bold ml-1.5">
                    Change Photo
                  </Text>
                </View>
              </View>
            ) : (
              <View className="h-[240px] items-center justify-center px-6">
                <View className="w-16 h-16 rounded-2xl bg-chatpie-soft items-center justify-center mb-3">
                  {picking ? (
                    <ActivityIndicator color="#2563EB" />
                  ) : (
                    <Ionicons name="cloud-upload-outline" size={30} color="#2563EB" />
                  )}
                </View>
                <Text className="text-base font-extrabold text-gray-900">
                  Tap to choose a photo
                </Text>
                <Text className="text-xs text-gray-400 mt-1 text-center">
                  Saved directly to ChatPie as Base64
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Details Card */}
          <View className="bg-white rounded-[28px] p-4 border border-gray-100 gap-3.5">
            <FloatingInput
              label="Write a caption..."
              value={caption}
              onChangeText={setCaption}
              multiline
              numberOfLines={3}
            />
            <FloatingInput
              label="Location"
              value={location}
              onChangeText={setLocation}
            />

            <View className="h-px bg-gray-100 my-1" />

            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-semibold text-gray-800">
                Allow comments
              </Text>
              <Switch
                value={allowComments}
                onValueChange={setAllowComments}
                trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
              />
            </View>
          </View>
        </View>
      </KeyboardAwareContainer>
    </SafeAreaView>
  );
}
