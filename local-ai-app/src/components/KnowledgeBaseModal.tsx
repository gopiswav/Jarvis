import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ragService } from '../services/ragService';
import { KnowledgeDoc } from '../types/ai';

interface KnowledgeBaseModalProps {
  visible: boolean;
  ragEnabled: boolean;
  onToggleRag: (enabled: boolean) => void;
  onDocsChanged: (count: number) => void;
  onClose: () => void;
}

export const KnowledgeBaseModal: React.FC<KnowledgeBaseModalProps> = ({
  visible,
  ragEnabled,
  onToggleRag,
  onDocsChanged,
  onClose,
}) => {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [saving, setSaving] = useState(false);

  const refreshDocs = async () => {
    try {
      const list = await ragService.listDocs();
      setDocs(list);
      onDocsChanged(list.length);
    } catch (err) {
      console.error('Failed to load docs:', err);
    }
  };

  useEffect(() => {
    if (visible) {
      refreshDocs();
    }
  }, [visible]);

  const handleImportFile = async () => {
    try {
      const added = await ragService.pickAndImportDocument();
      if (added) {
        await refreshDocs();
        if (!ragEnabled) onToggleRag(true);
      }
    } catch (err: any) {
      Alert.alert('Import failed', err?.message ?? 'Could not read document.');
    }
  };

  const handleAddNote = async () => {
    if (!noteBody.trim() || saving) return;
    setSaving(true);
    try {
      await ragService.addTextDocument(noteTitle || 'Quick Note', noteBody);
      setNoteTitle('');
      setNoteBody('');
      await refreshDocs();
      if (!ragEnabled) onToggleRag(true);
    } catch (err: any) {
      Alert.alert('Save failed', err?.message ?? 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (doc: KnowledgeDoc) => {
    Alert.alert('Delete Document', `Remove "${doc.title}" from offline knowledge base?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await ragService.deleteDocument(doc.id);
          await refreshDocs();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Offline Knowledge Base</Text>
            <Text style={styles.subtitle}>Local SQLite RAG — 0 extra RAM used</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#E2E8F0" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <TouchableOpacity
            style={[styles.toggleCard, ragEnabled && styles.toggleCardActive]}
            onPress={() => onToggleRag(!ragEnabled)}
          >
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleTitle}>Use Documents in Chat (RAG)</Text>
              <Text style={styles.toggleSub}>
                {ragEnabled
                  ? 'Active — relevant chunks are injected into prompts'
                  : 'Paused — AI answers without local documents'}
              </Text>
            </View>
            <Ionicons
              name={ragEnabled ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={ragEnabled ? '#34D399' : '#64748B'}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.importBtn} onPress={handleImportFile}>
            <Ionicons name="document-text-outline" size={20} color="#38BDF8" />
            <Text style={styles.importBtnText}>Import .txt / .md / .csv / .json file</Text>
          </TouchableOpacity>

          <View style={styles.noteBox}>
            <Text style={styles.sectionTitle}>Add Quick Offline Note</Text>
            <TextInput
              style={styles.titleInput}
              value={noteTitle}
              onChangeText={setNoteTitle}
              placeholder="Title (e.g. Wifi Passwords, Study Notes)"
              placeholderTextColor="#64748B"
            />
            <TextInput
              style={styles.bodyInput}
              value={noteBody}
              onChangeText={setNoteBody}
              placeholder="Paste or type text to store offline…"
              placeholderTextColor="#64748B"
              multiline
            />
            <TouchableOpacity
              style={[styles.saveBtn, (!noteBody.trim() || saving) && styles.saveBtnDisabled]}
              onPress={handleAddNote}
              disabled={!noteBody.trim() || saving}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Indexing…' : 'Save to Knowledge Base'}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Saved Documents ({docs.length})</Text>
          {docs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No documents yet. Import a text file or add a note above to ask questions about it offline.
              </Text>
            </View>
          ) : (
            docs.map((doc) => (
              <View key={doc.id} style={styles.docCard}>
                <View style={styles.docInfo}>
                  <Text style={styles.docTitle}>{doc.title}</Text>
                  <Text style={styles.docMeta}>
                    {doc.chunkCount} chunks • {doc.charCount.toLocaleString()} chars
                  </Text>
                </View>
                <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(doc)}>
                  <Ionicons name="trash-outline" size={20} color="#F87171" />
                </TouchableOpacity>
              </View>
            ))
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
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  toggleCardActive: {
    borderColor: '#065F46',
    backgroundColor: '#0A1F1A',
  },
  toggleInfo: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  toggleSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E3A5F',
    backgroundColor: '#0F172A',
    marginBottom: 18,
  },
  importBtnText: {
    color: '#38BDF8',
    fontWeight: '600',
    fontSize: 14,
  },
  noteBox: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 14,
    padding: 14,
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: '#94A3B8',
    marginBottom: 10,
  },
  titleInput: {
    backgroundColor: '#0B0F17',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
    marginBottom: 10,
  },
  bodyInput: {
    backgroundColor: '#0B0F17',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
    minHeight: 90,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  saveBtn: {
    backgroundColor: '#38BDF8',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    backgroundColor: '#1E293B',
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#0B0F17',
    fontWeight: '700',
    fontSize: 14,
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
  docCard: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2937',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  docInfo: {
    flex: 1,
    paddingRight: 10,
  },
  docTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  docMeta: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
  },
  deleteBtn: {
    padding: 6,
  },
});

