import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CURATED_MODELS } from '../constants/models';
import {
  deleteInstalledModel,
  downloadModel,
  formatBytes,
  importLocalModel,
  listInstalledModels,
} from '../services/modelStorage';
import { DownloadProgressState, InstalledModel, ModelSpec } from '../types/ai';

interface ModelManagerModalProps {
  visible: boolean;
  activeModel: InstalledModel | null;
  activeSpeechModel: InstalledModel | null;
  isLoadingModel: boolean;
  onClose: () => void;
  onSelectModel: (model: InstalledModel) => Promise<void>;
  onUnloadModel: (category: 'chat' | 'speech') => Promise<void>;
}

export const ModelManagerModal: React.FC<ModelManagerModalProps> = ({
  visible,
  activeModel,
  activeSpeechModel,
  isLoadingModel,
  onClose,
  onSelectModel,
  onUnloadModel,
}) => {
  const [installed, setInstalled] = useState<InstalledModel[]>([]);
  const [downloadState, setDownloadState] = useState<DownloadProgressState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const refreshInstalled = async () => {
    try {
      const list = await listInstalledModels();
      setInstalled(list);
    } catch (err) {
      console.error('Failed to list installed models:', err);
    }
  };

  useEffect(() => {
    if (visible) {
      refreshInstalled();
    }
  }, [visible]);

  const handleDownload = async (spec: ModelSpec) => {
    if (downloadState) {
      Alert.alert('Download in progress', 'Please wait or cancel the current download first.');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setDownloadState({
      modelId: spec.id,
      progress: 0,
      bytesWritten: 0,
      totalBytes: spec.sizeBytes,
    });

    try {
      const saved = await downloadModel(
        spec,
        (state) => setDownloadState(state),
        controller.signal
      );
      await refreshInstalled();
      setDownloadState(null);
      abortControllerRef.current = null;
      await onSelectModel(saved);
    } catch (err: any) {
      setDownloadState(null);
      abortControllerRef.current = null;
      if (err?.name !== 'AbortError') {
        Alert.alert('Download failed', err?.message ?? 'Could not download model.');
      }
    }
  };

  const handleCancelDownload = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setDownloadState(null);
  };

  const handleImport = async () => {
    try {
      const imported = await importLocalModel();
      if (imported) {
        await refreshInstalled();
        await onSelectModel(imported);
      }
    } catch (err: any) {
      Alert.alert('Import failed', err?.message ?? 'Could not import .gguf file.');
    }
  };

  const handleDelete = (model: InstalledModel) => {
    Alert.alert('Delete Model', `Remove ${model.name} (${formatBytes(model.sizeBytes)}) from device?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (activeModel?.uri === model.uri) {
            await onUnloadModel('chat');
          } else if (activeSpeechModel?.uri === model.uri) {
            await onUnloadModel('speech');
          }
          deleteInstalledModel(model.filename);
          await refreshInstalled();
        },
      },
    ]);
  };

  const handleActivate = async (model: InstalledModel) => {
    setBusyId(model.id);
    try {
      await onSelectModel(model);
      onClose();
    } catch (err: any) {
      Alert.alert('Failed to load model', err?.message ?? 'Out of memory or invalid GGUF file.');
    } finally {
      setBusyId(null);
    }
  };

  const installedFilenames = new Set(installed.map((m) => m.filename));

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Offline Models</Text>
            <Text style={styles.subtitle}>Sized for 4–6 GB RAM phones (1 model in RAM at a time)</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#E2E8F0" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <TouchableOpacity style={styles.importBtn} onPress={handleImport}>
            <Ionicons name="folder-open-outline" size={20} color="#38BDF8" />
            <Text style={styles.importBtnText}>Import .gguf or .bin file from phone storage</Text>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>On This Device ({installed.length})</Text>
          {installed.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No offline models downloaded yet. Download one below on Wi-Fi, or import a .gguf file.
              </Text>
            </View>
          ) : (
            installed.map((model) => {
              const isSpeech = model.category === 'speech';
              const isVision = model.category === 'vision';
              const isActive = isSpeech
                ? activeSpeechModel?.uri === model.uri
                : activeModel?.uri === model.uri;
              const isBusy = busyId === model.id || (isActive && isLoadingModel);
              const badgeLabel = isSpeech ? 'VOICE' : isVision ? 'VISION' : 'CHAT';
              const badgeStyle = isSpeech
                ? styles.voiceBadge
                : isVision
                ? styles.visionBadge
                : styles.chatBadge;
              return (
                <View key={model.uri} style={[styles.card, isActive && styles.activeCard]}>
                  <View style={styles.cardInfo}>
                    <View style={styles.row}>
                      <Text style={styles.modelName}>{model.name}</Text>
                      <View style={badgeStyle}>
                        <Text style={styles.typeBadgeText}>{badgeLabel}</Text>
                      </View>
                      {isActive && (
                        <View style={styles.activeBadge}>
                          <Text style={styles.activeBadgeText}>LOADED</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.modelMeta}>{formatBytes(model.sizeBytes)}</Text>
                  </View>

                  <View style={styles.cardActions}>
                    {isActive ? (
                      <TouchableOpacity
                        style={styles.secondaryBtn}
                        onPress={() => onUnloadModel(isSpeech ? 'speech' : 'chat')}
                      >
                        <Text style={styles.secondaryBtnText}>Unload</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={() => handleActivate(model)}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color="#0B0F17" />
                        ) : (
                          <Text style={styles.primaryBtnText}>Load</Text>
                        )}
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity style={styles.iconBtn} onPress={() => handleDelete(model)}>
                      <Ionicons name="trash-outline" size={20} color="#F87171" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Recommended Downloads</Text>
          {CURATED_MODELS.map((spec) => {
            const isDownloaded = installedFilenames.has(spec.filename);
            const isDownloading = downloadState?.modelId === spec.id;
            const pct = isDownloading ? Math.round((downloadState?.progress ?? 0) * 100) : 0;

            return (
              <View key={spec.id} style={styles.card}>
                <View style={styles.cardInfo}>
                  <View style={styles.row}>
                    <Text style={styles.modelName}>{spec.name}</Text>
                    {spec.recommended && (
                      <View style={styles.recBadge}>
                        <Text style={styles.recBadgeText}>BEST FOR 4GB</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.modelMeta}>
                    {spec.sizeLabel} • {spec.ramRequiredLabel}
                  </Text>
                  <Text style={styles.modelDesc}>{spec.description}</Text>

                  {isDownloading && downloadState && (
                    <View style={styles.progressWrap}>
                      <View style={styles.progressBarBg}>
                        <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={styles.progressText}>
                        {pct}% ({formatBytes(downloadState.bytesWritten)} /{' '}
                        {formatBytes(downloadState.totalBytes)})
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.cardActions}>
                  {isDownloading ? (
                    <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelDownload}>
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  ) : isDownloaded ? (
                    <View style={styles.installedPill}>
                      <Ionicons name="checkmark-circle" size={16} color="#34D399" />
                      <Text style={styles.installedPillText}>Saved</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={() => handleDownload(spec)}
                      disabled={Boolean(downloadState)}
                    >
                      <Ionicons name="cloud-download-outline" size={16} color="#0B0F17" />
                      <Text style={styles.primaryBtnText}>Get</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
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
    marginBottom: 20,
  },
  importBtnText: {
    color: '#38BDF8',
    fontWeight: '600',
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: '#94A3B8',
    marginBottom: 10,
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
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2937',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  activeCard: {
    borderColor: '#38BDF8',
    backgroundColor: '#0F1B2E',
  },
  cardInfo: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  modelName: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  modelMeta: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
  },
  modelDesc: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 6,
    lineHeight: 17,
  },
  activeBadge: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeBadgeText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '700',
  },
  recBadge: {
    backgroundColor: '#065F46',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  chatBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  voiceBadge: {
    backgroundColor: '#312E81',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  visionBadge: {
    backgroundColor: '#7C2D12',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '700',
  },
  recBadgeText: {
    color: '#6EE7B7',
    fontSize: 10,
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#0B0F17',
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  secondaryBtnText: {
    color: '#E2E8F0',
    fontWeight: '600',
    fontSize: 13,
  },
  cancelBtn: {
    backgroundColor: '#7F1D1D',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cancelBtnText: {
    color: '#FECACA',
    fontWeight: '600',
    fontSize: 13,
  },
  iconBtn: {
    padding: 6,
  },
  installedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  installedPillText: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '600',
  },
  progressWrap: {
    marginTop: 10,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#1E293B',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38BDF8',
  },
  progressText: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 4,
  },
});

