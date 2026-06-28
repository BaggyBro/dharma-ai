import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ImageBackground, Alert } from 'react-native';
import { supabase } from '../supabase/client';
import { BlurView } from 'expo-blur';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function AuthScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) {
      Alert.alert('Sign Up Error', error.message);
    } else {
      Alert.alert(
        'Sign Up Successful', 
        'Please check your email for verification link. After verifying, you can sign in.',
        [{ text: 'OK' }]
      );
      // Clear the form
      setEmail('');
      setPassword('');
    }
  };

  const handleSignIn = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      Alert.alert('Sign In Error', error.message);
    } else {
      await AsyncStorage.setItem('user_id', data.user?.id || '');
      
      // Check if user has already onboarded
      const hasOnboarded = await AsyncStorage.getItem('hasOnboarded');
      
      if (hasOnboarded === 'true') {
        // User has onboarded before, go directly to Home
        navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
      } else {
        // User needs to go through onboarding
        navigation.reset({ index: 0, routes: [{ name: 'LanguageSelection' }] });
      }
    }
  };

  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={styles.title}>Sign In / Sign Up</Text>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#888"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#888"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <TouchableOpacity style={styles.button} onPress={handleSignUp} disabled={loading}>
            <Text style={styles.buttonText}>Sign Up</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={handleSignIn} disabled={loading}>
            <Text style={styles.buttonText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </BlurView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: '100%', height: '100%' },
  blur: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  container: { width: '100%', alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16 },
  title: { fontFamily: 'Cinzel-Regular', fontSize: 24, color: '#333', marginBottom: 32, textAlign: 'center' },
  input: { width: 280, height: 50, backgroundColor: '#FFF', borderRadius: 8, paddingHorizontal: 16, fontSize: 16, fontFamily: 'Cinzel-Regular', marginBottom: 16, borderWidth: 1, borderColor: '#DDD', textAlign: 'center' },
  button: { width: 280, height: 50, backgroundColor: '#FF9933', borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  buttonText: { color: '#FFF', fontSize: 18, fontFamily: 'Cinzel-Regular' },
}); 