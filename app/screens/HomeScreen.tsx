import React, { useContext, useRef, useState, useEffect } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  View, Text, ImageBackground, TextInput, TouchableOpacity,
  FlatList, KeyboardAvoidingView, Platform, ActivityIndicator,
  Animated, Dimensions, Alert, StyleSheet
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LanguageContext } from '../App';
import { Ionicons } from '@expo/vector-icons';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import Slider from '@react-native-community/slider';

// SUPABASE
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
const flaskUrl = process.env.EXPO_PUBLIC_FLASK_URL || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

type Message = {
  id: string;
  type: 'user' | 'ai';
  text: string;
  audioUrl?: string;
  status?: 'pending' | 'complete' | 'error';
};

export default function HomeScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { fontFamily } = useContext(LanguageContext);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // For sidebar
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(-Dimensions.get('window').width * 0.7)).current;
  
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [conversations, setConversations] = useState<{ id: string, title: string }[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [sidebarUsername, setSidebarUsername] = useState('');

  // Keep track of polling intervals
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // --- Load user_id (and fetch chat history from supabase) ---
  useEffect(() => {
    const setupUser = async () => {
      const id = await AsyncStorage.getItem('user_id');
      setUserId(id);
    };
    setupUser();
    return () => { 
      if (sound) sound.unloadAsync(); 
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    }
  }, []);

  // --- Fetch conversations for user ---
  useEffect(() => {
    if (!userId) return;
    const fetchConversations = async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select('id, title')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (!error && data) setConversations(data);
    };
    fetchConversations();
  }, [userId]);

  // --- Fetch messages for active conversation ---
  const fetchMessages = async (conversationId: string | null) => {
    if (!conversationId) return setMessages([]);
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    if (error) { 
      console.error('Error fetching messages:', error);
      setMessages([]); 
      return; 
    }
    let combined: Message[] = [];
    for (let row of data || []) {
      // User message
      if (row.query_text) {
        combined.push({
          id: String(row.id) + '_user',
          type: 'user',
          text: row.query_text,
          status: row.status
        });
      }
      // AI message (if present)
      if (row.guidance_text || row.status === 'pending' || row.status === 'error') {
        combined.push({
          id: String(row.id) + '_ai',
          type: 'ai',
          text: row.status === 'pending' ? 'Generating...' : (row.status === 'error' ? 'Error fetching guidance' : (row.guidance_text || 'No guidance yet.')),
          audioUrl: row.audio_url ?? undefined,
          status: row.status
        });
      }
    }
    setMessages(combined);
  };

  useEffect(() => {
    fetchMessages(activeConversationId);
  }, [activeConversationId]);

  // --- New Chat ---
  const startNewChat = async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('conversations')
      .insert([{ user_id: userId, title: 'New Chat' }])
      .select('id')
      .single();
    if (!error && data && typeof data.id === 'string') {
      setActiveConversationId(data.id);
      setMessages([]);
      setConversations(prev => ([{ id: String(data.id), title: 'New Chat' }, ...prev.filter(c => typeof c.id === 'string')]));
    }
  };

  // --- Send Message ---
  const sendMessage = async () => {
    if (!input.trim() || !userId || loading) return;
    setLoading(true);
    
    // Clear any existing polling
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    
    let conversationId = activeConversationId;
    if (!conversationId) {
      const { data, error } = await supabase
        .from('conversations')
        .insert([{ user_id: userId, title: input }])
        .select('id')
        .single();
      if (error || !data || typeof data.id !== 'string') {
        setLoading(false);
        Alert.alert('Error creating conversation');
        return;
      }
      conversationId = data.id;
      setActiveConversationId(conversationId);
      setConversations(prev => ([{ id: String(conversationId), title: input }, ...prev.filter(c => typeof c.id === 'string')]));
    }
    
    const queryText = input;
    setInput('');
    
    // Add temporary pending messages to the UI for immediate feedback.
    const tempUserId = `temp_user_${Date.now()}`;
    const tempAiId = `temp_ai_${Date.now()}`;
    
    setMessages(prev => [
      ...prev,
      { id: tempUserId, type: 'user', text: queryText, status: 'pending' },
      { id: tempAiId, type: 'ai', text: 'Generating...', status: 'pending' }
    ]);
    
    setTimeout(() => flatListRef.current?.scrollToEnd?.({ animated: true }), 100);
    
    try {
      const backendPayload = {
        user_id: userId,
        query: queryText,
        language: 'Hindi',
        include_audio: true,
        conversation_id: conversationId
      };
      
      console.log('Sending request to backend...');
      const res = await fetch(flaskUrl + '/guidance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(backendPayload)
      });
      
      const responseJson = await res.json();
      console.log('Backend response:', responseJson);
      
      if (!res.ok || !responseJson.success) {
        setLoading(false);
        Alert.alert('Backend error', responseJson.error || 'Unknown error');
        // Remove temporary messages
        setMessages(prev => prev.filter(msg => msg.id !== tempUserId && msg.id !== tempAiId));
        return;
      }
      
      const messageId = responseJson.message_id;
      console.log('Message ID from backend:', messageId);
      
      // Start polling for the specific message
      if (messageId && conversationId) {
        pollForUpdate(messageId, conversationId, tempUserId, tempAiId);
      }
      
    } catch (e) {
      console.error('Network error:', e);
      setLoading(false);
      Alert.alert('Network error', String(e));
      // Remove temporary messages
      setMessages(prev => prev.filter(msg => msg.id !== tempUserId && msg.id !== tempAiId));
    }
  };

  // --- Poll for AI response and update chat ---
  const pollForUpdate = async (messageId: string, conversationId: string, tempUserId: string, tempAiId: string) => {
    console.log(`Starting polling for message ${messageId}`);
    
    const pollFunction = async () => {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('id', messageId)
          .single();
          
        console.log('Polling result:', { data, error });
        
        if (error) {
          console.error('Polling error:', error);
          return;
        }
        
        if (data && (data.status === 'complete' || data.status === 'error')) {
          console.log('Message completed, stopping polling');
          setLoading(false);
          
          // Clear the polling interval
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          
          // Remove temporary messages and fetch fresh data
          setMessages(prev => prev.filter(msg => msg.id !== tempUserId && msg.id !== tempAiId));
          
          // Fetch the complete message list to ensure we have the latest data
          await fetchMessages(conversationId);
          
          // Play audio if available
          if (data.audio_url && data.status === 'complete') {
            playAudio(data.audio_url, messageId + '_ai');
          }
        }
      } catch (e) {
        console.error('Polling exception:', e);
      }
    };
    
    // Start polling every 2 seconds
    pollingIntervalRef.current = setInterval(pollFunction, 2000);
    
    // Also run it immediately
    pollFunction();
  };

  // --- Play audio on demand ---
  const playAudio = async (audioUrl: string, messageId: string) => {
    try {
      if (sound) {
        await sound.unloadAsync();
        setSound(null);
      }
      const { sound: newSound } = await Audio.Sound.createAsync({ uri: audioUrl });
      setSound(newSound);
      setPlayingId(messageId);
      await newSound.playAsync();
      newSound.setOnPlaybackStatusUpdate(status => {
        if (status.isLoaded && status.didJustFinish) {
          setPlayingId(null);
          newSound.unloadAsync();
        }
      });
    } catch (e) {
      console.error('Audio playback error:', e);
      setPlayingId(null);
      Alert.alert('Failed to play audio');
    }
  };

  // ---- Sidebar open/close ----
  const openSidebar = () => {
    setSidebarOpen(true);
    Animated.timing(sidebarAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: false
    }).start();
  };
  
  const closeSidebar = () => {
    Animated.timing(sidebarAnim, {
      toValue: -Dimensions.get('window').width * 0.7,
      duration: 250,
      useNativeDriver: false
    }).start(() => setSidebarOpen(false));
  };

  // --- Fetch user profile for sidebar ---
  useEffect(() => {
    const fetchSidebarUser = async () => {
      if (!userId) return;
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('preferred_name')
        .eq('id', userId)
        .single();
      if (profile && profile.preferred_name) {
        setSidebarUsername(profile.preferred_name);
      } else if (userId) {
        // fallback: use part of userId
        setSidebarUsername(userId.slice(0, 8));
      }
    };
    fetchSidebarUser();
  }, [userId]);

  // ---- Main Render ----
  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.type === 'user';
    return (
      <View style={[styles.bubbleRow, isUser ? styles.userRow : styles.aiRow]}>
        <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[styles.bubbleText, { fontFamily }]}>{item.text}</Text>
            {!isUser && item.audioUrl && item.status === 'complete' && (
              <View style={{ width: '100%', marginTop: 8, alignItems: 'flex-start' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TouchableOpacity
                    style={{ marginRight: 8 }}
                    onPress={() => {
                      if (playingId === item.id) {
                        if (sound) sound.pauseAsync();
                        setPlayingId(null);
                      } else {
                        playAudio(item.audioUrl!, item.id);
                      }
                    }}
                  >
                    <Ionicons
                      name={playingId === item.id ? 'pause-circle' : 'play-circle'}
                      size={32}
                      color="#B8860B"
                    />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#FFF8F0', borderRadius: 8, borderWidth: 1, borderColor: '#B8860B', paddingHorizontal: 12, paddingVertical: 4 }}
                  onPress={() => playAudio(item.audioUrl!, item.id)}
                >
                  <Text style={{ color: '#B8860B', fontSize: 14 }}>Reset</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <ImageBackground source={require('../assets/om.jpg')} style={styles.bg} resizeMode="cover">
      <BlurView intensity={70} style={styles.blur} tint="light">
        {sidebarOpen && (
          <TouchableOpacity
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 10 }}
            activeOpacity={1}
            onPress={closeSidebar}
          />
        )}
        <Animated.View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: Dimensions.get('window').width * 0.7,
          height: '100%',
          backgroundColor: '#FFF8F0',
          zIndex: 20,
          elevation: 8,
          shadowColor: '#000',
          shadowOpacity: 0.15,
          shadowRadius: 8,
          transform: [{ translateX: sidebarAnim }],
          paddingTop: 60,
          paddingHorizontal: 24
        }}>
          <Text style={{ fontSize: 22, fontWeight: 'bold', color: '#B8860B', marginBottom: 24 }}>Chats</Text>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24, backgroundColor: '#FFF8F0', borderRadius: 8, borderWidth: 1, borderColor: '#E5C07B', padding: 12 }}
            onPress={async () => { await startNewChat(); closeSidebar(); }}
          >
            <Ionicons name="add-circle-outline" size={24} color="#B8860B" style={{ marginRight: 12 }} />
            <Text style={{ fontSize: 16, color: '#B8860B' }}>New Chat</Text>
          </TouchableOpacity>
          {conversations.map(conv => (
            <TouchableOpacity key={conv.id} onPress={() => { setActiveConversationId(conv.id); closeSidebar(); }}>
              <Text style={{ fontSize: 16, marginBottom: 16, color: activeConversationId === conv.id ? '#FF9933' : '#333' }} numberOfLines={1}>
                {conv.title || 'Untitled'}
              </Text>
            </TouchableOpacity>
          ))}
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}
            onPress={() => {
              closeSidebar();
              (navigation as any).navigate('Settings');
            }}
          >
            <Ionicons name="settings-outline" size={28} color="#B8860B" style={{ marginRight: 12 }} />
            <Text style={{ fontSize: 16, color: '#B8860B', fontWeight: 'bold' }}>{sidebarUsername}</Text>
          </TouchableOpacity>
        </Animated.View>
        <KeyboardAvoidingView style={{ flex: 1, width: '100%' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            <TouchableOpacity onPress={openSidebar} style={{ padding: 8 }}>
              <Ionicons name="menu" size={32} color="#B8860B" />
            </TouchableOpacity>
          </View>
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => String(item.id)}
            contentContainerStyle={styles.chatArea}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd?.({ animated: true })}
          />
          <View style={styles.inputBar}>
            <TextInput
              style={[styles.input, { fontFamily }]}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={sendMessage}
              returnKeyType="send"
              editable={!loading}
            />
            <TouchableOpacity style={styles.micBtn} disabled={loading}>
              <Ionicons name="mic" size={24} color="#B8860B" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.sendBtn} onPress={sendMessage} disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons name="send" size={24} color="#FFF" />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </BlurView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: '100%', height: '100%' },
  blur: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 36, paddingBottom: 12, paddingHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.15)', zIndex: 5 },
  logoCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255, 215, 0, 0.15)', alignItems: 'center', justifyContent: 'center', marginRight: 12, borderWidth: 2, borderColor: '#B8860B' },
  logoText: { fontSize: 28, color: '#B8860B', fontWeight: 'bold' },
  headerTitle: { fontSize: 22, color: '#B8860B', letterSpacing: 1 },
  chatArea: { padding: 16, paddingBottom: 80 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 16 },
  userRow: { justifyContent: 'flex-end' },
  aiRow: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '75%', padding: 14, borderRadius: 22, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  userBubble: { backgroundColor: '#FFF8F0', alignSelf: 'flex-end', borderTopRightRadius: 4, borderTopLeftRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 8, borderWidth: 1, borderColor: '#E5C07B' },
  aiBubble: { backgroundColor: '#F9E79F', alignSelf: 'flex-start', borderTopLeftRadius: 4, borderTopRightRadius: 22, borderBottomRightRadius: 22, borderBottomLeftRadius: 8, borderWidth: 1, borderColor: '#B8860B' },
  bubbleText: { fontSize: 16, color: '#333' },
  playBtn: { marginLeft: 8, alignSelf: 'center' },
  inputBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 24, margin: 16, paddingHorizontal: 12, paddingVertical: 6, shadowColor: '#B8860B', shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 },
  input: { flex: 1, fontSize: 16, color: '#333', paddingVertical: 8, paddingHorizontal: 12, backgroundColor: 'transparent' },
  micBtn: { padding: 8, marginRight: 4 },
  sendBtn: { backgroundColor: '#B8860B', borderRadius: 18, padding: 8, marginLeft: 4 },
});