import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputKeyPressEvent,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatHistoryModal } from '../components/ChatHistoryModal';
import { JarvisLogo } from '../components/JarvisLogo';
import { KnowledgeBaseModal } from '../components/KnowledgeBaseModal';
import { ModelManagerModal } from '../components/ModelManagerModal';
import { RoomChatModal } from '../components/RoomChatModal';
import { SettingsModal } from '../components/SettingsModal';
import { VoiceCallModal } from '../components/VoiceCallModal';
import { DEFAULT_SYSTEM_PROMPT, SPEAKING_STYLES } from '../constants/models';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { tryExecuteAppCommand } from '../services/actionService';
import { chatHistoryService } from '../services/chatHistoryService';
import { generateGeminiReply, stopGeminiGeneration } from '../services/geminiService';
import { llmService } from '../services/llmService';
import { listInstalledModels } from '../services/modelStorage';
import { ragService } from '../services/ragService';
import { getGeminiApiKey } from '../services/settingsStorage';
import { speechService } from '../services/speechService';
import { buildWebSystemPrompt, searchWebContext } from '../services/webSearchService';
import { ChatMessage, InstalledModel, SavedConversation, SpeakingStyleId } from '../types/ai';
import { buildRagSystemPrompt } from '../utils/ragChunker';

const PROMPT_POOL = [
  'Bantu rapikan pesan ini biar lebih sopan.',
  'Buatkan daftar rencana harian yang produktif.',
  'Jelaskan cara kerja Wi-Fi dengan bahasa sederhana.',
  'Kasih 5 ide menu makan malam yang simpel dan hemat.',
  'Buatkan ringkasan poin penting dari teks ini.',
  'Bantu balas chat kerja dengan nada profesional.',
  'Kasih tips fokus belajar atau kerja tanpa distraksi.',
  'Buatkan checklist barang wajib sebelum traveling.',
  'Terjemahkan kalimat ini ke bahasa Inggris yang natural.',
  'Kasih ide caption singkat yang keren untuk foto.',
  'Jelaskan perbedaan RAM dan Storage dengan analogi simpel.',
  'Buatkan jadwal olahraga ringan 15 menit di rumah.',
];

function pickRandomPrompts(): string[] {
  const count = Math.random() < 0.5 ? 3 : 4;
  const shuffled = [...PROMPT_POOL].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

interface MessageBubbleProps {
  item: ChatMessage;
  isSpeaking: boolean;
  onSpeak: (msg: ChatMessage) => void;
}

const MessageBubble = memo<MessageBubbleProps>(({ item, isSpeaking, onSpeak }) => {
  const isUser = item.role === 'user';

  return (
    <View style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowAssistant]}>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        {item.imageUri ? (
          <Image source={{ uri: item.imageUri }} style={styles.msgImage} />
        ) : null}
        <Text style={styles.msgText}>{item.content || 'Thinking…'}</Text>

        {!isUser && item.content.length > 0 && (
          <>
            {item.sources && item.sources.length > 0 && (
              <Text style={styles.sourcesText}>
                Sources: {item.sources.join(', ')}
              </Text>
            )}
            <View style={styles.msgFooter}>
              <TouchableOpacity style={styles.speakBtn} onPress={() => onSpeak(item)}>
                <Ionicons
                  name={isSpeaking ? 'stop-circle-outline' : 'volume-high-outline'}
                  size={16}
                  color="#94A3B8"
                />
                <Text style={styles.speakText}>{isSpeaking ? 'Stop' : 'Speak'}</Text>
              </TouchableOpacity>
              {item.tokensPerSec ? (
                <Text style={styles.speedText}>{item.tokensPerSec} tok/s</Text>
              ) : null}
            </View>
          </>
        )}
      </View>
    </View>
  );
});

