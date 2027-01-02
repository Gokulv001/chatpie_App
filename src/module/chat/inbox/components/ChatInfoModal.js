import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import { useAppTheme } from '../../../../utils/theme';
import {
  clearChatHistoryApi,
  fetchConversationMediaApi,
  toggleBlockUserApi,
  updateConversationSettingsApi,
} from '../api/chatApi';

const CHAT_THEMES = [
  { key: 'royal', label: 'Royal', color: '#2563EB' },
  { key: 'ocean', label: 'Ocean', color: '#0EA5E9' },
  { key: 'midnight', label: 'Midnight', color: '#334155' },
  { key: 'violet', label: 'Violet', color: '#7C3AED' },
  { key: 'sunset', label: 'Sunset', color: '#E11D48' },
];

const WALLPAPERS = [
  { key: 'default', label: 'Default', color: null },
  { key: 'navy', label: 'Navy', color: '#0A1628' },
  { key: 'plum', label: 'Plum', color: '#1B1128' },
  { key: 'forest', label: 'Forest', color: '#0B1F1B' },
];

const DISAPPEAR_OPTIONS = [
  { key: 'off', label: 'Off' },
  { key: '24h', label: '24h' },
  { key: '7d', label: '7d' },
];

const FONT_SIZES = [12, 14, 16, 18];

