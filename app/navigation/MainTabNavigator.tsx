import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

// Placeholder imports for main app screens
import HomeScreen from '../screens/HomeScreen';
import DailyQuoteScreen from '../screens/DailyQuoteScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Tab = createBottomTabNavigator();

export default function MainTabNavigator() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="DailyQuote" component={DailyQuoteScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
} 