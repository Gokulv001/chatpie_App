import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const FILTERS = [
  { key: 'original', label: 'Original', overlay: '' },
  { key: 'vibrant', label: 'Vibrant', overlay: 'rgba(37,99,235,0.14)' },
  { key: 'warm', label: 'Warm', overlay: 'rgba(251,146,60,0.18)' },
  { key: 'cool', label: 'Cool', overlay: 'rgba(14,165,233,0.18)' },
  { key: 'sunset', label: 'Sunset', overlay: 'rgba(244,63,94,0.16)' },
  { key: 'noir', label: 'Noir', overlay: 'rgba(15,23,42,0.38)' },
];

const TEXT_COLORS = [
  '#FFFFFF',
  '#0F172A',
  '#2563EB',
  '#0EA5E9',
  '#EF4444',
  '#F59E0B',
  '#10B981',
];

const TEXT_STYLES = [
  { key: 'classic', label: 'Classic' },
  { key: 'pill', label: 'Pill' },
  { key: 'outline', label: 'Bold' },
];

const TEXT_POSITIONS = ['top', 'center', 'bottom'];

const STICKERS = [
  '\uD83D\uDD25',
  '\u2728',
  '\u2764\uFE0F',
  '\uD83D\uDE0E',
  '\uD83C\uDFB5',
  'GOOD VIBES',
  'CHILL',
  'WEEKEND',
  'LOVE IT',
];

/**
 * Instagram-style Story Editor Modal:
 * Add text overlay (with color, style & position), stickers, mood filters & caption
 * before publishing the Moment to all followers.
 */