export default function ChatInfoModal({
  visible,
  conversationId,
  otherUser,
  otherOnline,
  isGroup,
  themeColor,
  wallpaper,
  fontSize,
  disappearMode,
  isPinned,
  isMuted,
  isBlocked,
  onClose,
  onProfile,
  onAudioCall,
  onVideoCall,
  onSearch,
  onToggleFlag,
  onUpdateSettings,
  onCleared,
  onBlockedChange,
  onToast,
}) {
  const { isDark, colors } = useAppTheme();
  const [galleryTab, setGalleryTab] = useState('media');
  const [mediaData, setMediaData] = useState({ media: [], links: [], docs: [] });
  const [loadingMedia, setLoadingMedia] = useState(false);

  useEffect(() => {
    if (!visible || !conversationId) return;
    let mounted = true;
    const load = async () => {
      setLoadingMedia(true);
      try {
        const res = await fetchConversationMediaApi(conversationId);
        if (mounted) setMediaData(res);
      } catch {
        // Non-blocking
      } finally {
        if (mounted) setLoadingMedia(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [conversationId, visible]);

  const saveSetting = async (updates, message) => {
    onUpdateSettings?.(updates);
    try {
      await updateConversationSettingsApi(conversationId, updates);
      if (message) onToast?.(message, 'success');
    } catch {
      onToast?.('Could not save chat setting.', 'error');
    }
  };

  const handleClearChat = async () => {
    try {
      await clearChatHistoryApi(conversationId);
      onCleared?.();
      onClose?.();
      onToast?.('Chat history cleared.', 'info');
    } catch {
      onToast?.('Could not clear chat.', 'error');
    }
  };

  const handleToggleBlock = async () => {
    try {
      const res = await toggleBlockUserApi(conversationId);
      onBlockedChange?.(Boolean(res?.isBlocked));
      onToast?.(res?.message || 'Updated.', 'info');
    } catch {
      onToast?.('Could not update block status.', 'error');
    }
  };

  const otherAvatar =
    otherUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      otherUser?.name || otherUser?.username || 'U'
    )}&background=2563EB&color=fff`;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity className="flex-1 bg-black/55" activeOpacity={1} onPress={onClose} />
      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          maxHeight: '88%',
          paddingTop: 12,
        }}
      >
        <View className="items-center mb-2">
          <View style={{ width: 42, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 34 }}>
          {/* Profile Header */}
          <View style={{ alignItems: 'center', paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Avatar uri={otherAvatar} size={72} online={!isGroup && otherOnline} />
            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 10 }}>
              {otherUser?.name || otherUser?.username || 'Chat'}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
              {isGroup ? otherUser?.username : `@${otherUser?.username || 'user'}`}
            </Text>

            <View className="flex-row items-center justify-center gap-6 mt-4">
              {[
                { icon: 'person-outline', label: 'Profile', onPress: onProfile, accent: false },
                { icon: 'call-outline', label: 'Audio', onPress: onAudioCall, accent: true },
                { icon: 'videocam-outline', label: 'Video', onPress: onVideoCall, accent: true },
                { icon: 'search', label: 'Search', onPress: onSearch, accent: false },
              ].map((btn) => (
                <TouchableOpacity key={btn.label} onPress={btn.onPress} style={{ alignItems: 'center' }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: btn.accent ? colors.soft : colors.cardAlt,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name={btn.icon}
                      size={20}
                      color={btn.accent ? colors.primary : colors.text}
                    />
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginTop: 5 }}>
                    {btn.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Shared Media / Links / Docs Gallery */}
          <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 14, padding: 4, marginBottom: 12 }}>
              {[
                { key: 'media', label: `Media (${mediaData.media.length})` },
                { key: 'links', label: `Links (${mediaData.links.length})` },
                { key: 'docs', label: `Docs (${mediaData.docs.length})` },
              ].map((tab) => {
                const active = galleryTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => setGalleryTab(tab.key)}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 10,
                      alignItems: 'center',
                      backgroundColor: active ? colors.card : 'transparent',
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: active ? colors.primary : colors.textMuted }}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {loadingMedia ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
            ) : galleryTab === 'media' ? (
              mediaData.media.length > 0 ? (
                <View className="flex-row flex-wrap -mx-1">
                  {mediaData.media.slice(0, 9).map((m) => (
                    <View key={m.id} style={{ width: '33.3333%', padding: 3 }}>
                      <Image
                        source={{ uri: m.mediaUrl }}
                        style={{ width: '100%', aspectRatio: 1, borderRadius: 10, backgroundColor: colors.cardAlt }}
                        resizeMode="cover"
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 12 }}>
                  No shared photos or videos yet.
                </Text>
              )
            ) : galleryTab === 'links' ? (
              mediaData.links.length > 0 ? (
                <View style={{ gap: 8 }}>
                  {mediaData.links.slice(0, 6).map((l) => (
                    <View key={l.id} style={{ backgroundColor: colors.cardAlt, borderRadius: 12, padding: 10 }}>
                      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{l.url}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{l.domain}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 12 }}>
                  No shared links yet.
                </Text>
              )
            ) : mediaData.docs.length > 0 ? (
              <View style={{ gap: 8 }}>
                {mediaData.docs.slice(0, 6).map((d) => (
                  <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 12, padding: 10 }}>
                    <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                    <Text numberOfLines={1} style={{ marginLeft: 8, fontSize: 12, fontWeight: '600', color: colors.text }}>
                      {d.fileName || 'Document'}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 12 }}>
                No shared documents yet.
              </Text>
            )}
          </View>

          {/* Chat Theme Picker (Persisted in MongoDB) */}
          <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text, marginBottom: 10 }}>Chat Theme</Text>
            <View className="flex-row items-center justify-between">
              {CHAT_THEMES.map((t) => {
                const selected = themeColor === t.color;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => saveSetting({ themeColor: t.color }, `Theme saved: ${t.label}`)}
                    style={{ alignItems: 'center' }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: t.color,
                        borderWidth: selected ? 3 : 0,
                        borderColor: isDark ? '#FFFFFF' : '#0F172A',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {selected ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
                    </View>
                    <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textMuted, marginTop: 4 }}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Wallpaper & Font Size */}
          <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 }}>
            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Wallpaper</Text>
              <View className="flex-row gap-1.5">
                {WALLPAPERS.map((w) => {
                  const active = (wallpaper || 'default') === w.key;
                  return (
                    <TouchableOpacity
                      key={w.key}
                      onPress={() => saveSetting({ wallpaper: w.key }, `Wallpaper: ${w.label}`)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: active ? colors.primary : colors.cardAlt,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : colors.textSecondary }}>
                        {w.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Font Size</Text>
              <View className="flex-row gap-1.5">
                {FONT_SIZES.map((sz) => {
                  const active = (fontSize || 14) === sz;
                  return (
                    <TouchableOpacity
                      key={sz}
                      onPress={() => saveSetting({ fontSize: sz }, `Font size: ${sz}px`)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: active ? colors.primary : colors.cardAlt,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : colors.textSecondary }}>
                        {sz}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Disappearing Messages */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="timer-outline" size={20} color={colors.text} />
              <Text style={{ marginLeft: 10, fontSize: 13, fontWeight: '700', color: colors.text }}>
                Disappearing messages
              </Text>
            </View>
            <View className="flex-row gap-1.5">
              {DISAPPEAR_OPTIONS.map((opt) => {
                const active = disappearMode === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() =>
                      saveSetting(
                        { disappearMode: opt.key },
                        opt.key === 'off' ? 'Disappearing off' : `Disappear after ${opt.label}`
                      )
                    }
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: active ? colors.primary : colors.cardAlt,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : colors.textSecondary }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Pin / Mute / Block / Clear */}
          <TouchableOpacity onPress={() => onToggleFlag?.('pin')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13 }}>
            <View className="flex-row items-center">
              <Ionicons name="pin-outline" size={20} color={colors.text} />
              <Text style={{ marginLeft: 10, fontSize: 14, fontWeight: '600', color: colors.text }}>Pin conversation</Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{isPinned ? 'On' : 'Off'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => onToggleFlag?.('mute')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13 }}>
            <View className="flex-row items-center">
              <Ionicons name="notifications-off-outline" size={20} color={colors.text} />
              <Text style={{ marginLeft: 10, fontSize: 14, fontWeight: '600', color: colors.text }}>Mute notifications</Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{isMuted ? 'On' : 'Off'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => onToggleFlag?.('archive')} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13 }}>
            <Ionicons name="archive-outline" size={20} color={colors.text} />
            <Text style={{ marginLeft: 10, fontSize: 14, fontWeight: '600', color: colors.text }}>Archive chat</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleClearChat} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13 }}>
            <Ionicons name="trash-outline" size={20} color="#F59E0B" />
            <Text style={{ marginLeft: 10, fontSize: 14, fontWeight: '700', color: '#F59E0B' }}>Clear chat history</Text>
          </TouchableOpacity>

          {!isGroup ? (
            <TouchableOpacity onPress={handleToggleBlock} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13 }}>
              <Ionicons name="ban-outline" size={20} color="#EF4444" />
              <Text style={{ marginLeft: 10, fontSize: 14, fontWeight: '700', color: '#EF4444' }}>
                {isBlocked ? 'Unblock user' : 'Block user'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
