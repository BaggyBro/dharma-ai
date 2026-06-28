import React from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SubscriptionScreen({ navigation }: any) {
  const handleContinue = async () => {
    await AsyncStorage.setItem('hasOnboarded', 'true');
    navigation.navigate('Home');
  };
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Subscription/Paywall Screen</Text>
      <Button title="Continue to Home" onPress={handleContinue} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 20, marginBottom: 20 },
}); 