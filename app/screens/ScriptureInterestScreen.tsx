import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ImageBackground, Image } from 'react-native';
import { BlurView } from 'expo-blur';

const options = [
  { label: 'Bhagavad Gita', icon: require('../assets/gita.jpeg') },
  { label: 'Ramayana', icon: require('../assets/ramayana.webp') },
  { label: 'Mahabharata', icon: require('../assets/mahabharata.webp') },
  { label: 'Upanishads', icon: require('../assets/upanishads.avif') },
  { label: 'Puranas', icon: require('../assets/puranas.jpeg') },
  { label: 'Vedas', icon: require('../assets/vedas.jpeg') },
];

export default function ScriptureInterestScreen({ navigation }: any) {
  const [selected, setSelected] = useState<number[]>([]);
  const toggle = (idx: number) => setSelected(s => s.includes(idx) ? s.filter(i => i !== idx) : [...s, idx]);
  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={styles.title}>Which scriptures interest you most?</Text>
          <View style={styles.grid}>
            {options.map((opt, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.gridItem, selected.includes(idx) && styles.gridItemSelected]}
                onPress={() => toggle(idx)}
                activeOpacity={0.8}
              >
                <Image source={opt.icon} style={styles.icon} />
                <Text style={styles.label}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.progress}>3/7</Text>
          <TouchableOpacity style={styles.button} onPress={() => selected.length && navigation.navigate('LifeContext')} disabled={!selected.length}>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 24, width: 360 },
  gridItem: { width: 140, height: 140, margin: 10, backgroundColor: '#FAFAFA', borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EEEEEE' },
  gridItemSelected: { borderColor: '#FF9933', borderWidth: 2, backgroundColor: '#FFFFFF' },
  icon: { width: 64, height: 64, marginBottom: 12, resizeMode: 'contain' },
  label: { fontFamily: 'Cinzel-Regular', fontSize: 16, color: '#333', textAlign: 'center' },
  progress: { fontFamily: 'Cinzel-Regular', fontSize: 14, color: '#888', marginVertical: 16 },
  button: { backgroundColor: '#FF9933', borderRadius: 8, paddingVertical: 14, paddingHorizontal: 32, marginTop: 16 },
  buttonText: { color: '#FFF', fontSize: 18, fontFamily: 'Cinzel-Regular' },
}); 