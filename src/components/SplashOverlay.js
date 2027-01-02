import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const APP_ICON = require('../../assets/icon.png');

/**
 * 8 small assembling particles + 4 Chrome-style ring segments that fly in
 * from separate directions, rotate, and join together around the Chat bubble.
 */
const PARTICLES = [
  { startX: -140, startY: -120, color: '#2563EB', size: 10 },
  { startX: 140, startY: -115, color: '#0EA5E9', size: 9 },
  { startX: -155, startY: 30, color: '#1D4ED8', size: 8 },
  { startX: 155, startY: 25, color: '#38BDF8', size: 10 },
  { startX: -110, startY: 135, color: '#0EA5E9', size: 9 },
  { startX: 120, startY: 130, color: '#2563EB', size: 8 },
  { startX: 0, startY: -165, color: '#3B82F6', size: 9 },
  { startX: 0, startY: 165, color: '#1D4ED8', size: 9 },
];

const RING_SEGMENTS = [
  { startX: -95, startY: -95, borderTopColor: '#2563EB' },
  { startX: 95, startY: -95, borderRightColor: '#0EA5E9' },
  { startX: 95, startY: 95, borderBottomColor: '#1D4ED8' },
  { startX: -95, startY: 95, borderLeftColor: '#38BDF8' },
];

