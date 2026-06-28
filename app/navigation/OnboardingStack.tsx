import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LanguageSelectionScreen from '../screens/LanguageSelectionScreen';
import AuthScreen from '../screens/AuthScreen';
import WelcomeNameScreen from '../screens/WelcomeNameScreen';
import SpiritualBackgroundScreen from '../screens/SpiritualBackgroundScreen';
import SpiritualGoalsScreen from '../screens/SpiritualGoalsScreen';
import ScriptureInterestScreen from '../screens/ScriptureInterestScreen';
import LifeContextScreen from '../screens/LifeContextScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import VoiceMusicSampleScreen from '../screens/VoiceMusicSampleScreen';
import SubscriptionScreen from '../screens/SubscriptionScreen';
import HomeScreen from '../screens/HomeScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function OnboardingStack({ initialRouteName = 'LanguageSelection' }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRouteName}>
      <Stack.Screen name="LanguageSelection" component={LanguageSelectionScreen} />
      <Stack.Screen name="Auth" component={AuthScreen} />
      <Stack.Screen name="WelcomeName" component={WelcomeNameScreen} />
      <Stack.Screen name="SpiritualBackground" component={SpiritualBackgroundScreen} />
      <Stack.Screen name="SpiritualGoals" component={SpiritualGoalsScreen} />
      <Stack.Screen name="ScriptureInterest" component={ScriptureInterestScreen} />
      <Stack.Screen name="LifeContext" component={LifeContextScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="VoiceMusicSample" component={VoiceMusicSampleScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
} 