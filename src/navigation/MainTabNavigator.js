import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../utils/theme';
import HomeScreen from '../module/home/feed/screen/HomeScreen';
import ExploreScreen from '../module/explore/search/screen/ExploreScreen';
import CreatePostScreen from '../module/create/post/screen/CreatePostScreen';
import ChatListScreen from '../module/chat/inbox/screen/ChatListScreen';
import ProfileScreen from '../module/profile/user/screen/ProfileScreen';

const Tab = createBottomTabNavigator();
const TAB_COUNT = 5;
const CRADLE_SIZE = 72;
const BUBBLE_SIZE = 58;
const BAR_HORIZONTAL_PAD = 8;

function NotchedTabBar({ state, navigation, unreadChatCount }) {
  const { isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 6);
  const [barWidth, setBarWidth] = useState(0);

  const slideAnim = useRef(new Animated.Value(state.index)).current;
  const popAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: state.index,
        tension: 68,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(popAnim, {
          toValue: 0.9,
          duration: 70,
          useNativeDriver: true,
        }),
        Animated.spring(popAnim, {
          toValue: 1,
          tension: 120,
          friction: 7,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [popAnim, slideAnim, state.index]);

  const getIcon = (routeName, focused) => {
    if (routeName === 'HomeTab') return focused ? 'home' : 'home-outline';
    if (routeName === 'ExploreTab') return focused ? 'search' : 'search-outline';
    if (routeName === 'CreateTab') return 'add';
    if (routeName === 'ChatTab') {
      return focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
    }
    if (routeName === 'ProfileTab') return focused ? 'person' : 'person-outline';
    return 'ellipse';
  };

  const innerWidth = Math.max(0, barWidth - BAR_HORIZONTAL_PAD * 2);
  const slotWidth = innerWidth / TAB_COUNT;

  const translateX =
    slotWidth > 0
      ? slideAnim.interpolate({
          inputRange: [0, TAB_COUNT - 1],
          outputRange: [
            BAR_HORIZONTAL_PAD + slotWidth / 2 - CRADLE_SIZE / 2,
            BAR_HORIZONTAL_PAD +
              slotWidth * (TAB_COUNT - 1) +
              slotWidth / 2 -
              CRADLE_SIZE / 2,
          ],
        })
      : 0;

  const activeRoute = state.routes[state.index];
  const showActiveBadge = activeRoute?.name === 'ChatTab' && unreadChatCount > 0;

  return (
    <View
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      style={{
        backgroundColor: colors.bg,
        paddingTop: 22,
        position: 'relative',
      }}
    >
      {/* Main rounded tab bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.tabBarBg,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTopWidth: isDark ? 1 : 0,
          borderTopColor: colors.border,
          paddingHorizontal: BAR_HORIZONTAL_PAD,
          paddingBottom: bottomPad,
          height: 60 + bottomPad,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: isDark ? 0.3 : 0.06,
          shadowRadius: 12,
          elevation: 10,
        }}
      >
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const showBadge =
            route.name === 'ChatTab' && unreadChatCount > 0 && !isFocused;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              activeOpacity={0.78}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                height: 58,
              }}
            >
              {!isFocused ? (
                <View style={{ position: 'relative', alignItems: 'center' }}>
                  <Ionicons
                    name={getIcon(route.name, false)}
                    size={route.name === 'CreateTab' ? 27 : 23}
                    color={colors.textMuted}
                  />
                  {showBadge ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -10,
                        minWidth: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: colors.primary,
                        borderWidth: 2,
                        borderColor: colors.tabBarBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: 3,
                      }}
                    >
                      <Text
                        style={{
                          color: '#FFFFFF',
                          fontSize: 9,
                          fontWeight: '800',
                        }}
                      >
                        {unreadChatCount > 99 ? '99+' : unreadChatCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                // Spacer while the floating blue bubble highlights this tab
                <View style={{ width: 24, height: 24 }} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Sliding glowing accent highlight circle + carved notch cradle */}
      {barWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: CRADLE_SIZE,
            height: CRADLE_SIZE,
            borderRadius: CRADLE_SIZE / 2,
            backgroundColor: colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 7,
            transform: [{ translateX }],
          }}
        >
          <Animated.View
            style={{
              width: BUBBLE_SIZE,
              height: BUBBLE_SIZE,
              borderRadius: BUBBLE_SIZE / 2,
              overflow: 'hidden',
              transform: [{ scale: popAnim }],
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.42,
              shadowRadius: 14,
              elevation: 10,
            }}
          >
            <LinearGradient
              colors={[colors.primary, colors.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name={getIcon(activeRoute?.name, true)}
                size={activeRoute?.name === 'CreateTab' ? 30 : 25}
                color="#FFFFFF"
              />
            </LinearGradient>
          </Animated.View>

          {showActiveBadge ? (
            <View
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: '#EF4444',
                borderWidth: 2,
                borderColor: colors.bg,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 3,
              }}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 9,
                  fontWeight: '800',
                }}
              >
                {unreadChatCount > 99 ? '99+' : unreadChatCount}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

export default function MainTabNavigator({ user, onSignOut }) {
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <NotchedTabBar {...props} unreadChatCount={unreadChatCount} />
      )}
    >
      <Tab.Screen name="HomeTab">
        {(props) => (
          <HomeScreen
            {...props}
            user={user}
            unreadChatCount={unreadChatCount}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="ExploreTab" component={ExploreScreen} />
      <Tab.Screen name="CreateTab">
        {(props) => <CreatePostScreen {...props} user={user} />}
      </Tab.Screen>
      <Tab.Screen name="ChatTab">
        {(props) => (
          <ChatListScreen
            {...props}
            user={user}
            onUnreadCountChange={setUnreadChatCount}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="ProfileTab">
        {(props) => (
          <ProfileScreen {...props} user={user} onSignOut={onSignOut} />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