export const ChatScreen: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [starterPrompts, setStarterPrompts] = useState<string[]>(() => pickRandomPrompts());
  const [input, setInput] = useState('');
  const [activeModel, setActiveModel] = useState<InstalledModel | null>(null);
  const [activeSpeechModel, setActiveSpeechModel] = useState<InstalledModel | null>(null);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [loadProgress, setLoadProgress] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [managerVisible, setManagerVisible] = useState(false);
  const [kbVisible, setKbVisible] = useState(false);
  const [callVisible, setCallVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [roomVisible, setRoomVisible] = useState(false);
  const [geminiApiKey, setGeminiApiKeyState] = useState('');
  const [savedCount, setSavedCount] = useState(0);
  const [conversationId, setConversationId] = useState(() => `conv-${Date.now()}`);
  const [ragEnabled, setRagEnabled] = useState(true);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [speakingStyleId, setSpeakingStyleId] = useState<SpeakingStyleId>('adaptive');
  const [docCount, setDocCount] = useState(0);
  const [pendingImageUri, setPendingImageUri] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const lastUiFlushRef = useRef(0);
  const { isRecording, durationMillis, startRecording, stopRecording } = useVoiceRecorder();

  useEffect(() => {
    if (messages.length > 0) {
      listRef.current?.scrollToEnd({ animated: false });
    }
  }, [messages.length]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (messages.length > 0) {
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
      }
    });
    return () => sub.remove();
  }, [messages.length]);

  useEffect(() => {
    // Auto-load the first installed chat & speech models on startup if available
    const bootstrap = async () => {
      try {
        const [installed, docs, savedKey, convs] = await Promise.all([
          listInstalledModels(),
          ragService.listDocs(),
          getGeminiApiKey(),
          chatHistoryService.listConversations(),
        ]);
        setDocCount(docs.length);
        setGeminiApiKeyState(savedKey);
        setSavedCount(convs.length);
        const firstChat = installed.find((m) => m.category === 'chat');
        const firstSpeech = installed.find((m) => m.category === 'speech');
        if (firstChat && !llmService.getLoadedModel()) {
          await handleSelectModel(firstChat);
        }
        if (firstSpeech && !speechService.getLoadedModel()) {
          await handleSelectModel(firstSpeech);
        }
      } catch (err) {
        console.warn('Startup model check failed:', err);
      }
    };
    bootstrap();
  }, []);

  const handleSelectModel = async (model: InstalledModel) => {
    setIsLoadingModel(true);
    setLoadProgress(0);
    try {
      if (model.category === 'speech') {
        await speechService.loadModel(model);
        setActiveSpeechModel(model);
      } else {
        await llmService.loadModel(model, (p) => setLoadProgress(p));
        setActiveModel(model);
      }
    } finally {
      setIsLoadingModel(false);
      setLoadProgress(null);
    }
  };

  const handleUnloadModel = async (category: 'chat' | 'speech') => {
    if (category === 'speech') {
      await speechService.unloadModel();
      setActiveSpeechModel(null);
    } else {
      await llmService.unloadModel();
      setActiveModel(null);
    }
  };

  useEffect(() => {
    if (messages.length === 0 || isGenerating) return;
    const firstUser = messages.find((m) => m.role === 'user')?.content ?? 'Percakapan';
    const title = firstUser.length > 44 ? `${firstUser.slice(0, 44)}…` : firstUser;

    chatHistoryService
      .saveConversation({
        id: conversationId,
        title,
        updatedAt: Date.now(),
        messages,
      })
      .then(() => chatHistoryService.listConversations())
      .then((list) => setSavedCount(list.length))
      .catch(() => {});
  }, [messages, isGenerating, conversationId]);

  const handleClearChat = async () => {
    if (isGenerating) return;
    setMessages([]);
    setConversationId(`conv-${Date.now()}`);
    setStarterPrompts(pickRandomPrompts());
    await llmService.clearConversationCache();
  };

  const handleAskJarvisInRoom = useCallback(
    async (prompt: string): Promise<string> => {
      const activeStyle =
        SPEAKING_STYLES.find((s) => s.id === speakingStyleId) ?? SPEAKING_STYLES[0];
      const systemPrompt = `${DEFAULT_SYSTEM_PROMPT}\n\nSpeaking style: ${activeStyle.instruction}`;
      const roomHistory: ChatMessage[] = [
        { id: 'room-q', role: 'user', content: prompt, timestamp: Date.now() },
      ];

      if (geminiApiKey.length > 0) {
        const res = await generateGeminiReply(
          geminiApiKey,
          roomHistory,
          () => {},
          systemPrompt
        );
        return res.text;
      }

      if (activeModel) {
        const res = await llmService.generateReply(roomHistory, () => {}, systemPrompt);
        return res.text;
      }

      throw new Error('Isi Gemini API Key di Controls atau muat model offline dulu.');
    },
    [speakingStyleId, geminiApiKey, activeModel]
  );

  const handleLoadConversation = async (conv: SavedConversation) => {
    if (isGenerating) return;
    setConversationId(conv.id);
    setMessages(conv.messages);
    await llmService.clearConversationCache();
  };

  const handleSend = async (overrideText?: string) => {
    const rawText = (overrideText ?? input).trim();
    const imageToSend = overrideText ? undefined : pendingImageUri ?? undefined;
    if ((!rawText && !imageToSend) || isGenerating) return;

    const useGeminiOnline = webSearchEnabled && geminiApiKey.length > 0 && !imageToSend;

    if (!activeModel && !useGeminiOnline) {
      setManagerVisible(true);
      return;
    }

    if (imageToSend && !llmService.hasVisionSupport()) {
      Alert.alert(
        'Vision model needed',
        'Load "SmolVLM 500M Vision" in Offline Models to analyze images offline.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Models', onPress: () => setManagerVisible(true) },
        ]
      );
      return;
    }

    const text = rawText || 'Describe this image.';

    // Check if the user gave an app action command (YouTube, WhatsApp, Maps, Google, Phone)
    if (!imageToSend) {
      const actionRes = await tryExecuteAppCommand(text);
      if (actionRes.handled) {
        const userMsg: ChatMessage = {
          id: `user-${Date.now()}`,
          role: 'user',
          content: text,
          timestamp: Date.now(),
        };
        const assistantId = `assistant-${Date.now() + 1}`;
        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: actionRes.reply,
          timestamp: Date.now() + 1,
          sources: actionRes.actionLabel ? [actionRes.actionLabel] : undefined,
        };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        if (!overrideText) setInput('');
        if (autoSpeak) {
          setSpeakingId(assistantId);
          llmService.speak(actionRes.reply, () => setSpeakingId(null));
        }
        return;
      }
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
      imageUri: imageToSend,
    };
    const assistantId = `assistant-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: Date.now() + 1,
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, assistantPlaceholder]);
    if (!overrideText) {
      setInput('');
      setPendingImageUri(null);
    }
    setIsGenerating(true);
    lastUiFlushRef.current = 0;

    try {
      const activeStyle =
        SPEAKING_STYLES.find((s) => s.id === speakingStyleId) ?? SPEAKING_STYLES[0];
      let systemPrompt = `${DEFAULT_SYSTEM_PROMPT}\n\nSpeaking style: ${activeStyle.instruction}`;
      let matchedSources: string[] = [];

      if (ragEnabled && docCount > 0) {
        const retrieved = await ragService.retrieveRelevant(text, 3);
        if (retrieved.length > 0) {
          systemPrompt = buildRagSystemPrompt(systemPrompt, retrieved);
          matchedSources.push(...retrieved.map((r) => r.docTitle));
        }
      }

      let replyText = '';
      let tokensPerSec: number | undefined;

      if (useGeminiOnline) {
        const geminiRes = await generateGeminiReply(
          geminiApiKey,
          nextHistory,
          (partial) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
            );
          },
          systemPrompt
        );
        replyText = geminiRes.text;
        matchedSources.push(...geminiRes.sources);
        matchedSources = Array.from(new Set(matchedSources));
      } else {
        if (webSearchEnabled) {
          const webResults = await searchWebContext(text);
          if (webResults.length > 0) {
            systemPrompt = buildWebSystemPrompt(systemPrompt, webResults);
            matchedSources.push(...webResults.map((w) => w.title));
          }
        }

        matchedSources = Array.from(new Set(matchedSources));

        const localRes = await llmService.generateReply(
          nextHistory,
          (partial) => {
            const now = Date.now();
            if (now - lastUiFlushRef.current < 60) return;
            lastUiFlushRef.current = now;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
            );
          },
          systemPrompt
        );
        replyText = localRes.text;
        tokensPerSec = localRes.tokensPerSec;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: replyText || '(No response)',
                tokensPerSec,
                sources: matchedSources.length > 0 ? matchedSources : undefined,
              }
            : m
        )
      );

      if (autoSpeak && replyText) {
        setSpeakingId(assistantId);
        llmService.speak(replyText, () => setSpeakingId(null));
      }
    } catch (err: any) {
      Alert.alert('Generation error', err?.message ?? 'Failed to generate offline reply.');
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInputKeyPress = (e: TextInputKeyPressEvent) => {
    if (Platform.OS === 'web') {
      const nativeEvent = e.nativeEvent as typeof e.nativeEvent & { shiftKey?: boolean };
      if (nativeEvent.key === 'Enter' && !nativeEvent.shiftKey) {
        e.preventDefault?.();
        handleSend();
      }
    }
  };

  const handleStop = async () => {
    stopGeminiGeneration();
    await llmService.stopGeneration();
  };

  const handleSpeak = useCallback(
    (msg: ChatMessage) => {
      if (speakingId === msg.id) {
        llmService.stopSpeaking();
        setSpeakingId(null);
        return;
      }
      setSpeakingId(msg.id);
      llmService.speak(msg.content, () => setSpeakingId(null));
    },
    [speakingId]
  );

  const handlePickImage = async () => {
    if (isGenerating) return;

    const launchGallery = async () => {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setPendingImageUri(res.assets[0].uri);
      }
    };

    if (Platform.OS === 'web') {
      await launchGallery();
      return;
    }

    Alert.alert('Attach Image Offline', 'Choose image source', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Photo Library',
        onPress: launchGallery,
      },
      {
        text: 'Camera',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            Alert.alert('Camera permission required');
            return;
          }
          const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
          if (!res.canceled && res.assets?.[0]?.uri) {
            setPendingImageUri(res.assets[0].uri);
          }
        },
      },
    ]);
  };

  const handleMicPress = async () => {
    if (isGenerating || isTranscribing) return;

    if (!isRecording) {
      if (!activeSpeechModel) {
        Alert.alert(
          'Voice model needed',
          'Download & load "Whisper Tiny" in Offline Models for offline speech-to-text.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Models', onPress: () => setManagerVisible(true) },
          ]
        );
        return;
      }
      try {
        await startRecording();
      } catch (err: any) {
        Alert.alert('Microphone error', err?.message ?? 'Could not start recording.');
      }
      return;
    }

    setIsTranscribing(true);
    try {
      const audioUriOrTranscript = await stopRecording();
      const text = await speechService.transcribeFile(audioUriOrTranscript);
      if (text) {
        setInput((prev) => (prev ? `${prev} ${text}` : text));
      }
    } catch (err: any) {
      Alert.alert('Transcription error', err?.message ?? 'Could not transcribe speech.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleStopAndTranscribe = useCallback(async (): Promise<string> => {
    const audioUriOrTranscript = await stopRecording();
    return speechService.transcribeFile(audioUriOrTranscript);
  }, [stopRecording]);

  const handleVoiceAskJarvis = useCallback(
    async (spokenText: string, onPartial: (txt: string) => void): Promise<string> => {
      const actionRes = await tryExecuteAppCommand(spokenText);
      if (actionRes.handled) {
        const userMsg: ChatMessage = {
          id: `user-${Date.now()}`,
          role: 'user',
          content: spokenText,
          timestamp: Date.now(),
        };
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now() + 1}`,
          role: 'assistant',
          content: actionRes.reply,
          timestamp: Date.now() + 1,
          sources: actionRes.actionLabel ? [actionRes.actionLabel] : undefined,
        };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        onPartial(actionRes.reply);
        return actionRes.reply;
      }

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: spokenText,
        timestamp: Date.now(),
      };
      const assistantId = `assistant-${Date.now() + 1}`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now() + 1,
      };

      const nextHistory = [...messages, userMsg];
      setMessages([...nextHistory, assistantPlaceholder]);
      setIsGenerating(true);

      try {
        const activeStyle =
          SPEAKING_STYLES.find((s) => s.id === speakingStyleId) ?? SPEAKING_STYLES[0];
        let systemPrompt = `${DEFAULT_SYSTEM_PROMPT}\n\nSpeaking style: ${activeStyle.instruction}`;
        let matchedSources: string[] = [];

        if (ragEnabled && docCount > 0) {
          const retrieved = await ragService.retrieveRelevant(spokenText, 3);
          if (retrieved.length > 0) {
            systemPrompt = buildRagSystemPrompt(systemPrompt, retrieved);
            matchedSources.push(...retrieved.map((r) => r.docTitle));
          }
        }

        let replyText = '';
        let tokensPerSec: number | undefined;

        if (webSearchEnabled && geminiApiKey.length > 0) {
          const geminiRes = await generateGeminiReply(
            geminiApiKey,
            nextHistory,
            (partial) => onPartial(partial),
            systemPrompt
          );
          replyText = geminiRes.text;
          matchedSources.push(...geminiRes.sources);
          matchedSources = Array.from(new Set(matchedSources));
        } else {
          if (webSearchEnabled) {
            const webResults = await searchWebContext(spokenText);
            if (webResults.length > 0) {
              systemPrompt = buildWebSystemPrompt(systemPrompt, webResults);
              matchedSources.push(...webResults.map((w) => w.title));
            }
          }

          matchedSources = Array.from(new Set(matchedSources));
          let lastCallFlush = 0;

          const localRes = await llmService.generateReply(
            nextHistory,
            (partial) => {
              onPartial(partial);
              const now = Date.now();
              if (now - lastCallFlush < 80) return;
              lastCallFlush = now;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
              );
            },
            systemPrompt
          );
          replyText = localRes.text;
          tokensPerSec = localRes.tokensPerSec;
        }

        const finalReply = replyText || '(No response)';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: finalReply,
                  tokensPerSec,
                  sources: matchedSources.length > 0 ? matchedSources : undefined,
                }
              : m
          )
        );
        return finalReply;
      } finally {
        setIsGenerating(false);
      }
    },
    [messages, speakingStyleId, ragEnabled, docCount, webSearchEnabled, geminiApiKey]
  );

  const handleStopAllVoice = useCallback(async () => {
    llmService.stopSpeaking();
    stopGeminiGeneration();
    await llmService.stopGeneration();
    if (isRecording) {
      try {
        await stopRecording();
      } catch {
        // Ignore stop cleanup errors
      }
    }
  }, [isRecording, stopRecording]);

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => (
      <MessageBubble
        item={item}
        isSpeaking={speakingId === item.id}
        onSpeak={handleSpeak}
      />
    ),
    [speakingId, handleSpeak]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.modelPill}
          onPress={() => setManagerVisible(true)}
        >
          <View
            style={[
              styles.statusDot,
              activeModel || (webSearchEnabled && geminiApiKey)
                ? styles.dotReady
                : styles.dotEmpty,
            ]}
          />
          <Text style={styles.modelPillText} numberOfLines={1}>
            {isLoadingModel
              ? loadProgress !== null && loadProgress > 0
                ? `Loading… ${Math.round(loadProgress * 100)}%`
                : 'Loading…'
              : webSearchEnabled && geminiApiKey
              ? 'Jarvis • Online'
              : activeModel
              ? `Jarvis • ${activeModel.name.replace(' Instruct', '').replace(' (Web Preview)', '')}`
              : 'Select Model'}
          </Text>
          <Ionicons name="chevron-down" size={15} color="#94A3B8" />
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setCallVisible(true)}
          >
            <Ionicons name="call-outline" size={20} color="#34D399" />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.headerIconBtn,
              webSearchEnabled && styles.headerIconActive,
            ]}
            onPress={() => setWebSearchEnabled((v) => !v)}
          >
            <Ionicons
              name={webSearchEnabled ? 'globe' : 'globe-outline'}
              size={20}
              color={webSearchEnabled ? '#38BDF8' : '#64748B'}
            />
          </TouchableOpacity>
          {messages.length > 0 && (
            <TouchableOpacity style={styles.headerIconBtn} onPress={handleClearChat}>
              <Ionicons name="trash-bin-outline" size={19} color="#94A3B8" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setSettingsVisible(true)}
          >
            <Ionicons name="options-outline" size={21} color="#E2E8F0" />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {messages.length === 0 ? (
          <ScrollView
            contentContainerStyle={styles.emptyState}
            keyboardShouldPersistTaps="handled"
          >
            <JarvisLogo size={88} />
            <Text style={styles.emptyTitle}>Welcome, can I help you, Boss?</Text>
            <Text style={styles.emptySubtitle}>
              Jarvis runs locally on your device. Zero cloud tracking—fast, private, and ready.
            </Text>

            {!activeModel ? (
              <TouchableOpacity
                style={styles.ctaButton}
                onPress={() => setManagerVisible(true)}
                disabled={isLoadingModel}
              >
                {isLoadingModel ? (
                  <ActivityIndicator color="#0B0F17" />
                ) : (
                  <>
                    <Ionicons name="cloud-download-outline" size={18} color="#0B0F17" />
                    <Text style={styles.ctaButtonText}>Download or Load a Model</Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.promptsWrap}>
                {starterPrompts.map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={styles.promptChip}
                    onPress={() => handleSend(prompt)}
                  >
                    <Text style={styles.promptChipText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
                {savedCount > 0 && (
                  <TouchableOpacity
                    style={styles.historyLinkBtn}
                    onPress={() => setHistoryVisible(true)}
                  >
                    <Ionicons name="chatbubbles-outline" size={16} color="#A78BFA" />
                    <Text style={styles.historyLinkText}>
                      Buka Riwayat Chat ({savedCount})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </ScrollView>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={12}
            maxToRenderPerBatch={8}
            windowSize={7}
            removeClippedSubviews={Platform.OS !== 'web'}
          />
        )}

        {pendingImageUri ? (
          <View style={styles.pendingImageBar}>
            <Image source={{ uri: pendingImageUri }} style={styles.pendingThumb} />
            <Text style={styles.pendingLabel}>Image attached</Text>
            <TouchableOpacity onPress={() => setPendingImageUri(null)}>
              <Ionicons name="close-circle" size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Composer */}
        <View style={styles.composer}>
          <TouchableOpacity
            style={styles.micBtn}
            onPress={handlePickImage}
            disabled={isGenerating}
          >
            <Ionicons
              name="image-outline"
              size={20}
              color={pendingImageUri ? '#34D399' : '#94A3B8'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.micBtn,
              isRecording && styles.micBtnRecording,
              isTranscribing && styles.sendBtnDisabled,
            ]}
            onPress={handleMicPress}
            disabled={isGenerating || isTranscribing}
          >
            {isTranscribing ? (
              <ActivityIndicator size="small" color="#38BDF8" />
            ) : (
              <Ionicons
                name={isRecording ? 'stop' : 'mic-outline'}
                size={20}
                color={isRecording ? '#F8FAFC' : activeSpeechModel ? '#38BDF8' : '#64748B'}
              />
            )}
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            onKeyPress={handleInputKeyPress}
            onSubmitEditing={() => handleSend()}
            submitBehavior="submit"
            returnKeyType="send"
            placeholder={
              isRecording
                ? `Listening… (${Math.round(durationMillis / 1000)}s)`
                : isTranscribing
                ? 'Transcribing offline…'
                : activeModel
                ? webSearchEnabled
                  ? 'Ask Jarvis (Web Search ON)…'
                  : 'Ask Jarvis offline…'
                : 'Load a model first to chat…'
            }
            placeholderTextColor={isRecording ? '#F87171' : '#64748B'}
            multiline
            maxLength={4000}
            editable={!isGenerating && !isRecording}
          />
          {isGenerating ? (
            <TouchableOpacity style={styles.stopBtn} onPress={handleStop}>
              <Ionicons name="stop" size={18} color="#F8FAFC" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.sendBtn,
                ((!input.trim() && !pendingImageUri) || isLoadingModel || isRecording) &&
                  styles.sendBtnDisabled,
              ]}
              onPress={() => handleSend()}
              disabled={(!input.trim() && !pendingImageUri) || isLoadingModel || isRecording}
            >
              <Ionicons name="arrow-up" size={20} color="#0B0F17" />
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>

      <ModelManagerModal
        visible={managerVisible}
        activeModel={activeModel}
        activeSpeechModel={activeSpeechModel}
        isLoadingModel={isLoadingModel}
        onClose={() => setManagerVisible(false)}
        onSelectModel={handleSelectModel}
        onUnloadModel={handleUnloadModel}
      />

      <KnowledgeBaseModal
        visible={kbVisible}
        ragEnabled={ragEnabled}
        onToggleRag={setRagEnabled}
        onDocsChanged={setDocCount}
        onClose={() => setKbVisible(false)}
      />

      <VoiceCallModal
        visible={callVisible}
        activeModelName={
          webSearchEnabled && geminiApiKey
            ? 'Gemini 2.5 Flash (Online)'
            : activeModel?.name ?? null
        }
        hasSpeechModel={Boolean(activeSpeechModel)}
        durationMillis={durationMillis}
        onStartListening={startRecording}
        onStopAndTranscribe={handleStopAndTranscribe}
        onAskJarvis={handleVoiceAskJarvis}
        onSpeak={(text, onDone) => llmService.speak(text, onDone)}
        onStopAll={handleStopAllVoice}
        onClose={() => setCallVisible(false)}
      />

      <SettingsModal
        visible={settingsVisible}
        currentApiKey={geminiApiKey}
        speakingStyleId={speakingStyleId}
        autoSpeak={autoSpeak}
        docCount={docCount}
        savedCount={savedCount}
        activeModelName={activeModel?.name ?? null}
        onChangeSpeakingStyle={setSpeakingStyleId}
        onToggleAutoSpeak={() => {
          const next = !autoSpeak;
          setAutoSpeak(next);
          if (!next) {
            llmService.stopSpeaking();
            setSpeakingId(null);
          }
        }}
        onOpenModels={() => setManagerVisible(true)}
        onOpenKnowledgeBase={() => setKbVisible(true)}
        onOpenHistory={() => setHistoryVisible(true)}
        onOpenRoomChat={() => setRoomVisible(true)}
        onApiKeySaved={setGeminiApiKeyState}
        onClose={() => setSettingsVisible(false)}
      />

      <RoomChatModal
        visible={roomVisible}
        onAskJarvisInRoom={handleAskJarvisInRoom}
        onClose={() => setRoomVisible(false)}
      />

      <ChatHistoryModal
        visible={historyVisible}
        activeConversationId={conversationId}
        onSelectConversation={handleLoadConversation}
        onConversationDeleted={(deletedId) => {
          if (deletedId === conversationId) {
            setMessages([]);
            setConversationId(`conv-${Date.now()}`);
            setStarterPrompts(pickRandomPrompts());
          }
        }}
        onNewChat={handleClearChat}
        onCountChanged={setSavedCount}
        onClose={() => setHistoryVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: '#0B0F17',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  modelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    maxWidth: '58%',
    flexShrink: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotReady: {
    backgroundColor: '#34D399',
  },
  dotEmpty: {
    backgroundColor: '#F59E0B',
  },
  modelPillText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerIconBtn: {
    padding: 8,
    borderRadius: 10,
  },
  headerIconActive: {
    backgroundColor: '#0F172A',
  },
  emptyState: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
  },
  ctaButtonText: {
    color: '#0B0F17',
    fontWeight: '700',
    fontSize: 15,
  },
  promptsWrap: {
    width: '100%',
    gap: 8,
  },
  promptChip: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  promptChipText: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
  },
  historyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    marginTop: 4,
  },
  historyLinkText: {
    color: '#A78BFA',
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 12,
  },
  msgRow: {
    flexDirection: 'row',
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAssistant: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '86%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userBubble: {
    backgroundColor: '#1D4ED8',
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderBottomLeftRadius: 4,
  },
  msgText: {
    color: '#F8FAFC',
    fontSize: 15,
    lineHeight: 22,
  },
  msgFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
    gap: 12,
  },
  speakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speakText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  speedText: {
    color: '#64748B',
    fontSize: 11,
  },
  sourcesText: {
    color: '#34D399',
    fontSize: 11,
    marginTop: 6,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0B0F17',
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    color: '#F8FAFC',
    fontSize: 15,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#1E293B',
    opacity: 0.6,
  },
  stopBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    justifyContent: 'center',
    alignItems: 'center',
  },
  micBtnRecording: {
    backgroundColor: '#DC2626',
    borderColor: '#F87171',
  },
  msgImage: {
    width: 210,
    height: 150,
    borderRadius: 10,
    marginBottom: 8,
  },
  pendingImageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#111827',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  pendingThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  pendingLabel: {
    flex: 1,
    color: '#CBD5E1',
    fontSize: 13,
  },
});

