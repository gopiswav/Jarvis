import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  GestureResponderEvent,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chatHistoryService } from '../services/chatHistoryService';
import { SavedConversation } from '../types/ai';

interface ChatHistoryModalProps {
  visible: boolean;
  activeConversationId: string;
  onSelectConversation: (conv: SavedConversation) => void;
  onConversationDeleted: (id: string) => void;
  onNewChat: () => void;
  onCountChanged: (count: number) => void;
  onClose: () => void;
}

export const ChatHistoryModal: React.FC<ChatHistoryModalProps> = ({
  visible,
  activeConversationId,
  onSelectConversation,
  onConversationDeleted,
  onNewChat,
  onCountChanged,
  onClose,
}) => {
  const [items, setItems] = useState<SavedConversation[]>([]);

  const refresh = async () => {
    try {
      const list = await chatHistoryService.listConversations();
      setItems(list);
      onCountChanged(list.length);
    } catch (err) {
      console.error('Failed to load chat history:', err);
    }
  };

  useEffect(() => {
    if (visible) {
      refresh();
    }
  }, [visible]);

  const performDelete = async (id: string) => {
    await chatHistoryService.deleteConversation(id);
    onConversationDeleted(id);
    await refresh();
  };

  const handleDelete = (e: GestureResponderEvent, conv: SavedConversation) => {
    e.stopPropagation?.();

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Hapus percakapan "${conv.title}"?`)) {
        void performDelete(conv.id);
      }
      return;
    }

    Alert.alert('Hapus Riwayat', `Hapus percakapan "${conv.title}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => void performDelete(conv.id),
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Riwayat Percakapan</Text>
            <Text style={styles.subtitle}>Otomatis tersimpan offline di perangkat</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#E2E8F0" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <TouchableOpacity
            style={styles.newChatBtn}
            onPress={() => {
              onNewChat();
              onClose();
            }}
          >
            <Ionicons name="add-circle-outline" size={20} color="#0B0F17" />
            <Text style={styles.newChatText}>Mulai Chat Baru</Text>
          </TouchableOpacity>

          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                Belum ada percakapan tersimpan. Mulai chat dengan Jarvis dan obrolanmu akan otomatis tersimpan di sini.
              </Text>
            </View>
          ) : (
            items.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const dateStr = new Date(conv.updatedAt).toLocaleString([], {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <TouchableOpacity
                  key={conv.id}
                  style={[styles.card, isActive && styles.activeCard]}
                  onPress={() => {
                    onSelectConversation(conv);
                    onClose();
                  }}
                >
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {conv.title}
                    </Text>
                    <Text style={styles.cardMeta}>
                      {conv.messages.length} pesan • {dateStr}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={(e) => handleDelete(e, conv)}
                  >
                    <Ionicons name="trash-outline" size={19} color="#F87171" />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })
          )}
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
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#38BDF8',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 6,
  },
  newChatText: {
    color: '#0B0F17',
    fontWeight: '700',
    fontSize: 15,
  },
  emptyCard: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2937',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  activeCard: {
    borderColor: '#38BDF8',
    backgroundColor: '#0F1B2E',
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  cardMeta: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
  },
  deleteBtn: {
    padding: 6,
  },
});

