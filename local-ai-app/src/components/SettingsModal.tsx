import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SPEAKING_STYLES } from '../constants/models';
import { setGeminiApiKey } from '../services/settingsStorage';
import { SpeakingStyleId } from '../types/ai';

interface SettingsModalProps {
  visible: boolean;
  currentApiKey: string;
  speakingStyleId: SpeakingStyleId;
  autoSpeak: boolean;
  docCount: number;
  savedCount: number;
  activeModelName: string | null;
  onChangeSpeakingStyle: (id: SpeakingStyleId) => void;
  onToggleAutoSpeak: () => void;
  onOpenModels: () => void;
  onOpenKnowledgeBase: () => void;
  onOpenHistory: () => void;
  onOpenRoomChat: () => void;
  onApiKeySaved: (key: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  currentApiKey,
  speakingStyleId,
  autoSpeak,
  docCount,
  savedCount,
  activeModelName,
  onChangeSpeakingStyle,
  onToggleAutoSpeak,
  onOpenModels,
  onOpenKnowledgeBase,
  onOpenHistory,
  onOpenRoomChat,
  onApiKeySaved,
  onClose,
}) => {
  const [keyInput, setKeyInput] = useState(currentApiKey);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (visible) {
      setKeyInput(currentApiKey);
    }
  }, [visible, currentApiKey]);

  const handleSave = async () => {
    const trimmed = keyInput.trim();
    await setGeminiApiKey(trimmed);
    onApiKeySaved(trimmed);
    onClose();
  };

  const handleClear = async () => {
    setKeyInput('');
    await setGeminiApiKey('');
    onApiKeySaved('');
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Jarvis Controls</Text>
            <Text style={styles.subtitle}>Voice, style, models &amp; online mode</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#E2E8F0" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Speaking Style */}
          <Text style={styles.sectionLabel}>Gaya Bicara</Text>
          <View style={styles.styleGrid}>
            {SPEAKING_STYLES.map((style) => {
              const selected = style.id === speakingStyleId;
              return (
                <TouchableOpacity
                  key={style.id}
                  style={[styles.styleChip, selected && styles.styleChipActive]}
                  onPress={() => onChangeSpeakingStyle(style.id)}
                >
                  <Text style={[styles.styleText, selected && styles.styleTextActive]}>
                    {style.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Quick Tools */}
          <Text style={[styles.sectionLabel, { marginTop: 8 }]}>Fitur &amp; Penyimpanan</Text>
          <TouchableOpacity style={styles.rowCard} onPress={onToggleAutoSpeak}>
            <View style={styles.rowLeft}>
              <Ionicons
                name={autoSpeak ? 'volume-high' : 'volume-mute-outline'}
                size={20}
                color={autoSpeak ? '#38BDF8' : '#94A3B8'}
              />
              <View>
                <Text style={styles.rowTitle}>Auto-Speak Balasan</Text>
                <Text style={styles.rowSub}>Jarvis otomatis membacakan jawaban</Text>
              </View>
            </View>
            <View style={[styles.pillBadge, autoSpeak && styles.pillBadgeOn]}>
              <Text style={styles.pillText}>{autoSpeak ? 'ON' : 'OFF'}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.rowCard}
            onPress={() => {
              onClose();
              onOpenRoomChat();
            }}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="people-outline" size={20} color="#38BDF8" />
              <View>
                <Text style={styles.rowTitle}>Online Room Chat</Text>
                <Text style={styles.rowSub}>Ngobrol bareng teman pakai Kode Room + @Jarvis</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.rowCard}
            onPress={() => {
              onClose();
              onOpenHistory();
            }}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="chatbubbles-outline" size={20} color="#A78BFA" />
              <View>
                <Text style={styles.rowTitle}>Riwayat Percakapan</Text>
                <Text style={styles.rowSub}>{savedCount} obrolan tersimpan offline</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.rowCard}
            onPress={() => {
              onClose();
              onOpenKnowledgeBase();
            }}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="book-outline" size={20} color="#34D399" />
              <View>
                <Text style={styles.rowTitle}>Knowledge Base (RAG)</Text>
                <Text style={styles.rowSub}>{docCount} dokumen tersimpan offline</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.rowCard}
            onPress={() => {
              onClose();
              onOpenModels();
            }}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="cube-outline" size={20} color="#38BDF8" />
              <View>
                <Text style={styles.rowTitle}>Offline Models</Text>
                <Text style={styles.rowSub}>{activeModelName ?? 'Belum ada model dimuat'}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>

          {/* Gemini Online API Key */}
          <Text style={[styles.sectionLabel, { marginTop: 8 }]}>
            Gemini API Key (Untuk Mode Online / Globe ON)
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={keyInput}
              onChangeText={setKeyInput}
              placeholder="Tempel AIzaSy... (gratis di aistudio.google.com)"
              placeholderTextColor="#64748B"
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowKey((v) => !v)}>
              <Ionicons name={showKey ? 'eye-off-outline' : 'eye-outline'} size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>Simpan</Text>
            </TouchableOpacity>
            {keyInput.length > 0 && (
              <TouchableOpacity style={styles.clearBtn} onPress={handleClear}>
                <Text style={styles.clearBtnText}>Hapus</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F17',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  content: {
    padding: 16,
    gap: 10,
    paddingBottom: 36,
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  styleChipActive: {
    backgroundColor: '#0F1B2E',
    borderColor: '#38BDF8',
  },
  styleText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  styleTextActive: {
    color: '#38BDF8',
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 13,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  rowTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  pillBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  pillBadgeOn: {
    backgroundColor: '#0284C7',
  },
  pillText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 14,
    paddingVertical: 12,
  },
  eyeBtn: {
    padding: 6,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#38BDF8',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#0B0F17',
    fontWeight: '700',
    fontSize: 15,
  },
  clearBtn: {
    backgroundColor: '#7F1D1D',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  clearBtnText: {
    color: '#FECACA',
    fontWeight: '700',
    fontSize: 14,
  },
});