export default function SplashOverlay({ onFinish }) {
  const containerOpacity = useRef(new Animated.Value(1)).current;

  // Ring segment assembly progress
  const segmentAnims = useRef(
    RING_SEGMENTS.map(() => new Animated.Value(0))
  ).current;
  const ringRotate = useRef(new Animated.Value(0)).current;

  // Assembling particles
  const particleAnims = useRef(
    PARTICLES.map(() => new Animated.Value(0))
  ).current;

  // Center chat bubble + final logo reveal
  const bubbleScale = useRef(new Animated.Value(0.2)).current;
  const bubbleOpacity = useRef(new Animated.Value(0)).current;
  const finalIconOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.85)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;

  // Wordmark & progress bar
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(18)).current;
  const barProgress = useRef(new Animated.Value(0)).current;
  const [percent, setPercent] = useState(0);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const finishedRef = useRef(false);

  const finishOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current?.();
  };

  useEffect(() => {
    const startTime = Date.now();
    const totalMs = 1750;
    const tick = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - startTime) / totalMs);
      const next = Math.round(ratio * 100);
      setPercent(next);
      if (ratio >= 1) clearInterval(tick);
    }, 32);

    const progressAnim = Animated.timing(barProgress, {
      toValue: 1,
      duration: totalMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    progressAnim.start();

    return () => {
      clearInterval(tick);
      progressAnim.stop();
    };
  }, [barProgress]);

  useEffect(() => {
    const seq = Animated.sequence([
      // 1. Separate ring segments + particles fly in from all sides & spin to join
      Animated.parallel([
        ...segmentAnims.map((anim, i) =>
          Animated.spring(anim, {
            toValue: 1,
            tension: 44,
            friction: 7,
            delay: i * 60,
            useNativeDriver: true,
          })
        ),
        ...particleAnims.map((anim, i) =>
          Animated.timing(anim, {
            toValue: 1,
            duration: 680,
            delay: i * 40,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          })
        ),
        Animated.timing(ringRotate, {
          toValue: 1,
          duration: 850,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.parallel([
          Animated.timing(bubbleOpacity, {
            toValue: 1,
            duration: 380,
            delay: 260,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleScale, {
            toValue: 1,
            tension: 65,
            friction: 6,
            delay: 260,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 2. Snap into crisp final logo + halo ripple + wordmark enters (100% native driver)
      Animated.parallel([
        Animated.timing(finalIconOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(haloOpacity, {
            toValue: 0.65,
            duration: 120,
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0,
            duration: 620,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(haloScale, {
          toValue: 1.95,
          duration: 740,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 340,
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // 3. Smooth fade-out into live app
      Animated.delay(320),
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 340,
        useNativeDriver: true,
      }),
    ]);

    seq.start(({ finished }) => {
      if (finished) finishOnce();
    });

    // Guaranteed fallback finish after full splash animation completes
    const safetyTimer = setTimeout(finishOnce, 2900);

    return () => {
      clearTimeout(safetyTimer);
      seq.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spin = ringRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-180deg', '0deg'],
  });

  const barWidth = barProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['8%', '100%'],
  });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
        opacity: containerOpacity,
      }}
    >
      <LinearGradient
        colors={['#FFFFFF', '#EFF6FF', '#DBEAFE']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 32,
          overflow: 'hidden',
        }}
      >
        {/* Particle Assemble Stage */}
        <View
          style={{
            width: 180,
            height: 150,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 18,
          }}
        >
          {/* Assembling Particles */}
          {PARTICLES.map((p, idx) => {
            const anim = particleAnims[idx];
            return (
              <Animated.View
                key={idx}
                style={{
                  position: 'absolute',
                  width: p.size,
                  height: p.size,
                  borderRadius: p.size / 2,
                  backgroundColor: p.color,
                  opacity: anim.interpolate({
                    inputRange: [0, 0.25, 0.85, 1],
                    outputRange: [0, 1, 0.9, 0],
                  }),
                  transform: [
                    {
                      translateX: anim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [p.startX, 0],
                      }),
                    },
                    {
                      translateY: anim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [p.startY, 0],
                      }),
                    },
                    {
                      scale: anim.interpolate({
                        inputRange: [0, 0.8, 1],
                        outputRange: [1.1, 0.85, 0.3],
                      }),
                    },
                  ],
                }}
              />
            );
          })}

          {/* Expanding Halo Ripple */}
          <Animated.View
            style={{
              position: 'absolute',
              width: 108,
              height: 108,
              borderRadius: 54,
              borderWidth: 2.5,
              borderColor: '#2563EB',
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            }}
          />

          {/* Chrome-Style Segmented Round Ring Assembling */}
          <Animated.View
            style={{
              width: 108,
              height: 108,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ rotate: spin }],
            }}
          >
            {RING_SEGMENTS.map((seg, idx) => {
              const anim = segmentAnims[idx];
              return (
                <Animated.View
                  key={idx}
                  style={{
                    position: 'absolute',
                    width: 108,
                    height: 108,
                    borderRadius: 54,
                    borderWidth: 11,
                    borderTopColor: seg.borderTopColor || 'transparent',
                    borderRightColor: seg.borderRightColor || 'transparent',
                    borderBottomColor: seg.borderBottomColor || 'transparent',
                    borderLeftColor: seg.borderLeftColor || 'transparent',
                    opacity: anim.interpolate({
                      inputRange: [0, 0.3, 1],
                      outputRange: [0, 1, 1],
                    }),
                    transform: [
                      {
                        translateX: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [seg.startX, 0],
                        }),
                      },
                      {
                        translateY: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [seg.startY, 0],
                        }),
                      },
                    ],
                  }}
                />
              );
            })}

            {/* Center Chat Bubble */}
            <Animated.View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: bubbleOpacity,
                transform: [{ scale: bubbleScale }],
                shadowColor: '#2563EB',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2,
                shadowRadius: 8,
                elevation: 4,
              }}
            >
              <Ionicons name="chatbubbles" size={34} color="#2563EB" />
            </Animated.View>
          </Animated.View>

          {/* Final crisp transparent logo fades smoothly over the assembled ring */}
          <Animated.View
            style={{
              position: 'absolute',
              width: 112,
              height: 112,
              opacity: finalIconOpacity,
              shadowColor: '#2563EB',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.24,
              shadowRadius: 18,
              elevation: 8,
            }}
          >
            <Image
              source={APP_ICON}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </Animated.View>
        </View>

        {/* Wordmark */}
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          }}
        >
          <Text
            style={{
              fontSize: 34,
              fontWeight: '900',
              letterSpacing: -0.8,
              color: '#0F172A',
            }}
          >
            Chat<Text style={{ color: '#2563EB' }}>Pie</Text>
          </Text>
          <Text
            style={{
              fontSize: 13,
              fontWeight: '600',
              color: '#64748B',
              marginTop: 6,
              letterSpacing: 0.2,
            }}
          >
            Connect. Share. Shake &amp; Chat.
          </Text>
        </Animated.View>

        {/* Sweeping Blue Progress Bar + Live Percentage */}
        <View style={{ width: 172, alignItems: 'center', marginTop: 26 }}>
          <View
            style={{
              width: '100%',
              height: 5,
              borderRadius: 99,
              backgroundColor: '#CBD5E1',
              overflow: 'hidden',
            }}
          >
            <Animated.View style={{ width: barWidth, height: '100%' }}>
              <LinearGradient
                colors={['#2563EB', '#0EA5E9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1, borderRadius: 99 }}
              />
            </Animated.View>
          </View>
          <Text
            style={{
              marginTop: 8,
              fontSize: 12,
              fontWeight: '800',
              color: '#2563EB',
              letterSpacing: 0.4,
            }}
          >
            {percent}%
          </Text>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}
