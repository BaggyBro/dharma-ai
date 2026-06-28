import React, { useContext, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ImageBackground, Button } from 'react-native';
import { BlurView } from 'expo-blur';
import { LanguageContext } from '../App';
import Svg, { Circle, G, Line } from 'react-native-svg';
import { Audio } from 'expo-av';

export default function VoiceMusicSampleScreen({ navigation }: any) {
  const { fontFamily } = useContext(LanguageContext);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    (async () => {
      const sound = new Audio.Sound();
      soundRef.current = sound;
      try {
        await sound.loadAsync(require('../assets/output_mixed.mp3'));
        await sound.playAsync();
      } catch (e) {
        // handle error
      }
    })();

    const unsubscribe = navigation.addListener('beforeRemove', () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    });

    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      if (unsubscribe) unsubscribe();
    };
  }, [navigation]);

  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={[styles.title, { fontFamily }]}>Experience your personalized guidance</Text>
          <View style={styles.visualizerContainer}>
            <Svg width={220} height={220}>
              <G>
                <Circle cx={110} cy={110} r={80} fill="#FFF8F0" stroke="#FF9933" strokeWidth={6} />
                {/* Simulated spectrum bars */}
                {Array.from({ length: 32 }).map((_, i) => {
                  const angle = (i / 32) * 2 * Math.PI;
                  const r1 = 80;
                  const r2 = 110;
                  const x1 = 110 + r1 * Math.cos(angle);
                  const y1 = 110 + r1 * Math.sin(angle);
                  const x2 = 110 + r2 * Math.cos(angle);
                  const y2 = 110 + r2 * Math.sin(angle);
                  return (
                    <Line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#FF9933"
                      strokeWidth={5}
                      strokeLinecap="round"
                      opacity={0.7 + 0.3 * Math.sin(i)}
                    />
                  );
                })}
              </G>
            </Svg>
          </View>
          <Text style={[styles.desc, { fontFamily }]}>This is how your spiritual guidance will sound</Text>
          <View style={{ marginTop: 32, width: '100%' }}>
            <Button title="Next" onPress={() => {
              if (soundRef.current) {
                soundRef.current.unloadAsync();
                soundRef.current = null;
              }
              navigation.navigate('Subscription');
            }} />
          </View>
        </View>
      </BlurView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: '100%', height: '100%' },
  blur: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  container: { width: '100%', alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16 },
  title: { fontSize: 24, color: '#333', marginBottom: 32, textAlign: 'center' },
  visualizerContainer: { marginVertical: 32, alignItems: 'center', justifyContent: 'center', width: 220, height: 220 },
  desc: { fontSize: 16, color: '#555', marginTop: 32, textAlign: 'center' },
}); 