import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import BrandLogo from '../../../../components/BrandLogo';
import FloatingInput from '../../../../components/FloatingInput';
import KeyboardAwareContainer from '../../../../components/KeyboardAwareContainer';
import { googleSignInApi, signInApi } from '../api/signinApi';
import useGoogleAuth from '../../utils/useGoogleAuth';

const GOOGLE_ICON = require('../../../../../assets/google-g.png');

export default function SignInScreen({ navigation, onSignIn }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { startGoogleAuth, googleLoading } = useGoogleAuth({
    onSuccess: async (googlePayload) => {
      setError('');
      try {
        const response = await googleSignInApi(googlePayload);
        if (response.needsUsername && response.googleProfile) {
          navigation.navigate('SignUp', {
            googleProfile: {
              ...response.googleProfile,
              accessToken: googlePayload.accessToken,
              idToken: googlePayload.idToken,
            },
          });
          return;
        }
        if (response.success && response.user) {
          onSignIn?.(response.user);
        }
      } catch (err) {
        setError(err.message || 'Google sign in failed.');
      }
    },
    onError: (msg) => setError(msg),
  });

  const handleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await signInApi({ identifier, password });
      if (response.success) {
        onSignIn?.(response.user);
      }
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = () => {
    setError('');
    startGoogleAuth();
  };

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-[#111827]">
      <KeyboardAwareContainer
        contentContainerStyle={{
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: 20,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: 440 }}>
        <View className="items-center mb-10">
          <BrandLogo size="lg" showSubtitle />
        </View>

        {error ? (
          <View className="bg-red-50 dark:bg-red-950/40 border border-red-200 rounded-xl px-4 py-3 mb-4 flex-row items-center">
            <Ionicons name="alert-circle" size={18} color="#EF4444" />
            <Text className="text-red-600 text-sm ml-2 flex-1">{error}</Text>
          </View>
        ) : null}

        <View className="gap-3.5">
          <FloatingInput
            label="Mobile number, username or email"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <FloatingInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            rightElement={
              <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#6B7280"
                />
              </TouchableOpacity>
            }
          />

          <TouchableOpacity
            className="self-end"
            onPress={() => navigation.navigate('ForgotPassword')}
          >
            <Text className="text-sm font-semibold text-chatpie-primary">
              Forgot password?
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSignIn}
            disabled={loading || googleLoading}
            activeOpacity={0.85}
            className="mt-1 overflow-hidden rounded-full"
          >
            <LinearGradient
              colors={['#2563EB', '#0EA5E9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                height: 52,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 99,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-white font-bold text-base">Sign In</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <View className="flex-row items-center my-2">
            <View className="flex-1 h-px bg-gray-200 dark:bg-[#334155]" />
            <Text className="mx-3 text-xs font-semibold text-gray-400">OR</Text>
            <View className="flex-1 h-px bg-gray-200 dark:bg-[#334155]" />
          </View>

          <TouchableOpacity
            onPress={handleGoogleSignIn}
            disabled={loading || googleLoading}
            activeOpacity={0.82}
            className="flex-row items-center justify-center bg-white dark:bg-[#111827] border border-gray-300 rounded-full h-13 py-3"
          >
            {googleLoading ? (
              <ActivityIndicator color="#4285F4" size="small" />
            ) : (
              <>
                <Image
                  source={GOOGLE_ICON}
                  style={{ width: 20, height: 20 }}
                  resizeMode="contain"
                />
                <Text className="ml-2.5 text-gray-900 dark:text-slate-50 font-bold text-sm">
                  Continue with Google
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View className="flex-row justify-center items-center mt-10 pt-5 border-t border-gray-100 dark:border-slate-800">
          <Text className="text-gray-500 dark:text-slate-400 text-sm">Don&apos;t have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
            <Text className="text-chatpie-primary font-bold text-sm">Sign Up</Text>
          </TouchableOpacity>
        </View>
        </View>
      </KeyboardAwareContainer>
    </SafeAreaView>
  );
}