export default function StoryEditorModal({
  visible,
  imageUri = '',
  publishing = false,
  onClose,
  onPublish,
}) {
  const [activeTool, setActiveTool] = useState('none'); // 'none' | 'text' | 'filter' | 'sticker'
  const [filterOverlay, setFilterOverlay] = useState('');
  const [overlayText, setOverlayText] = useState('');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [textStyle, setTextStyle] = useState('pill');
  const [textPosition, setTextPosition] = useState('center');
  const [sticker, setSticker] = useState('');
  const [caption, setCaption] = useState('');

  useEffect(() => {
    if (visible) {
      setActiveTool('none');
      setFilterOverlay('');
      setOverlayText('');
      setTextColor('#FFFFFF');
      setTextStyle('pill');
      setTextPosition('center');
      setSticker('');
      setCaption('');
    }
  }, [visible, imageUri]);

  if (!imageUri) return null;

  const handleDone = () => {
    onPublish?.({
      image: imageUri,
      caption: caption.trim(),
      filterOverlay,
      textOverlay: overlayText.trim()
        ? {
            text: overlayText.trim(),
            color: textColor,
            style: textStyle,
            position: textPosition,
          }
        : null,
      sticker,
    });
  };

  const getPositionStyle = () => {
    if (textPosition === 'top') return { top: 96 };
    if (textPosition === 'bottom') return { bottom: 130 };
    return { top: '42%' };
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black">
        {/* Story Image Canvas + Filter Tint */}
        <Image
          source={{ uri: imageUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        {filterOverlay ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: filterOverlay }]}
          />
        ) : null}

        {/* Live Text Overlay Preview */}
        {overlayText.trim() ? (
          <View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 24,
                right: 24,
                alignItems: 'center',
              },
              getPositionStyle(),
            ]}
          >
            <View
              style={
                textStyle === 'pill'
                  ? {
                      backgroundColor:
                        textColor === '#FFFFFF'
                          ? 'rgba(15,23,42,0.72)'
                          : 'rgba(255,255,255,0.9)',
                      paddingHorizontal: 18,
                      paddingVertical: 9,
                      borderRadius: 16,
                    }
                  : textStyle === 'outline'
                  ? {
                      borderWidth: 2,
                      borderColor: textColor,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 14,
                      backgroundColor: 'rgba(0,0,0,0.32)',
                    }
                  : { paddingHorizontal: 10, paddingVertical: 4 }
              }
            >
              <Text
                style={{
                  color: textColor,
                  fontSize: textStyle === 'outline' ? 24 : 22,
                  fontWeight: '900',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.45)',
                  textShadowOffset: { width: 0, height: 2 },
                  textShadowRadius: 6,
                }}
              >
                {overlayText}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Live Sticker Preview */}
        {sticker ? (
          <TouchableOpacity
            onPress={() => setSticker('')}
            style={{
              position: 'absolute',
              top: 120,
              right: 22,
              backgroundColor: 'rgba(255,255,255,0.92)',
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 99,
              transform: [{ rotate: '6deg' }],
            }}
          >
            <Text style={{ fontSize: sticker.length <= 3 ? 26 : 13, fontWeight: '900', color: '#0F172A' }}>
              {sticker}
            </Text>
          </TouchableOpacity>
        ) : null}

        <SafeAreaView className="flex-1 justify-between">
          {/* Top Instagram-style Tool Bar */}
          <View className="flex-row items-center justify-between px-4 pt-3">
            <TouchableOpacity
              onPress={onClose}
              className="w-10 h-10 rounded-full bg-black/50 items-center justify-center"
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>

            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                onPress={() => setActiveTool((t) => (t === 'text' ? 'none' : 'text'))}
                className={`w-10 h-10 rounded-full items-center justify-center ${
                  activeTool === 'text' ? 'bg-chatpie-primary' : 'bg-black/50'
                }`}
              >
                <Text className="text-white text-base font-black">Aa</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  setActiveTool((t) => (t === 'sticker' ? 'none' : 'sticker'))
                }
                className={`w-10 h-10 rounded-full items-center justify-center ${
                  activeTool === 'sticker' ? 'bg-chatpie-primary' : 'bg-black/50'
                }`}
              >
                <Ionicons name="happy-outline" size={21} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  setActiveTool((t) => (t === 'filter' ? 'none' : 'filter'))
                }
                className={`w-10 h-10 rounded-full items-center justify-center ${
                  activeTool === 'filter' ? 'bg-chatpie-primary' : 'bg-black/50'
                }`}
              >
                <Ionicons name="color-wand-outline" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Editor Tools + Caption + Done Button */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View className="px-4 pb-5">
              {/* Text Editor Panel */}
              {activeTool === 'text' && (
                <View className="bg-black/70 border border-white/15 rounded-3xl p-3.5 mb-3 gap-3">
                  <TextInput
                    className="bg-white/15 border border-white/25 rounded-2xl px-4 py-2.5 text-white text-sm font-semibold"
                    placeholder="Type text on your story..."
                    placeholderTextColor="rgba(255,255,255,0.65)"
                    value={overlayText}
                    onChangeText={setOverlayText}
                    autoFocus
                    style={{ outlineStyle: 'none' }}
                  />

                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      {TEXT_COLORS.map((c) => (
                        <TouchableOpacity
                          key={c}
                          onPress={() => setTextColor(c)}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 12,
                            backgroundColor: c,
                            borderWidth: textColor === c ? 2.5 : 1,
                            borderColor:
                              textColor === c ? '#38BDF8' : 'rgba(255,255,255,0.4)',
                          }}
                        />
                      ))}
                    </View>

                    <TouchableOpacity
                      onPress={() => {
                        const idx = TEXT_POSITIONS.indexOf(textPosition);
                        setTextPosition(
                          TEXT_POSITIONS[(idx + 1) % TEXT_POSITIONS.length]
                        );
                      }}
                      className="bg-white/20 px-2.5 py-1 rounded-full"
                    >
                      <Text className="text-white text-[10px] font-bold uppercase">
                        {textPosition}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View className="flex-row gap-2">
                    {TEXT_STYLES.map((st) => (
                      <TouchableOpacity
                        key={st.key}
                        onPress={() => setTextStyle(st.key)}
                        className={`flex-1 py-1.5 rounded-full items-center ${
                          textStyle === st.key ? 'bg-chatpie-primary' : 'bg-white/15'
                        }`}
                      >
                        <Text className="text-white text-xs font-bold">
                          {st.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* Sticker Picker Strip */}
              {activeTool === 'sticker' && (
                <View className="bg-black/70 border border-white/15 rounded-3xl p-3 mb-3">
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {STICKERS.map((st) => {
                      const active = sticker === st;
                      return (
                        <TouchableOpacity
                          key={st}
                          onPress={() => setSticker(active ? '' : st)}
                          className={`px-3.5 py-2 rounded-full border ${
                            active
                              ? 'bg-chatpie-primary border-chatpie-primary'
                              : 'bg-white/15 border-white/20'
                          }`}
                        >
                          <Text className="text-white text-xs font-extrabold">
                            {st}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Filter Strip */}
              {activeTool === 'filter' && (
                <View className="bg-black/70 border border-white/15 rounded-3xl p-3 mb-3">
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 10 }}
                  >
                    {FILTERS.map((f) => {
                      const active = filterOverlay === f.overlay;
                      return (
                        <TouchableOpacity
                          key={f.key}
                          onPress={() => setFilterOverlay(f.overlay)}
                          className="items-center"
                        >
                          <View
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: 14,
                              overflow: 'hidden',
                              borderWidth: active ? 2.5 : 1,
                              borderColor: active ? '#38BDF8' : 'rgba(255,255,255,0.35)',
                            }}
                          >
                            <Image
                              source={{ uri: imageUri }}
                              style={{ width: '100%', height: '100%' }}
                              resizeMode="cover"
                            />
                            {f.overlay ? (
                              <View
                                style={[
                                  StyleSheet.absoluteFill,
                                  { backgroundColor: f.overlay },
                                ]}
                              />
                            ) : null}
                          </View>
                          <Text
                            className={`text-[10px] font-bold mt-1 ${
                              active ? 'text-sky-300' : 'text-white/80'
                            }`}
                          >
                            {f.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Caption Input + Share Done Button */}
              <View className="flex-row items-center gap-2.5">
                <TextInput
                  className="flex-1 bg-black/55 border border-white/40 rounded-full px-4 py-2.5 text-white text-sm"
                  placeholder="Add a caption..."
                  placeholderTextColor="rgba(255,255,255,0.72)"
                  value={caption}
                  onChangeText={setCaption}
                  style={{ outlineStyle: 'none' }}
                />

                <TouchableOpacity
                  onPress={handleDone}
                  disabled={publishing}
                  activeOpacity={0.86}
                  className="rounded-full overflow-hidden"
                >
                  <LinearGradient
                    colors={['#2563EB', '#0EA5E9']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{
                      paddingHorizontal: 20,
                      paddingVertical: 11,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {publishing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text className="text-white text-xs font-extrabold">
                          Done
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={14}
                          color="#FFFFFF"
                          style={{ marginLeft: 5 }}
                        />
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
