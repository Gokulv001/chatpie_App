import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import BrandLogo from '../../../../components/BrandLogo';
import FloatingInput from '../../../../components/FloatingInput';
import KeyboardAwareContainer from '../../../../components/KeyboardAwareContainer';
import {
  checkUsernameApi,
  googleCompleteSignUpApi,
  googleSignUpStartApi,
  signUpApi,
} from '../api/signupApi';
import useGoogleAuth from '../../utils/useGoogleAuth';

const GOOGLE_ICON = require('../../../../../assets/google-g.png');

const cleanUsername = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');

function useUsernameAvailability(rawUsername) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'taken' | 'error'
  const [message, setMessage] = useState('');
  const requestIdRef = useRef(0);
  const cleaned = cleanUsername(rawUsername);

  useEffect(() => {
    if (!cleaned || cleaned.length < 3) {
      setStatus('idle');
      setMessage('');
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setStatus('checking');
    setMessage('Checking availability...');

    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameApi(cleaned);
        if (currentRequestId !== requestIdRef.current) return;

        if (res.available) {
          setStatus('available');
          setMessage(`@${res.username || cleaned} is available`);
        } else {
          setStatus('taken');
          setMessage(res.message || `@${cleaned} is already taken.`);
        }
      } catch (err) {
        if (currentRequestId !== requestIdRef.current) return;
        setStatus('error');
        setMessage(err.message || 'Could not verify username.');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [cleaned]);

  return { cleaned, status, message };
}

export default function SignUpScreen({ navigation, route, onSignUp }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Google signup username step state (can also be pre-filled when coming from SignIn)
  const [googleProfile, setGoogleProfile] = useState(
    route?.params?.googleProfile || null
  );
  const [googleUsername, setGoogleUsername] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const emailUsernameCheck = useUsernameAvailability(username);
  const googleUsernameCheck = useUsernameAvailability(googleUsername);

  const { startGoogleAuth, googleLoading } = useGoogleAuth({
    onSuccess: async (googlePayload) => {
      setError('');
      try {
        const res = await googleSignUpStartApi(googlePayload);
        if (res.needsUsername && res.googleProfile) {
          setGoogleProfile({
            ...res.googleProfile,
            accessToken: googlePayload.accessToken,
            idToken: googlePayload.idToken,
          });
          setGoogleUsername('');
        } else if (res.success && res.user) {
          onSignUp?.(res.user);
        }
      } catch (err) {
        setError(err.message || 'Unable to connect Google account.');
      }
    },
    onError: (msg) => setError(msg),
  });

  const handleSignUp = async () => {
    setError('');
    if (emailUsernameCheck.status === 'taken') {
      setError('That username is already taken. Please choose another.');
      return;
    }
    if (emailUsernameCheck.status === 'checking') {
      setError('Please wait while we check username availability.');
      return;
    }

    setLoading(true);
    try {
      const response = await signUpApi({
        fullName,
        username: emailUsernameCheck.cleaned,
        email,
        password,
      });
      if (response.success) {
        onSignUp?.(response.user);
      }
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartGoogleSignUp = () => {
    setError('');
    startGoogleAuth();
  };

  const handleCompleteGoogleSignUp = async () => {
    setError('');
    if (googleUsernameCheck.status !== 'available') {
      setError(
        googleUsernameCheck.status === 'taken'
          ? 'That username is already taken. Please choose another.'
          : googleUsernameCheck.status === 'checking'
          ? 'Please wait while we check username availability.'
          : 'Please enter a valid available username (at least 3 characters).'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await googleCompleteSignUpApi({
        googleProfile,
        username: googleUsernameCheck.cleaned,
      });
      if (res.success) {
        onSignUp?.(res.user);
      }
    } catch (err) {
      setError(err.message || 'Unable to finish Google signup.');
    } finally {
      setLoading(false);
    }
  };

  const renderUsernameIndicator = (check) => {
    if (check.status === 'checking') {
      return <ActivityIndicator size="small" color="#6B7280" />;
    }
    if (check.status === 'available') {
      return <Ionicons name="checkmark-circle" size={20} color="#10B981" />;
    }
    if (check.status === 'taken' || check.status === 'error') {
      return <Ionicons name="close-circle" size={20} color="#EF4444" />;
    }
    return null;
  };

  const getUsernameBorderColor = (check) => {
    if (check.status === 'available') return '#10B981';
    if (check.status === 'taken' || check.status === 'error') return '#EF4444';
    return null;
  };

  const getUsernameHelperClass = (check) => {
    if (check.status === 'available') return 'text-emerald-600';
    if (check.status === 'taken' || check.status === 'error') return 'text-red-500';
    return 'text-gray-400';
  };

  // Step 2: Username Entry UI for Google Sign-Up
  if (googleProfile) {
    const canContinue =
      googleUsernameCheck.status === 'available' && !loading;

    return (
      <SafeAreaView className="flex-1 bg-white dark:bg-[#111827]">
        <KeyboardAwareContainer
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 18, alignItems: 'center' }}
        >
          <View style={{ width: '100%', maxWidth: 440 }}>
          <TouchableOpacity
            onPress={() => {
              setError('');
              setGoogleProfile(null);
            }}
            className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#1E293B] items-center justify-center mb-6"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>

          <View className="flex-row items-center mb-2">
            <View className="w-8 h-8 rounded-full bg-white dark:bg-[#111827] border border-gray-200 dark:border-slate-700 items-center justify-center mr-2">
              <Image
                source={GOOGLE_ICON}
                style={{ width: 17, height: 17 }}
                resizeMode="contain"
              />
            </View>
            <Text className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
              Google Sign Up {'\u00B7'} Final Step
            </Text>
          </View>

          <Text className="text-2xl font-extrabold text-gray-900 dark:text-slate-50">
            Choose your username
          </Text>
          <Text className="text-sm text-gray-500 dark:text-slate-400 mt-1 leading-5">
            Pick a unique ChatPie handle so friends can find and mention you.
          </Text>

          <View className="flex-row items-center bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-slate-700 rounded-2xl p-3.5 mt-6">
            <Image
              source={{ uri: googleProfile.avatar }}
              className="w-12 h-12 rounded-full bg-gray-200 dark:bg-[#334155]"
            />
            <View className="ml-3 flex-1">
              <Text className="text-sm font-bold text-gray-900 dark:text-slate-50">
                {googleProfile.fullName}
              </Text>
              <Text className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                {googleProfile.email}
              </Text>
            </View>
            <View className="bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              <Text className="text-[10px] font-bold text-emerald-700">
                Connected
              </Text>
            </View>
          </View>

          {error ? (
            <View className="bg-red-50 dark:bg-red-950/40 border border-red-200 rounded-xl px-4 py-3 mt-4 flex-row items-center">
              <Ionicons name="alert-circle" size={18} color="#EF4444" />
              <Text className="text-red-600 text-sm ml-2 flex-1">{error}</Text>
            </View>
          ) : null}

          <View className="mt-6">
            <FloatingInput
              label="Username"
              prefix="@"
              value={googleUsername}
              onChangeText={setGoogleUsername}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              borderColor={getUsernameBorderColor(googleUsernameCheck)}
              rightElement={renderUsernameIndicator(googleUsernameCheck)}
            />

            <Text
              className={`text-xs font-medium mt-2 px-1 ${getUsernameHelperClass(
                googleUsernameCheck
              )}`}
            >
              {googleUsernameCheck.message ||
                'Use at least 3 letters, numbers, . or _'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleCompleteGoogleSignUp}
            disabled={!canContinue}
            activeOpacity={0.85}
            style={{ opacity: canContinue ? 1 : 0.5 }}
            className="mt-7 overflow-hidden rounded-full"
          >
            <LinearGradient
              colors={['#2563EB', '#1D4ED8']}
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
                <Text className="text-white font-bold text-base">
                  Continue to ChatPie
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
          </View>
        </KeyboardAwareContainer>
      </SafeAreaView>
    );
  }

  // Step 1: Standard Sign Up + Continue with Google
  const isEmailSubmitDisabled =
    loading ||
    googleLoading ||
    emailUsernameCheck.status === 'taken' ||
    emailUsernameCheck.status === 'checking';

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-[#111827]">
      <KeyboardAwareContainer
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, alignItems: 'center' }}
      >
        <View style={{ width: '100%', maxWidth: 440 }}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#1E293B] items-center justify-center mb-4"
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>

        <View className="items-center mb-6">
          <BrandLogo size="lg" />
          <Text className="text-sm text-gray-500 dark:text-slate-400 mt-1 text-center">
            Create your account to see photos &amp; chat with friends.
          </Text>
        </View>

        {error ? (
          <View className="bg-red-50 dark:bg-red-950/40 border border-red-200 rounded-xl px-4 py-3 mb-4 flex-row items-center">
            <Ionicons name="alert-circle" size={18} color="#EF4444" />
            <Text className="text-red-600 text-sm ml-2 flex-1">{error}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={handleStartGoogleSignUp}
          disabled={loading || googleLoading}
          activeOpacity={0.82}
          className="flex-row items-center justify-center bg-white dark:bg-[#111827] border border-gray-300 rounded-full py-3 mb-4"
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
                Sign up with Google
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View className="flex-row items-center mb-4">
          <View className="flex-1 h-px bg-gray-200 dark:bg-[#334155]" />
          <Text className="mx-3 text-xs font-semibold text-gray-400">
            OR SIGN UP WITH EMAIL
          </Text>
          <View className="flex-1 h-px bg-gray-200 dark:bg-[#334155]" />
        </View>

        <View className="gap-3.5">
          <FloatingInput
            label="Full Name"
            value={fullName}
            onChangeText={setFullName}
          />

          <View>
            <FloatingInput
              label="Username"
              prefix="@"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              borderColor={getUsernameBorderColor(emailUsernameCheck)}
              rightElement={renderUsernameIndicator(emailUsernameCheck)}
            />
            {emailUsernameCheck.message ? (
              <Text
                className={`text-xs font-medium mt-1.5 px-1 ${getUsernameHelperClass(
                  emailUsernameCheck
                )}`}
              >
                {emailUsernameCheck.message}
              </Text>
            ) : null}
          </View>

          <FloatingInput
            label="Email"
            value={email}
            onChangeText={setEmail}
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
            onPress={handleSignUp}
            disabled={isEmailSubmitDisabled}
            activeOpacity={0.85}
            style={{ opacity: isEmailSubmitDisabled ? 0.55 : 1 }}
            className="mt-2 overflow-hidden rounded-full"
          >
            <LinearGradient
              colors={['#2563EB', '#1D4ED8']}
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
                <Text className="text-white font-bold text-base">Create Account</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text className="text-xs text-gray-400 text-center leading-4 mt-1">
            By signing up, you agree to ChatPie&apos;s Terms &amp; Privacy Policy.
          </Text>
        </View>

        <View className="flex-row justify-center items-center mt-8 pt-5 border-t border-gray-100 dark:border-slate-800">
          <Text className="text-gray-500 dark:text-slate-400 text-sm">Already have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
            <Text className="text-chatpie-primary font-bold text-sm">Sign In</Text>
          </TouchableOpacity>
        </View>
        </View>
      </KeyboardAwareContainer>
    </SafeAreaView>
  );
}
