import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Image,
  Platform,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from '../../../../components/Toast';
import ConnectionLost from '../../../../components/ConnectionLost';
import { SettingsSkeleton } from '../../../../components/Skeleton';
import { FadeInView, AnimatedPressable } from '../../../../components/Motion';
import { ACCENT_LIST, useAppTheme } from '../../../../utils/theme';
import { getSettingsApi, updateSettingsApi } from '../api/profileApi';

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
  iconBg,
  iconColor,
  title,
  subtitle,
  right,
  onPress,
  isLast = false,
  colors,
}) {
  const Container = onPress ? TouchableOpacity : View;
  return (
    <Container
      onPress={onPress}
      activeOpacity={0.72}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: colors.borderSoft,
      }}
    >
      <View
        style={{
          backgroundColor: iconBg || colors.cardAlt,
          width: 38,
          height: 38,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 12,
        }}
      >
        <Ionicons name={icon} size={18} color={iconColor || colors.iconDefault} />
      </View>

      <View style={{ flex: 1, marginRight: 8 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ||
        (onPress ? (
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        ) : null)}
    </Container>
  );
}

function ModeToggle({ isDark, colors, onSelect }) {
  const [width, setWidth] = useState(0);
  const slide = useRef(new Animated.Value(isDark ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(slide, {
      toValue: isDark ? 1 : 0,
      tension: 72,
      friction: 11,
      useNativeDriver: true,
    }).start();
  }, [isDark, slide]);

  const half = Math.max(0, (width - 8) / 2);
  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [0, half],
  });

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        backgroundColor: colors.cardAlt,
        borderRadius: 18,
        padding: 4,
        position: 'relative',
      }}
    >
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 4,
            left: 4,
            width: half,
            height: 40,
            borderRadius: 14,
            backgroundColor: colors.card,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: isDark ? 0.35 : 0.08,
            shadowRadius: 6,
            elevation: 3,
            transform: [{ translateX }],
          }}
        />
      ) : null}

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onSelect('light')}
        style={{
          flex: 1,
          height: 40,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <Ionicons
          name={isDark ? 'sunny-outline' : 'sunny'}
          size={17}
          color={!isDark ? colors.primary : colors.textMuted}
        />
        <Text
          style={{
            fontSize: 13,
            fontWeight: '700',
            color: !isDark ? colors.text : colors.textMuted,
          }}
        >
          Light Mode
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onSelect('dark')}
        style={{
          flex: 1,
          height: 40,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <Ionicons
          name={isDark ? 'moon' : 'moon-outline'}
          size={16}
          color={isDark ? colors.primary : colors.textMuted}
        />
        <Text
          style={{
            fontSize: 13,
            fontWeight: '700',
            color: isDark ? colors.text : colors.textMuted,
          }}
        >
          Dark Mode
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export default function SettingsScreen({ navigation, user, onSignOut }) {
  const { isDark, accent, colors, setMode, setAccent } = useAppTheme();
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
      setPrefs((prev) => ({ ...prev, [key]: prevValue }));
      showToast(err.message || 'Failed to save setting.', 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    showToast(
      `${nextMode === 'dark' ? 'Dark' : 'Light'} Mode enabled`,
      'success'
    );
  };

  const handleAccentChange = (item) => {
    setAccent(item.key);
    showToast(`${item.label} theme applied`, 'success');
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
      await onSignOut?.();
    } finally {
      setLoggingOut(false);
    }
  };

  const displayName = user?.fullName || user?.name || 'User';
  const initial = (displayName || user?.username || 'U').slice(0, 1).toUpperCase();
  const cardStyle = {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <Toast toast={toast} onHide={() => setToast(null)} />

      {/* Header */}
      <View
        style={{
          backgroundColor: colors.headerBg,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: colors.cardAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
            Settings
          </Text>
          <View style={{ width: 40, alignItems: 'center', justifyContent: 'center' }}>
            {loadingSettings || savingKey ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 40,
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
          <View style={{ width: '100%', maxWidth: 520, gap: 18 }}>
            {/* Account Summary Card */}
            <FadeInView delay={0} duration={320}>
              <TouchableOpacity
                onPress={() => navigation.navigate('EditProfile')}
                activeOpacity={0.85}
                style={{
                  ...cardStyle,
                  padding: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                {user?.avatar ? (
                  <Image
                    source={{ uri: user.avatar }}
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 27,
                      backgroundColor: colors.cardAlt,
                    }}
                  />
                ) : (
                  <LinearGradient
                    colors={[colors.primary, colors.secondary]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 27,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
                      {initial}
                    </Text>
                  </LinearGradient>
                )}

                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                    {displayName}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                    @{user?.username} {'\u00B7'} {user?.email}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                    <View
                      style={{
                        backgroundColor: colors.soft,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 999,
                        flexDirection: 'row',
                        alignItems: 'center',
                      }}
                    >
                      <Ionicons
                        name={user?.authProvider === 'google' ? 'logo-google' : 'mail'}
                        size={10}
                        color={colors.primary}
                      />
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '700',
                          color: colors.primary,
                          marginLeft: 4,
                        }}
                      >
                        {user?.authProvider === 'google'
                          ? 'Google Account'
                          : 'Email Account'}
                      </Text>
                    </View>
                  </View>
                </View>

                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </FadeInView>

            {/* Appearance & Themes (Dark / Light + Accent Colors) */}
            <FadeInView delay={50} duration={340}>
              <View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    color: colors.textMuted,
                    paddingHorizontal: 8,
                    marginBottom: 8,
                  }}
                >
                  Appearance &amp; Themes
                </Text>
                <View style={{ ...cardStyle, padding: 14, gap: 14 }}>
                  <ModeToggle
                    isDark={isDark}
                    colors={colors}
                    onSelect={handleModeChange}
                  />

                  <View>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: colors.textSecondary,
                        marginBottom: 10,
                        paddingHorizontal: 2,
                      }}
                    >
                      App Accent Theme
                    </Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      {ACCENT_LIST.map((item) => {
                        const selected = accent === item.key;
                        return (
                          <AnimatedPressable
                            key={item.key}
                            onPress={() => handleAccentChange(item)}
                            scaleTo={0.92}
                            style={{ alignItems: 'center', width: 52 }}
                          >
                            <LinearGradient
                              colors={[item.primary, item.secondary]}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 1 }}
                              style={{
                                width: 42,
                                height: 42,
                                borderRadius: 21,
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderWidth: selected ? 3 : 0,
                                borderColor: isDark ? '#FFFFFF' : '#0F172A',
                              }}
                            >
                              {selected ? (
                                <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                              ) : null}
                            </LinearGradient>
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: selected ? '800' : '600',
                                color: selected ? colors.text : colors.textMuted,
                                marginTop: 4,
                              }}
                            >
                              {item.label}
                            </Text>
                          </AnimatedPressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              </View>
            </FadeInView>

            {/* Account & Security */}
            <FadeInView delay={90} duration={340}>
              <View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    color: colors.textMuted,
                    paddingHorizontal: 8,
                    marginBottom: 8,
                  }}
                >
                  Account &amp; Security
                </Text>
                <View style={cardStyle}>
                  <SettingRow
                    colors={colors}
                    icon="person-outline"
                    iconBg={colors.soft}
                    iconColor={colors.primary}
                    title="Edit Profile"
                    subtitle="Name, username, bio, photo & website"
                    onPress={() => navigation.navigate('EditProfile')}
                  />
                  <SettingRow
                    colors={colors}
                    icon="key-outline"
                    iconBg={isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF'}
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
                    isLast
                  />
                </View>
              </View>
            </FadeInView>

            {/* Privacy */}
            <FadeInView delay={130} duration={340}>
              <View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    color: colors.textMuted,
                    paddingHorizontal: 8,
                    marginBottom: 8,
                  }}
                >
                  Privacy
                </Text>
                <View style={cardStyle}>
                  <SettingRow
                    colors={colors}
                    icon="lock-closed-outline"
                    iconBg={isDark ? 'rgba(217,119,6,0.2)' : '#FEF3C7'}
                    iconColor="#D97706"
                    title="Private Account"
                    subtitle="Only approved followers see your posts"
                    right={
                      <Switch
                        value={prefs.privateAccount}
                        onValueChange={() => togglePref('privateAccount')}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    }
                  />
                  <SettingRow
                    colors={colors}
                    icon="ellipse"
                    iconBg={isDark ? 'rgba(16,185,129,0.2)' : '#ECFDF5'}
                    iconColor="#10B981"
                    title="Show Activity Status"
                    subtitle="Let friends see when you are online"
                    right={
                      <Switch
                        value={prefs.activityStatus}
                        onValueChange={() => togglePref('activityStatus')}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    }
                  />
                  <SettingRow
                    colors={colors}
                    icon="chatbox-ellipses-outline"
                    iconBg={colors.soft}
                    iconColor={colors.primary}
                    title="Message Requests"
                    subtitle="Allow new people to send chat requests"
                    right={
                      <Switch
                        value={prefs.messageRequests}
                        onValueChange={() => togglePref('messageRequests')}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    }
                    isLast
                  />
                </View>
              </View>
            </FadeInView>

            {/* Notifications & Chat */}
            <FadeInView delay={170} duration={340}>
              <View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    color: colors.textMuted,
                    paddingHorizontal: 8,
                    marginBottom: 8,
                  }}
                >
                  Notifications &amp; Chat
                </Text>
                <View style={cardStyle}>
                  <SettingRow
                    colors={colors}
                    icon="notifications-outline"
                    iconBg={colors.soft}
                    iconColor={colors.primary}
                    title="Push Notifications"
                    subtitle="Stay updated on messages and activity"
                    right={
                      <Switch
                        value={prefs.pushNotifications}
                        onValueChange={() => togglePref('pushNotifications')}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    }
                  />
                  <SettingRow
                    colors={colors}
                    icon="heart-outline"
                    iconBg={isDark ? 'rgba(219,39,119,0.2)' : '#FDF2F8'}
                    iconColor="#DB2777"
                    title="Likes & Comments"
                    subtitle="Get notified when someone interacts"
                    right={
                      <Switch
                        value={prefs.likesCommentsAlerts}
                        onValueChange={() => togglePref('likesCommentsAlerts')}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    }
                  />
                  <SettingRow
                    colors={colors}
                    icon="checkmark-done-outline"
                    iconBg={isDark ? 'rgba(147,51,234,0.2)' : '#F3E8FF'}
                    iconColor="#9333EA"
                    title="Read Receipts"
                    subtitle="Show when you have seen messages"
                    right={
                      <Switch
                        value={prefs.readReceipts}
                        onValueChange={() => togglePref('readReceipts')}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    }
                    isLast
                  />
                </View>
              </View>
            </FadeInView>

            {/* Support & About */}
            <FadeInView delay={210} duration={340}>
              <View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    color: colors.textMuted,
                    paddingHorizontal: 8,
                    marginBottom: 8,
                  }}
                >
                  Support &amp; About
                </Text>
                <View style={cardStyle}>
                  <SettingRow
                    colors={colors}
                    icon="share-social-outline"
                    title="Share Profile Handle"
                    subtitle={`@${user?.username || 'chatpie'}`}
                    onPress={() => handleCopy('Handle', `@${user?.username || ''}`)}
                  />
                  <SettingRow
                    colors={colors}
                    icon="help-circle-outline"
                    title="Help & Support"
                    subtitle="Get help with your ChatPie account"
                    onPress={() => showToast('Support: support@chatpie.app', 'info')}
                  />
                  <SettingRow
                    colors={colors}
                    icon="document-text-outline"
                    title="Terms & Privacy Policy"
                    subtitle="ChatPie community guidelines"
                    onPress={() =>
                      showToast('Your data is securely stored in MongoDB.', 'info')
                    }
                  />
                  <SettingRow
                    colors={colors}
                    icon="information-circle-outline"
                    title="App Version"
                    subtitle="ChatPie v1.0.0"
                    isLast
                  />
                </View>
              </View>
            </FadeInView>

            {/* Logout */}
            <FadeInView delay={240} duration={340}>
              <TouchableOpacity
                onPress={handleLogoutPress}
                disabled={loggingOut}
                activeOpacity={0.85}
                style={{
                  backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
                  borderWidth: 1,
                  borderColor: isDark ? 'rgba(239,68,68,0.35)' : '#FECACA',
                  borderRadius: 22,
                  paddingVertical: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {loggingOut ? (
                  <ActivityIndicator size="small" color="#EF4444" />
                ) : (
                  <>
                    <Ionicons name="log-out-outline" size={19} color="#EF4444" />
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '800',
                        color: '#EF4444',
                        marginLeft: 8,
                      }}
                    >
                      Log Out
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </FadeInView>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
