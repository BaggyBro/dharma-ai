import 'react-native-url-polyfill/auto';
import { NavigationContainer } from '@react-navigation/native';
import OnboardingStack from './navigation/OnboardingStack';
import { useFonts } from 'expo-font';
import { Text, View, ActivityIndicator, StyleSheet } from 'react-native';
import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase/client';
import type { Session } from '@supabase/supabase-js';

export const LanguageContext = createContext({
  language: 'en',
  fontFamily: 'Cinzel-Regular',
  setLanguage: (lang: string) => {},
});

export default function App() {
  const [fontsLoaded] = useFonts({
    'Cinzel-Regular': require('./assets/fonts/Cinzel-Regular.ttf'),
    'NotoSerifDevanagari': require('./assets/fonts/NotoSerifDevanagari-VariableFont_wdth,wght.ttf'),
  });
  const [language, setLanguage] = useState('en');
  const [fontFamily, setFontFamily] = useState('Cinzel-Regular');
  const [initialRoute, setInitialRoute] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      const lang = await AsyncStorage.getItem('preferred_language');
      if (lang) setLanguage(lang);
    })();
  }, []);

  useEffect(() => {
    if (language === 'hi') {
      setFontFamily('NotoSerifDevanagari');
    } else {
      setFontFamily('Cinzel-Regular');
    }
  }, [language]);

  useEffect(() => {
    // Check session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      console.log('[DEBUG] getSession result:', session);
    });
    // Listen for auth state changes
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      console.log('[DEBUG] onAuthStateChange:', session);
    });
    // Check onboarding flag
    AsyncStorage.getItem('hasOnboarded').then(flag => {
      setHasOnboarded(flag === 'true');
      console.log('[DEBUG] hasOnboarded flag:', flag);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    console.log('[DEBUG] session:', session, 'hasOnboarded:', hasOnboarded);
    if (session !== null && hasOnboarded !== null) {
      if (session && hasOnboarded) {
        setInitialRoute('Home');
        console.log('[DEBUG] Setting initialRoute to Home');
      } else if (!hasOnboarded) {
        setInitialRoute('LanguageSelection');
        console.log('[DEBUG] Setting initialRoute to LanguageSelection');
      } else {
        setInitialRoute('Auth');
        console.log('[DEBUG] Setting initialRoute to Auth');
      }
    }
  }, [session, hasOnboarded]);

  // Fallback: if initialRoute is still null after 2 seconds, force LanguageSelection
  useEffect(() => {
    if (!initialRoute) {
      const timeout = setTimeout(() => {
        if (!initialRoute) {
          setInitialRoute('LanguageSelection');
          console.log('[DEBUG] Fallback: Forcing initialRoute to LanguageSelection');
        }
      }, 2000);
      return () => clearTimeout(timeout);
    }
  }, [initialRoute]);

  if (!initialRoute) {
    // Show splash/loading
    console.log('[DEBUG] Showing splash/loading screen. initialRoute:', initialRoute);
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#FF9933" />
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <LanguageContext.Provider value={{ language, fontFamily, setLanguage }}>
      <NavigationContainer>
        <OnboardingStack initialRouteName={initialRoute || 'LanguageSelection'} />
      </NavigationContainer>
    </LanguageContext.Provider>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
