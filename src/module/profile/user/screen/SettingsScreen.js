import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { SettingsSkeleton } from '../../../../components/Skeleton';
import {
  getSettingsApi,
  logoutApi,
  updateSettingsApi,
} from '../api/profileApi';

const DEFAULT_PREFS = {
  privateAccount: false,
  activityStatus: true,
  messageRequests: true,
  pushNotifications: true,
  likesCommentsAlerts: true,
  readReceipts: true,
};

const SETTING_LABELS = {
  privateAccount: 'Private Account',
  activityStatus: 'Activity Status',
  messageRequests: 'Message Requests',
  pushNotifications: 'Push Notifications',
  likesCommentsAlerts: 'Likes & Comments',
  readReceipts: 'Read Receipts',
};

function SettingRow({
  icon,
  iconBg = '#F3F4F6',
  iconColor = '#374151',
  title,
  subtitle,
  right,
  onPress,
  isLast = false,
}) {
  const Container = onPress ? TouchableOpacity : View;
  return (
    <Container
      onPress={onPress}
      activeOpacity={0.75}
      className={`flex-row items-center px-4 py-3.5 ${
        isLast ? '' : 'border-b border-gray-100'
      }`}
    >
      <View
        style={{ backgroundColor: iconBg }}
        className="w-9 h-9 rounded-xl items-center justify-center mr-3"
      >
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>

      <View className="flex-1 mr-2">
        <Text className="text-sm font-bold text-gray-900">{title}</Text>
        {subtitle ? (
          <Text className="text-[11px] text-gray-500 mt-0.5">{subtitle}</Text>
        ) : null}
      </View>

      {right ||
        (onPress ? (
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        ) : null)}
    </Container>
  );
}

