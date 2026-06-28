import React from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';

export default function DeityPreferenceScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Deity/Path Preference Screen</Text>
      <Button title="Continue" onPress={() => navigation.navigate('ScriptureInterest')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 20, marginBottom: 20 },
}); 