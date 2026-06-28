import React, { useState } from 'react';
import { View, Text, StyleSheet, Switch, TouchableOpacity, ImageBackground } from 'react-native';
import { BlurView } from 'expo-blur';

const options = [
  'Daily spiritual quotes (morning)',
  'Evening reflection prompts',
  'Scripture study reminders',
  'Festival and important dates',
];

export default function NotificationsScreen({ navigation }: any) {
  const [toggles, setToggles] = useState([false, false, false, false]);
  // Placeholder for time picker
  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={styles.title}>Stay connected with daily wisdom</Text>
          {options.map((opt, idx) => (
            <View key={idx} style={styles.toggleRow}>
              <Switch value={toggles[idx]} onValueChange={v => setToggles(t => t.map((val, i) => i === idx ? v : val))} />
              <Text style={styles.optionText}>{opt}</Text>
            </View>
          ))}
          <Text style={styles.progress}>5/7</Text>
          <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('VoiceMusicSample')}>
            <Text style={styles.buttonText}>Continue</Text>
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
  toggleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  optionText: { fontFamily: 'Cinzel-Regular', fontSize: 16, color: '#333', marginLeft: 12 },
  progress: { fontFamily: 'Cinzel-Regular', fontSize: 14, color: '#888', marginVertical: 16 },
  button: { backgroundColor: '#FF9933', borderRadius: 8, paddingVertical: 14, paddingHorizontal: 32, marginTop: 16 },
  buttonText: { color: '#FFF', fontSize: 18, fontFamily: 'Cinzel-Regular' },
}); 