export default function SettingsScreen({ navigation, user, onSignOut }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [connectionLost, setConnectionLost] = useState(false);
  const [savingKey, setSavingKey] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  const loadSettings = async () => {
    try {
      setConnectionLost(false);
      const res = await getSettingsApi();
      if (res?.success && res?.settings) {
        setPrefs({
          ...DEFAULT_PREFS,
          privateAccount: res.settings.privateAccount,
          activityStatus: res.settings.activityStatus,
          messageRequests: res.settings.messageRequests,
          pushNotifications: res.settings.pushNotifications,
          likesCommentsAlerts: res.settings.likesCommentsAlerts,
          readReceipts: res.settings.readReceipts,
        });
      }
    } catch (err) {
      if (err.isConnectionLost) {
        setConnectionLost(true);
      } else {
        showToast(err.message || 'Connection lost. Please try again.', 'error');
      }
    } finally {
      setLoadingSettings(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const togglePref = async (key) => {
    if (savingKey === key) return;
    const prevValue = prefs[key];
    const nextValue = !prevValue;

    setPrefs((prev) => ({ ...prev, [key]: nextValue }));
    setSavingKey(key);

    try {
      const res = await updateSettingsApi({ [key]: nextValue });
      if (res?.success && res?.settings) {
        setPrefs((prev) => ({ ...prev, ...res.settings }));
      }
      showToast(
        `${SETTING_LABELS[key] || 'Setting'} turned ${nextValue ? 'ON' : 'OFF'}`,
        'success'
      );
    } catch (err) {
      // Revert toggle if API save fails
      setPrefs((prev) => ({ ...prev, [key]: prevValue }));
      showToast(err.message || 'Failed to save setting.', 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const handleCopy = (label, value) => {
    if (!value) {
      showToast(`${label} is unavailable.`, 'error');
      return;
    }
    if (Platform.OS === 'web' && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    showToast(`${label} copied: ${value}`, 'success');
  };

  const handleLogoutPress = async () => {
    setLoggingOut(true);
    try {
      await logoutApi();
      showToast('Signed out successfully.', 'success');
      setTimeout(() => onSignOut?.(), 250);
    } catch (err) {
      setLoggingOut(false);
      showToast(err.message || 'Failed to log out.', 'error');
    }
  };

  const displayName = user?.fullName || user?.name || 'User';
  const initial = (displayName || user?.username || 'U').slice(0, 1).toUpperCase();

  return (
    <SafeAreaView className="flex-1 bg-[#F1F5F9]" edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View className="bg-[#F1F5F9] border-b border-gray-200/70">
        <View
          style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-2xl bg-white border border-gray-200/80 items-center justify-center"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <Text className="text-base font-extrabold text-gray-900">
            Settings
          </Text>
          <View className="w-10 items-center justify-center">
            {loadingSettings || savingKey ? (
              <ActivityIndicator size="small" color="#2563EB" />
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 36,
          alignItems: 'center',
        }}
      >
        {loadingSettings ? (
          <SettingsSkeleton />
        ) : connectionLost ? (
          <ConnectionLost
            onRetry={() => {
              setLoadingSettings(true);
              loadSettings();
            }}
          />
        ) : (
        <View style={{ width: '100%', maxWidth: 520, gap: 16 }}>
          {/* Account Summary Card */}
          <TouchableOpacity
            onPress={() => navigation.navigate('EditProfile')}
            activeOpacity={0.85}
            className="bg-white rounded-[24px] p-4 border border-gray-100 flex-row items-center"
            style={{
              shadowColor: '#111827',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.04,
              shadowRadius: 12,
              elevation: 2,
            }}
          >
            {user?.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: '#F3F4F6',
                }}
              />
            ) : (
              <LinearGradient
                colors={['#2563EB', '#1D4ED8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text className="text-white text-lg font-extrabold">
                  {initial}
                </Text>
              </LinearGradient>
            )}

            <View className="flex-1 ml-3.5">
              <Text className="text-sm font-extrabold text-gray-900">
                {displayName}
              </Text>
              <Text className="text-xs text-gray-500 mt-0.5">
                @{user?.username} Â· {user?.email}
              </Text>
              <View className="flex-row items-center mt-1.5">
                <View className="bg-chatpie-soft px-2 py-0.5 rounded-full flex-row items-center">
                  <Ionicons
                    name={user?.authProvider === 'google' ? 'logo-google' : 'mail'}
                    size={10}
                    color="#2563EB"
                  />
                  <Text className="text-[10px] font-bold text-chatpie-primary ml-1">
                    {user?.authProvider === 'google' ? 'Google Account' : 'Email Account'}
                  </Text>
                </View>
              </View>
            </View>

            <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
          </TouchableOpacity>

          {/* Account & Security */}
          <View>
            <Text className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 px-2 mb-2">
              Account &amp; Security
            </Text>
            <View className="bg-white rounded-[24px] border border-gray-100 overflow-hidden">
              <SettingRow
                icon="person-outline"
                iconBg="#EFF6FF"
                iconColor="#2563EB"
                title="Edit Profile"
                subtitle="Name, username, bio, photo & website"
                onPress={() => navigation.navigate('EditProfile')}
              />
              <SettingRow
                icon="key-outline"
                iconBg="#EEF2FF"
                iconColor="#6366F1"
                title="Password & Sign-In"
                subtitle={
                  user?.authProvider === 'google'
                    ? 'Managed by your Google account'
                    : 'Reset or change your password'
                }
                onPress={() =>
                  showToast(
                    user?.authProvider === 'google'
                      ? 'Your account signs in securely with Google.'
                      : 'Sign out and tap "Forgot password?" to reset via OTP.',
                    'info'
                  )
                }
              />
            
            </View>
          </View>

          {/* Privacy */}
          <View>
            <Text className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 px-2 mb-2">
              Privacy
            </Text>
            <View className="bg-white rounded-[24px] border border-gray-100 overflow-hidden">
              <SettingRow
                icon="lock-closed-outline"
                iconBg="#FEF3C7"
                iconColor="#D97706"
                title="Private Account"
                subtitle="Only approved followers see your posts"
                right={
                  <Switch
                    value={prefs.privateAccount}
                    onValueChange={() => togglePref('privateAccount')}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                }
              />
              <SettingRow
                icon="ellipse"
                iconBg="#ECFDF5"
                iconColor="#10B981"
                title="Show Activity Status"
                subtitle="Let friends see when you are online"
                right={
                  <Switch
                    value={prefs.activityStatus}
                    onValueChange={() => togglePref('activityStatus')}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                }
              />
              <SettingRow
                icon="chatbox-ellipses-outline"
                iconBg="#EFF6FF"
                iconColor="#2563EB"
                title="Message Requests"
                subtitle="Allow new people to send chat requests"
                right={
                  <Switch
                    value={prefs.messageRequests}
                    onValueChange={() => togglePref('messageRequests')}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                }
                isLast
              />
            </View>
          </View>

          {/* Notifications */}
          <View>
            <Text className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 px-2 mb-2">
              Notifications &amp; Chat
            </Text>
            <View className="bg-white rounded-[24px] border border-gray-100 overflow-hidden">
              <SettingRow
                icon="notifications-outline"
                iconBg="#EFF6FF"
                iconColor="#2563EB"
                title="Push Notifications"
                subtitle="Stay updated on messages and activity"
                right={
                  <Switch
                    value={prefs.pushNotifications}
                    onValueChange={() => togglePref('pushNotifications')}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                }
              />
              <SettingRow
                icon="heart-outline"
                iconBg="#FDF2F8"
                iconColor="#DB2777"
                title="Likes & Comments"
                subtitle="Get notified when someone interacts"
                right={
                  <Switch
                    value={prefs.likesCommentsAlerts}
                    onValueChange={() => togglePref('likesCommentsAlerts')}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                }
              />
              <SettingRow
                icon="checkmark-done-outline"
                iconBg="#F3E8FF"
                iconColor="#9333EA"
                title="Read Receipts"
                subtitle="Show when you have seen messages"
                right={
                  <Switch
                    value={prefs.readReceipts}
                    onValueChange={() => togglePref('readReceipts')}
                    trackColor={{ false: '#E5E7EB', true: '#2563EB' }}
                  />
                }
                isLast
              />
            </View>
          </View>

          {/* Support & About */}
          <View>
            <Text className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 px-2 mb-2">
              Support &amp; About
            </Text>
            <View className="bg-white rounded-[24px] border border-gray-100 overflow-hidden">
              <SettingRow
                icon="share-social-outline"
                iconBg="#F3F4F6"
                iconColor="#374151"
                title="Share Profile Handle"
                subtitle={`@${user?.username || 'chatpie'}`}
                onPress={() =>
                  handleCopy('Handle', `@${user?.username || ''}`)
                }
              />
              <SettingRow
                icon="help-circle-outline"
                iconBg="#F3F4F6"
                iconColor="#374151"
                title="Help & Support"
                subtitle="Get help with your ChatPie account"
                onPress={() =>
                  showToast('Support: support@chatpie.app', 'info')
                }
              />
              <SettingRow
                icon="document-text-outline"
                iconBg="#F3F4F6"
                iconColor="#374151"
                title="Terms & Privacy Policy"
                subtitle="ChatPie community guidelines"
                onPress={() =>
                  showToast('Your data is securely stored in MongoDB.', 'info')
                }
              />
              <SettingRow
                icon="information-circle-outline"
                iconBg="#F3F4F6"
                iconColor="#374151"
                title="App Version"
                subtitle="ChatPie v1.0.0"
                isLast
              />
            </View>
          </View>

          {/* Logout */}
          <TouchableOpacity
            onPress={handleLogoutPress}
            disabled={loggingOut}
            activeOpacity={0.85}
            className="bg-red-50 border border-red-200 rounded-[22px] py-4 flex-row items-center justify-center"
          >
            {loggingOut ? (
              <ActivityIndicator size="small" color="#EF4444" />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={19} color="#EF4444" />
                <Text className="text-sm font-extrabold text-red-500 ml-2">
                  Log Out
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
