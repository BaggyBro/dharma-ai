import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ImageBackground, Image } from 'react-native';
import { BlurView } from 'expo-blur';

const options = [
  { label: 'Daily spiritual guidance', icon: require('../assets/daily.png') }, // placeholder
  { label: 'Learning scriptures deeply', icon: require('../assets/learn.png') }, // placeholder
  { label: 'Deepening devotion and bhakti', icon: require('../assets/med.png') }, // placeholder
  { label: 'Understanding specific texts', icon: require('../assets/understand.png') }, // placeholder
  { label: 'Finding peace and meditation', icon: require('../assets/med.png') }, // placeholder
  { label: 'Overcoming life challenges', icon: require('../assets/challenge.png') }, // placeholder
];

export default function SpiritualGoalsScreen({ navigation }: any) {
  const [selected, setSelected] = useState<number[]>([]);
  const toggle = (idx: number) => setSelected(s => s.includes(idx) ? s.filter(i => i !== idx) : [...s, idx]);
  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={styles.title}>What are your primary spiritual goals?</Text>
          {options.map((opt, idx) => (
            <TouchableOpacity key={idx} style={[styles.tile, selected.includes(idx) && styles.tileSelected]} onPress={() => toggle(idx)} activeOpacity={0.8}>
              <Image source={opt.icon} style={styles.icon} />
              <Text style={styles.optionText}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
          <Text style={styles.progress}>2/7</Text>
          <TouchableOpacity style={styles.button} onPress={() => selected.length && navigation.navigate('ScriptureInterest')} disabled={!selected.length}>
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
  tile: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FAFAFA', borderRadius: 12, paddingVertical: 18, paddingHorizontal: 20, marginBottom: 18, width: 320, borderWidth: 1, borderColor: '#EEEEEE' },
  tileSelected: { borderColor: '#FF9933', borderWidth: 2, backgroundColor: '#FFFFFF' },
  icon: { width: 40, height: 40, marginRight: 18, resizeMode: 'contain' },
  optionText: { fontFamily: 'Cinzel-Regular', fontSize: 16, color: '#333', flex: 1, flexWrap: 'wrap' },
  progress: { fontFamily: 'Cinzel-Regular', fontSize: 14, color: '#888', marginVertical: 16 },
  button: { backgroundColor: '#FF9933', borderRadius: 8, paddingVertical: 14, paddingHorizontal: 32, marginTop: 16 },
  buttonText: { color: '#FFF', fontSize: 18, fontFamily: 'Cinzel-Regular' },
}); 