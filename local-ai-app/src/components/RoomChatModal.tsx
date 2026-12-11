import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RoomMessage, roomService } from '../services/roomService';
import { getSupabaseConfig, setSupabaseConfig } from '../services/settingsStorage';

interface RoomChatModalProps {
  visible: boolean;
  onAskJarvisInRoom: (prompt: string) => Promise<string>;
  onClose: () => void;
}

const DEFAULT_SUPABASE_URL = 'https://bkwxbgmooqhzhtvhrmvi.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_Ak0uJENMUCPK_R3G8Y4l-g_42MEHg-x';

function randomRoomCode(): string {
  return `JRV-${Math.floor(1000 + Math.random() * 9000)}`;
}

export const RoomChatModal: React.FC<RoomChatModalProps> = ({
  visible,
  onAskJarvisInRoom,
  onClose,
}) => {
  const [name, setName] = useState('Boss');
  const [roomCode, setRoomCode] = useState('JARVIS-01');
  const [supabaseUrl, setSupabaseUrl] = useState(DEFAULT_SUPABASE_URL);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(DEFAULT_SUPABASE_KEY);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [memberCount, setMemberCount] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [jarvisBusy, setJarvisBusy] = useState(false);

  const listRef = useRef<FlatList<RoomMessage>>(null);

  useEffect(() => {
    if (visible) {
      getSupabaseConfig()
        .then((cfg) => {
          setSupabaseUrl(cfg.url || DEFAULT_SUPABASE_URL);
          setSupabaseAnonKey(cfg.anonKey || DEFAULT_SUPABASE_KEY);
        })
        .catch(() => {});
    } else {
      roomService.disconnect();
      setConnected(false);
      setConnecting(false);
    }
  }, [visible]);

  const handleJoin = async () => {
    if (!roomCode.trim() || !name.trim()) return;
    setErrorMsg(null);
    setConnecting(true);
    setMessages([]);

    await setSupabaseConfig(supabaseUrl, supabaseAnonKey);

    roomService.connectSupabase(
      supabaseUrl,
      supabaseAnonKey,
      roomCode,
      name,
      {
        onOpen: () => {
          setConnecting(false);
          setConnected(true);
        },
        onMessage: (msg) => {
          setMessages((prev) => [...prev, msg]);
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
        },
        onMemberCount: (count) => setMemberCount(count),
        onError: (err) => {
          setConnecting(false);
          setConnected(false);
          setErrorMsg(err);
        },
        onClose: () => {
          setConnecting(false);
          setConnected(false);
        },
      }
    );
  };

  const handleLeave = () => {
    roomService.disconnect();
    setConnected(false);
    setMessages([]);
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !connected) return;
    setDraft('');
    roomService.sendMessage(name.trim() || 'User', text, false);

    if (/@jarvis\b/i.test(text) && !jarvisBusy) {
      const prompt = text.replace(/@jarvis\b[:,]?\s*/gi, '').trim() || 'Halo!';
      setJarvisBusy(true);
      try {
        const reply = await onAskJarvisInRoom(prompt);
        roomService.sendMessage('Jarvis', reply, true);
      } catch (err: any) {
        roomService.sendMessage(
          'Jarvis',
          err?.message ?? 'Jarvis belum siap (aktifkan Mode Online atau muat model offline).',
          true
        );
      } finally {
        setJarvisBusy(false);
      }
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>
              {connected ? `Room ${roomCode.toUpperCase()}` : 'Online Room Chat'}
            </Text>
            <Text style={styles.subtitle}>
              {connected
                ? `${memberCount} orang online • Ketik @Jarvis untuk tanya AI`
                : 'Chat jarak jauh 24 jam via Supabase Free'}
            </Text>
          </View>
          <View style={styles.headerRight}>
            {connected && (
              <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
                <Text style={styles.leaveText}>Keluar</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#E2E8F0" />
            </TouchableOpacity>
          </View>
        </View>

        {!connected ? (
          <ScrollView contentContainerStyle={styles.joinBox}>
            <Text style={styles.label}>Nama Kamu</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Misal: Boss"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.label}>Kode Room</Text>
            <View style={styles.codeRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={roomCode}
                onChangeText={(t) => setRoomCode(t.toUpperCase())}
                placeholder="JARVIS-01"
                placeholderTextColor="#64748B"
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={styles.randBtn}
                onPress={() => setRoomCode(randomRoomCode())}
              >
                <Ionicons name="shuffle-outline" size={20} color="#38BDF8" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Supabase Project URL</Text>
            <TextInput
              style={styles.input}
              value={supabaseUrl}
              onChangeText={setSupabaseUrl}
              placeholder="https://xxxxx.supabase.co"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Supabase Anon Public Key</Text>
            <TextInput
              style={styles.input}
              value={supabaseAnonKey}
              onChangeText={setSupabaseAnonKey}
              placeholder="eyJhbGciOi..."
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
            />
            <Text style={styles.hint}>
              Daftar gratis tanpa kartu di supabase.com → buat project → Project Settings → Data API / API Keys. Disimpan otomatis setelah gabung.
            </Text>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            <TouchableOpacity
              style={styles.joinBtn}
              onPress={handleJoin}
              disabled={connecting}
            >
              {connecting ? (
                <ActivityIndicator color="#0B0F17" />
              ) : (
                <Text style={styles.joinBtnText}>Gabung Room</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => {
                if (item.type === 'system') {
                  return <Text style={styles.sysText}>{item.text}</Text>;
                }
                const isMe = item.sender === (name.trim() || 'User') && !item.isJarvis;
                return (
                  <View
                    style={[
                      styles.msgBubble,
                      item.isJarvis
                        ? styles.jarvisBubble
                        : isMe
                        ? styles.myBubble
                        : styles.otherBubble,
                    ]}
                  >
                    <Text style={styles.senderLabel}>
                      {item.isJarvis ? 'Jarvis (AI)' : item.sender}
                    </Text>
                    <Text style={styles.msgText}>{item.text}</Text>
                  </View>
                );
              }}
            />

            <View style={styles.composer}>
              <TextInput
                style={styles.chatInput}
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={handleSend}
                returnKeyType="send"
                placeholder={
                  jarvisBusy
                    ? 'Jarvis sedang mengetik…'
                    : 'Ketik pesan atau @Jarvis ...'
                }
                placeholderTextColor="#64748B"
              />
              <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
                <Ionicons name="arrow-up" size={20} color="#0B0F17" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F17' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  title: { fontSize: 19, fontWeight: '700', color: '#F8FAFC' },
  subtitle: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  leaveBtn: {
    backgroundColor: '#7F1D1D',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  leaveText: { color: '#FECACA', fontSize: 12, fontWeight: '700' },
  closeBtn: { padding: 6 },
  joinBox: { padding: 18, gap: 10, paddingBottom: 36 },
  label: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  input: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#F8FAFC',
    fontSize: 14,
  },
  codeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  randBtn: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    padding: 11,
    borderRadius: 12,
  },
  hint: { color: '#64748B', fontSize: 12, lineHeight: 17 },
  errorText: { color: '#F87171', fontSize: 13 },
  joinBtn: {
    backgroundColor: '#38BDF8',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  joinBtnText: { color: '#0B0F17', fontWeight: '700', fontSize: 15 },
  listContent: { padding: 14, gap: 10 },
  sysText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 12,
    marginVertical: 4,
  },
  msgBubble: {
    maxWidth: '82%',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  myBubble: { alignSelf: 'flex-end', backgroundColor: '#1D4ED8' },
  otherBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  jarvisBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#0F1B2E',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  senderLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  msgText: { color: '#F8FAFC', fontSize: 14, lineHeight: 20 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
