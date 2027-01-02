import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import FloatingInput from '../../../../components/FloatingInput';
import KeyboardAwareContainer from '../../../../components/KeyboardAwareContainer';
import Toast from '../../../../components/Toast';
import { updateProfileApi } from '../api/profileApi';

const BIO_MAX = 200;

export default function EditProfileScreen({ navigation, user, onUpdateProfile }) {
  const [name, setName] = useState(user?.fullName || user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [website, setWebsite] = useState(user?.website || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [pickingImage, setPickingImage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const initial = (name || username || 'U').slice(0, 1).toUpperCase();

  const completion = useMemo(() => {
    const fields = [name, username, avatar, bio, website];
    const done = fields.filter((f) => Boolean(String(f || '').trim())).length;
    return Math.round((done / fields.length) * 100);
  }, [avatar, bio, name, username, website]);

  const hasChanges =
    name !== (user?.fullName || user?.name || '') ||
    username !== (user?.username || '') ||
    bio !== (user?.bio || '') ||
    website !== (user?.website || '') ||
    avatar !== (user?.avatar || '');

  const handlePickPhoto = async () => {
    setError('');
    setPickingImage(true);
    try {
      if (Platform.OS !== 'web') {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError('Permission to access photos is required.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      if (asset.base64) {
        const mimeType = asset.mimeType || 'image/jpeg';
        const dataUri = asset.base64.startsWith('data:')
          ? asset.base64
          : `data:${mimeType};base64,${asset.base64}`;
        setAvatar(dataUri);
        showToast('Photo updated. Tap Save to apply.', 'info');
      } else if (asset.uri?.startsWith('data:image/')) {
        setAvatar(asset.uri);
        showToast('Photo updated. Tap Save to apply.', 'info');
      } else {
        setError('Could not convert image to Base64 format.');
        showToast('Could not convert image to Base64 format.', 'error');
      }
    } catch (err) {
      setError(err.message || 'Unable to pick profile photo.');
    } finally {
      setPickingImage(false);
    }
  };

  const handleSave = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await updateProfileApi({
        fullName: name,
        username,
        bio: bio.slice(0, BIO_MAX),
        website,
        avatar,
      });
      if (res?.success && res?.user) {
        onUpdateProfile?.(res.user);
        showToast(res.message || 'Profile saved successfully!', 'success');
        setTimeout(() => navigation.goBack(), 700);
      }
    } catch (err) {
      const msg = err.message || 'Unable to update profile.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F1F5F9] dark:bg-[#090E1A]" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />
      {/* Modern Top Header */}
      <View className="bg-[#F1F5F9] dark:bg-[#090E1A] border-b border-gray-200/70 dark:border-slate-800">
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-2xl bg-white dark:bg-[#111827] border border-gray-200/80 dark:border-slate-800 items-center justify-center"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>

          <View className="items-center">
            <Text className="text-base font-extrabold text-gray-900 dark:text-slate-50">
              Edit Profile
            </Text>
            {hasChanges ? (
              <Text className="text-[10px] font-semibold text-chatpie-primary">
                Unsaved changes
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={loading || pickingImage}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#2563EB', '#0EA5E9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 9,
                borderRadius: 14,
                opacity: loading || pickingImage ? 0.6 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-xs font-extrabold text-white">Save</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAwareContainer
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 36,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: 520, gap: 16 }}>
          {/* Hero Avatar Banner Card */}
          <View
            className="bg-white dark:bg-[#111827] rounded-[28px] overflow-hidden border border-gray-100 dark:border-slate-800"
            style={{
              shadowColor: '#111827',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.05,
              shadowRadius: 16,
              elevation: 3,
            }}
          >
            <LinearGradient
              colors={['#2563EB', '#0EA5E9', '#1D4ED8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ height: 76, width: '100%' }}
            />

            <View className="items-center px-5 pb-5 -mt-12">
              <TouchableOpacity
                onPress={handlePickPhoto}
                disabled={pickingImage}
                activeOpacity={0.9}
                className="relative"
              >
                <View
                  style={{
                    width: 102,
                    height: 102,
                    borderRadius: 51,
                    backgroundColor: '#FFFFFF',
                    padding: 4,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.12,
                    shadowRadius: 8,
                    elevation: 4,
                  }}
                >
                  {avatar ? (
                    <Image
                      source={{ uri: avatar }}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 48,
                        backgroundColor: '#F3F4F6',
                      }}
                    />
                  ) : (
                    <LinearGradient
                      colors={['#2563EB', '#1D4ED8']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 48,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text className="text-white text-3xl font-extrabold">
                        {initial}
                      </Text>
                    </LinearGradient>
                  )}
                </View>

                <LinearGradient
                  colors={['#2563EB', '#0EA5E9']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    position: 'absolute',
                    right: 2,
                    bottom: 2,
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    borderWidth: 2.5,
                    borderColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pickingImage ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="camera" size={16} color="#FFFFFF" />
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <Text className="text-lg font-extrabold text-gray-900 dark:text-slate-50 mt-3">
                {name.trim() || 'Your Name'}
              </Text>
              <Text className="text-xs font-semibold text-gray-500 dark:text-slate-400 mt-0.5">
                @{username.trim().toLowerCase() || 'username'}
              </Text>

              {user?.email ? (
                <View className="flex-row items-center bg-gray-100 dark:bg-[#1E293B] px-3 py-1 rounded-full mt-2.5">
                  <Ionicons name="mail-outline" size={12} color="#6B7280" />
                  <Text className="text-[11px] font-medium text-gray-600 dark:text-slate-300 ml-1.5">
                    {user.email}
                  </Text>
                </View>
              ) : null}

              {/* Photo Actions */}
              <View className="flex-row items-center gap-2.5 mt-4">
                <TouchableOpacity
                  onPress={handlePickPhoto}
                  disabled={pickingImage}
                  className="flex-row items-center bg-chatpie-soft px-4 py-2 rounded-full"
                >
                  <Ionicons name="image-outline" size={15} color="#2563EB" />
                  <Text className="text-xs font-bold text-chatpie-primary ml-1.5">
                    {avatar ? 'Change photo' : 'Upload photo'}
                  </Text>
                </TouchableOpacity>

                {avatar ? (
                  <TouchableOpacity
                    onPress={() => setAvatar('')}
                    className="flex-row items-center bg-gray-100 dark:bg-[#1E293B] px-4 py-2 rounded-full"
                  >
                    <Ionicons name="trash-outline" size={14} color="#6B7280" />
                    <Text className="text-xs font-semibold text-gray-600 dark:text-slate-300 ml-1.5">
                      Remove
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* Live Profile Completion Bar */}
              <View className="w-full mt-5 pt-4 border-t border-gray-100 dark:border-slate-800">
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Profile Strength
                  </Text>
                  <Text
                    className={`text-xs font-extrabold ${
                      completion === 100 ? 'text-emerald-600' : 'text-chatpie-primary'
                    }`}
                  >
                    {completion}%
                  </Text>
                </View>
                <View className="h-2 bg-gray-100 dark:bg-[#1E293B] rounded-full overflow-hidden">
                  <LinearGradient
                    colors={
                      completion === 100
                        ? ['#10B981', '#34D399']
                        : ['#2563EB', '#0EA5E9', '#1D4ED8']
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{
                      height: '100%',
                      width: `${completion}%`,
                      borderRadius: 99,
                    }}
                  />
                </View>
              </View>
            </View>
          </View>

          {error ? (
            <View className="bg-red-50 dark:bg-red-950/40 border border-red-200 rounded-2xl px-4 py-3 flex-row items-center">
              <Ionicons name="alert-circle" size={18} color="#EF4444" />
              <Text className="text-red-600 text-sm ml-2 flex-1">{error}</Text>
            </View>
          ) : null}

          {/* Form Card */}
          <View
            className="bg-white dark:bg-[#111827] rounded-[28px] p-5 border border-gray-100 dark:border-slate-800 gap-4"
            style={{
              shadowColor: '#111827',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.05,
              shadowRadius: 16,
              elevation: 3,
            }}
          >
            <View>
              <Text className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-3">
                Identity
              </Text>
              <View className="gap-3.5">
                <FloatingInput
                  label="Full name"
                  value={name}
                  onChangeText={setName}
                />
                <FloatingInput
                  label="Username"
                  prefix="@"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            <View className="h-px bg-gray-100 dark:bg-[#1E293B]" />

            <View>
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-xs font-extrabold uppercase tracking-wider text-gray-400">
                  About You
                </Text>
                <Text
                  className={`text-[11px] font-semibold ${
                    bio.length >= BIO_MAX ? 'text-red-500' : 'text-gray-400'
                  }`}
                >
                  {bio.length}/{BIO_MAX}
                </Text>
              </View>
              <View className="gap-3.5">
                <FloatingInput
                  label="Bio"
                  value={bio}
                  onChangeText={(text) => setBio(text.slice(0, BIO_MAX))}
                  multiline
                  numberOfLines={3}
                />
                <FloatingInput
                  label="Website"
                  value={website}
                  onChangeText={setWebsite}
                  autoCapitalize="none"
                  keyboardType="url"
                />
              </View>
            </View>
          </View>

          {/* Primary Save Button */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={loading || pickingImage}
            activeOpacity={0.85}
            className="overflow-hidden rounded-2xl"
          >
            <LinearGradient
              colors={['#2563EB', '#1D4ED8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                height: 54,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 18,
                opacity: loading || pickingImage ? 0.65 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={19} color="#FFFFFF" />
                  <Text className="text-white font-extrabold text-base ml-2">
                    Save Changes
                  </Text>
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAwareContainer>
    </SafeAreaView>
  );
}
