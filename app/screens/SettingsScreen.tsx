import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../supabase/client';

export default function SettingsScreen() {
  const navigation = useNavigation();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email || '');
        // Try to get preferred_name from user_profiles
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('preferred_name')
          .eq('id', user.id)
          .single();
        if (profile && profile.preferred_name) {
          setUsername(profile.preferred_name);
        } else {
          setUsername(user.email?.split('@')[0] || 'User');
        }
      }
    };
    fetchUser();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
  };

  const handleBack = () => {
    (navigation as any).navigate('Home', { openSidebar: true });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
          <Ionicons name={"arrow-back" as any} size={28} color="#B8860B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>
      <View style={styles.list}>
        <View style={styles.listItem}>
          <Ionicons name={"person-circle-outline" as any} size={28} color="#B8860B" style={styles.icon} />
          <Text style={styles.listText}>{username}</Text>
        </View>
        <View style={styles.listItem}>
          <Ionicons name={"mail-outline" as any} size={28} color="#B8860B" style={styles.icon} />
          <Text style={styles.listText}>{email}</Text>
        </View>
      </View>
      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Ionicons name={"log-out-outline" as any} size={24} color="#B8860B" style={styles.icon} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F0', paddingTop: 48 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 32 },
  backBtn: { marginRight: 12, padding: 4 },
  headerTitle: { fontSize: 22, color: '#B8860B', fontWeight: 'bold' },
  list: { marginHorizontal: 24, marginBottom: 32 },
  listItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  icon: { marginRight: 16 },
  listText: { fontSize: 18, color: '#333' },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 'auto', marginHorizontal: 24, paddingVertical: 12, borderTopWidth: 1, borderColor: '#E5C07B' },
  signOutText: { fontSize: 18, color: '#B8860B', marginLeft: 12 },
}); 