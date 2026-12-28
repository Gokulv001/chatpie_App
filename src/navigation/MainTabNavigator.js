import React, { useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../module/home/feed/screen/HomeScreen';
import ExploreScreen from '../module/explore/search/screen/ExploreScreen';
import CreatePostScreen from '../module/create/post/screen/CreatePostScreen';
import ChatListScreen from '../module/chat/inbox/screen/ChatListScreen';
import ProfileScreen from '../module/profile/user/screen/ProfileScreen';

const Tab = createBottomTabNavigator();

export default function MainTabNavigator({ user, onSignOut }) {
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: '#2563EB',
        tabBarInactiveTintColor: '#6B7280',
        tabBarStyle: {
          height: 58,
          backgroundColor: '#FFFFFF',
          borderTopColor: '#F3F4F6',
          borderTopWidth: 1,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName = 'home-outline';
          if (route.name === 'HomeTab') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'ExploreTab') {
            iconName = focused ? 'search' : 'search-outline';
          } else if (route.name === 'CreateTab') {
            iconName = focused ? 'add-circle' : 'add-circle-outline';
          } else if (route.name === 'ChatTab') {
            iconName = focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
          } else if (route.name === 'ProfileTab') {
            iconName = focused ? 'person-circle' : 'person-circle-outline';
          }
          return (
            <Ionicons
              name={iconName}
              size={route.name === 'CreateTab' ? size + 4 : size + 1}
              color={color}
            />
          );
        },
      })}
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
      <Tab.Screen
        name="ChatTab"
        options={{
          tabBarBadge: unreadChatCount > 0 ? unreadChatCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: '#2563EB',
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '700',
          },
        }}
      >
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
