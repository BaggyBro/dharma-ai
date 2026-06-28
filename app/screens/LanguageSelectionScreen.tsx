import React, { useContext } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ImageBackground } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LanguageContext } from '../App';

const LANGUAGES = [
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'हिंदी (Hindi)' },
  { key: 'ta', label: 'தமிழ் (Tamil)' },
  { key: 'te', label: 'తెలుగు (Telugu)' },
  { key: 'ml', label: 'മലയാളം (Malayalam)' },
];

export default function LanguageSelectionScreen({ navigation }: any) {
  const [selected, setSelected] = React.useState<string | null>(null);
  const { fontFamily, setLanguage } = useContext(LanguageContext);

  const handleSelect = async (lang: string) => {
    setSelected(lang);
    await AsyncStorage.setItem('preferred_language', lang);
    setLanguage(lang);
    setTimeout(() => navigation.navigate('Auth'), 400);
  };

  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        <View style={styles.container}>
          <Text style={[styles.logo, { fontFamily }]}>DharmaAI</Text>
          <Text style={[styles.title, { fontFamily }]}>Choose your preferred language / अपनी भाषा चुनें</Text>
          <FlatList
            data={LANGUAGES}
            keyExtractor={item => item.key}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.card, selected === item.key && styles.selectedCard]}
                onPress={() => handleSelect(item.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.cardText, { fontFamily }]}>{item.label}</Text>
              </TouchableOpacity>
            )}
          />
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 24,
  },
  logo: {
    fontSize: 36,
    color: '#FF9933',
    marginBottom: 16,
    textAlign: 'center',
  },
  title: {
    fontSize: 22,
    color: '#111',
    marginBottom: 32,
    textAlign: 'center',
  },
  list: {
    width: '100%',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 32,
    marginVertical: 10,
    width: 280,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  selectedCard: {
    borderColor: '#FF9933',
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
  },
  cardText: {
    fontSize: 20,
    color: '#333',
    fontWeight: '600',
  },
}); 