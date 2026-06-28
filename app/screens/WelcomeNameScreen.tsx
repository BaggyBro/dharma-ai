import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, ImageBackground, ActivityIndicator } from 'react-native';
import { supabase } from '../supabase/client';
import { BlurView } from 'expo-blur';

export default function WelcomeNameScreen({ navigation }: any) {
  const [preferredName, setPreferredName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('user_profiles')
          .select('preferred_name')
          .eq('id', user.id)
          .single();
        if (data && data.preferred_name) setPreferredName(data.preferred_name);
      }
    };
    fetchUser();
  }, []);

  const handleContinue = async () => {
    setLoading(true);
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      Alert.alert('Error', 'Could not fetch user info.');
      setLoading(false);
      return;
    }
    
    // Fixed upsert - removed email field and added updated_at
     const { error } = await supabase
       .from('user_profiles')
       .upsert([{ 
         id: user.id, 
         preferred_name: preferredName || user.email?.split('@')[0] || 'Friend', // Set a default if empty
         updated_at: new Date().toISOString()
       }], { onConflict: 'id' });
       
     if (error) {
       console.error('Error saving preferred name:', error);
       Alert.alert('Error', 'Could not save your name.');
     } else {
       navigation.navigate('SpiritualBackground');
     }
    setLoading(false);
  };

  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={styles.title}>Welcome!</Text>
          <Text style={styles.subtitle}>Let's personalize your spiritual journey</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your preferred name"
            placeholderTextColor="#888"
            value={preferredName}
            onChangeText={setPreferredName}
            autoCapitalize="words"
          />
          <TouchableOpacity
            style={styles.button}
            onPress={handleContinue}
            activeOpacity={0.8}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.buttonText}>Continue</Text>
            )}
          </TouchableOpacity>
        </View>
      </BlurView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  blur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  title: {
    fontFamily: 'Cinzel-Regular',
    fontSize: 34,
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Cinzel-Regular',
    fontSize: 18,
    color: '#555',
    marginBottom: 32,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    height: 50,
    backgroundColor: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: 'Cinzel-Regular',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#DDD',
    textAlign: 'center',
  },
  button: {
    width: '100%',
    height: 50,
    backgroundColor: '#FF9933',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: '#FFF',
    fontSize: 18,
    fontFamily: 'Cinzel-Regular',
  },
});
