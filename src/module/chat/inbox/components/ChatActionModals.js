import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../../../../components/Avatar';
import { useAppTheme } from '../../../../utils/theme';
import { fetchConversationsApi, forwardMessageApi } from '../api/chatApi';

export function PollCreatorModal({ visible, onClose, onCreate }) {
  const { colors } = useAppTheme();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  const handleSubmit = () => {
    const cleanQ = question.trim();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!cleanQ || cleanOpts.length < 2) return;
    onCreate?.({ question: cleanQ, options: cleanOpts });
    setQuestion('');
    setOptions(['', '']);
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity className="flex-1 bg-black/55" activeOpacity={1} onPress={onClose} />
      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: 20,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <View className="items-center mb-3">
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
        </View>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 12 }}>
          Create Poll
        </Text>
        <TextInput
          style={{
            backgroundColor: colors.inputBg,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 11,
            fontSize: 14,
            color: colors.text,
            marginBottom: 10,
            outlineStyle: 'none',
          }}
          placeholder="Ask a question..."
          placeholderTextColor={colors.textMuted}
          value={question}
          onChangeText={setQuestion}
        />
        {options.map((opt, idx) => (
          <TextInput
            key={idx}
            style={{
              backgroundColor: colors.inputBg,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 10,
              fontSize: 13,
              color: colors.text,
              marginBottom: 8,
              outlineStyle: 'none',
            }}
            placeholder={`Option ${idx + 1}`}
            placeholderTextColor={colors.textMuted}
            value={opt}
            onChangeText={(val) =>
              setOptions((prev) => prev.map((x, i) => (i === idx ? val : x)))
            }
          />
        ))}
        {options.length < 5 ? (
          <TouchableOpacity
            onPress={() => setOptions((prev) => [...prev, ''])}
            style={{ alignSelf: 'flex-start', marginBottom: 14 }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
              + Add option
            </Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          onPress={handleSubmit}
          style={{
            backgroundColor: colors.primary,
            borderRadius: 999,
            paddingVertical: 13,
            alignItems: 'center',
          }}
        >
          <Text className="text-white font-extrabold text-sm">Send Poll</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

export function ForwardModal({ visible, message, onClose, onForwarded }) {
  const { colors } = useAppTheme();
  const [chats, setChats] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSelected([]);
    setLoading(true);
    fetchConversationsApi({ tab: 'all' })
      .then((res) => setChats(res.conversations || []))
      .catch(() => setChats([]))
      .finally(() => setLoading(false));
  }, [visible]);

  const handleSend = async () => {
    if (!message || selected.length === 0) return;
    setSending(true);
    try {
      const res = await forwardMessageApi(message.id, selected);
      onForwarded?.(res?.message || 'Forwarded!');
      onClose?.();
    } catch {
      onForwarded?.('Could not forward message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity className="flex-1 bg-black/55" activeOpacity={1} onPress={onClose} />
      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          maxHeight: '72%',
          padding: 18,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <View className="items-center mb-3">
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
        </View>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 10 }}>
          Forward message
        </Text>
        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 28 }} />
        ) : (
          <FlatList
            data={chats}
            keyExtractor={(c) => c.id}
            style={{ maxHeight: 300 }}
            renderItem={({ item }) => {
              const active = selected.includes(item.conversationId);
              return (
                <TouchableOpacity
                  onPress={() =>
                    setSelected((prev) =>
                      prev.includes(item.conversationId)
                        ? prev.filter((id) => id !== item.conversationId)
                        : [...prev, item.conversationId]
                    )
                  }
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}
                >
                  <Avatar
                    uri={
                      item.user?.avatar ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        item.user?.name || 'U'
                      )}&background=2563EB&color=fff`
                    }
                    size={40}
                  />
                  <Text style={{ flex: 1, marginLeft: 12, fontSize: 14, fontWeight: '700', color: colors.text }}>
                    {item.user?.name}
                  </Text>
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={active ? colors.primary : colors.textMuted}
                  />
                </TouchableOpacity>
              );
            }}
          />
        )}
        <TouchableOpacity
          disabled={sending || selected.length === 0}
          onPress={handleSend}
          style={{
            marginTop: 12,
            backgroundColor: selected.length > 0 ? colors.primary : colors.cardAlt,
            borderRadius: 999,
            paddingVertical: 13,
            alignItems: 'center',
          }}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={{ color: selected.length > 0 ? '#FFFFFF' : colors.textMuted, fontWeight: '800', fontSize: 14 }}>
              Forward ({selected.length})
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

export function MessageInfoModal({ visible, message, onClose }) {
  const { colors } = useAppTheme();
  if (!message) return null;
  const sentAt = message.createdAt
    ? new Date(message.createdAt).toLocaleString()
    : message.time;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity className="flex-1 bg-black/55 justify-center items-center px-6" activeOpacity={1} onPress={onClose}>
        <View style={{ width: '100%', maxWidth: 340, backgroundColor: colors.card, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 10 }}>
            Message Info
          </Text>
          <View style={{ backgroundColor: colors.cardAlt, borderRadius: 14, padding: 12, marginBottom: 14 }}>
            <Text style={{ fontSize: 13, color: colors.text }}>{message.text || message.type}</Text>
          </View>
          <View style={{ gap: 8 }}>
            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Sent</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{sentAt}</Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Delivered to</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                {(message.deliveredTo || []).length} user(s)
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Seen by</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#38BDF8' }}>
                {(message.seenBy || []).length} user(s)
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export function ViewOnceViewerModal({ mediaUrl, onClose }) {
  return (
    <Modal visible={Boolean(mediaUrl)} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black items-center justify-center">
        <TouchableOpacity
          onPress={onClose}
          className="absolute top-12 right-5 z-10 w-10 h-10 rounded-full bg-white/15 items-center justify-center"
        >
          <Ionicons name="close" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        {mediaUrl ? (
          <Image
            source={{ uri: mediaUrl }}
            style={{ width: '100%', height: '80%' }}
            resizeMode="contain"
          />
        ) : null}
        <Text className="text-white/70 text-xs mt-4">
          View-once photo · Closes permanently when dismissed
        </Text>
      </View>
    </Modal>
  );
}
