import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import FloatingInput from '../../../../components/FloatingInput';
import KeyboardAwareContainer from '../../../../components/KeyboardAwareContainer';
import {
  forgotPasswordApi,
  resetPasswordApi,
  verifyResetOtpApi,
} from '../api/forgotPasswordApi';

export default function ForgotPasswordScreen({ navigation }) {
  const [step, setStep] = useState('email'); // 'email' | 'otp' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const handleSendOtp = async () => {
    setStatus(null);
    setLoading(true);
    try {
      const res = await forgotPasswordApi({ email });
      setStatus({ type: 'success', text: res.message });
      setStep('otp');
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setStatus(null);
    setLoading(true);
    try {
      const res = await verifyResetOtpApi({ email, otp });
      setStatus({ type: 'success', text: res.message });
      setStep('reset');
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setStatus(null);
    setLoading(true);
    try {
      const res = await resetPasswordApi({ email, otp, newPassword });
      setStatus({ type: 'success', text: res.message });
      setStep('done');
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-[#111827]">
      <KeyboardAwareContainer
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, alignItems: 'center' }}
      >
        <View style={{ width: '100%', maxWidth: 440 }}>
        <TouchableOpacity
          onPress={() => {
            if (step === 'otp') setStep('email');
            else if (step === 'reset') setStep('otp');
            else navigation.goBack();
          }}
          className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#1E293B] items-center justify-center mb-8"
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>

        <View className="w-16 h-16 rounded-2xl bg-chatpie-soft items-center justify-center mb-5">
          <Ionicons
            name={step === 'done' ? 'checkmark-circle-outline' : 'key-outline'}
            size={30}
            color="#2563EB"
          />
        </View>

        <Text className="text-2xl font-extrabold text-gray-900 dark:text-slate-50">
          {step === 'email'
            ? 'Trouble logging in?'
            : step === 'otp'
            ? 'Enter verification code'
            : step === 'reset'
            ? 'Create new password'
            : 'Password updated!'}
        </Text>
        <Text className="text-sm text-gray-500 dark:text-slate-400 mt-2 leading-5">
          {step === 'email'
            ? "Enter your email address and we'll send you a 6-digit OTP to reset your password."
            : step === 'otp'
            ? `Enter the 6-digit OTP sent to ${email.trim().toLowerCase()}.`
            : step === 'reset'
            ? 'Choose a strong password with at least 6 characters.'
            : 'You can now sign in with your new password.'}
        </Text>

        {status ? (
          <View
            className={`mt-5 rounded-xl px-4 py-3 border ${
              status.type === 'success'
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200'
            }`}
          >
            <Text
              className={`text-sm ${
                status.type === 'success' ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {status.text}
            </Text>
          </View>
        ) : null}

        {step === 'email' && (
          <>
            <View className="mt-6">
              <FloatingInput
                label="Email address"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>
            <TouchableOpacity
              onPress={handleSendOtp}
              disabled={loading}
              className="mt-6 bg-chatpie-primary h-13 rounded-full items-center justify-center py-3.5"
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-white font-bold text-base">Send Reset OTP</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {step === 'otp' && (
          <>
            <View className="mt-6">
              <FloatingInput
                label="6-digit OTP code"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                autoCapitalize="none"
              />
            </View>
            <TouchableOpacity
              onPress={handleVerifyOtp}
              disabled={loading}
              className="mt-6 bg-chatpie-primary h-13 rounded-full items-center justify-center py-3.5"
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-white font-bold text-base">Verify OTP</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {step === 'reset' && (
          <>
            <View className="mt-6">
              <FloatingInput
                label="New password"
                value={newPassword}
                onChangeText={setNewPassword}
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
            </View>
            <TouchableOpacity
              onPress={handleResetPassword}
              disabled={loading}
              className="mt-6 bg-chatpie-primary h-13 rounded-full items-center justify-center py-3.5"
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-white font-bold text-base">Reset Password</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity
          onPress={() => navigation.navigate('SignIn')}
          className="mt-6 items-center"
        >
          <Text className="text-sm font-semibold text-gray-600 dark:text-slate-300">Back to Sign In</Text>
        </TouchableOpacity>
        </View>
      </KeyboardAwareContainer>
    </SafeAreaView>
  );
}
