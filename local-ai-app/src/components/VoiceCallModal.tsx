import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { JarvisLogo } from './JarvisLogo';

type CallPhase = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';

interface VoiceCallModalProps {
  visible: boolean;
  activeModelName: string | null;
  hasSpeechModel: boolean;
  durationMillis: number;
  onStartListening: () => Promise<void>;
  onStopAndTranscribe: () => Promise<string>;
  onAskJarvis: (text: string, onPartial: (txt: string) => void) => Promise<string>;
  onSpeak: (text: string, onDone: () => void) => void;
  onStopAll: () => Promise<void>;
  onClose: () => void;
}

export const VoiceCallModal: React.FC<VoiceCallModalProps> = ({
  visible,
  activeModelName,
  hasSpeechModel,
  durationMillis,
  onStartListening,
  onStopAndTranscribe,
  onAskJarvis,
  onSpeak,
  onStopAll,
  onClose,
}) => {
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [userTranscript, setUserTranscript] = useState('');
  const [jarvisSubtitle, setJarvisSubtitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const isCallOpenRef = useRef(false);
  const isPausedRef = useRef(false);

  const beginListening = useCallback(async () => {
    if (!isCallOpenRef.current || isPausedRef.current) {
      setPhase('idle');
      return;
    }
    setErrorMsg(null);
    try {
      setPhase('listening');
      await onStartListening();
    } catch (err: any) {
      setErrorMsg(err?.message ?? 'Could not access microphone.');
      setPhase('idle');
    }
  }, [onStartListening]);

  useEffect(() => {
    isCallOpenRef.current = visible;
    if (visible) {
      setUserTranscript('');
      setJarvisSubtitle('');
      setErrorMsg(null);
      setIsPaused(false);
      isPausedRef.current = false;

      if (activeModelName && hasSpeechModel) {
        beginListening();
      } else {
        setPhase('idle');
      }
    } else {
      setPhase('idle');
    }
  }, [visible, activeModelName, hasSpeechModel, beginListening]);

  const handleFinishSpeakingTurn = async () => {
    if (phase !== 'listening') return;
    setErrorMsg(null);
    setPhase('transcribing');

    try {
      const spokenText = (await onStopAndTranscribe()).trim();
      if (!isCallOpenRef.current) return;

      if (!spokenText) {
        setErrorMsg('Didn’t catch that. Tap mic to try again.');
        setPhase('idle');
        return;
      }

      setUserTranscript(spokenText);
      setJarvisSubtitle('');
      setPhase('thinking');

      const reply = await onAskJarvis(spokenText, (partial) => {
        if (isCallOpenRef.current) {
          setJarvisSubtitle(partial);
        }
      });

      if (!isCallOpenRef.current) return;
      setJarvisSubtitle(reply);
      setPhase('speaking');

      onSpeak(reply, () => {
        if (isCallOpenRef.current && !isPausedRef.current) {
          beginListening();
        } else if (isCallOpenRef.current) {
          setPhase('idle');
        }
      });
    } catch (err: any) {
      if (isCallOpenRef.current) {
        setErrorMsg(err?.message ?? 'Voice conversation error.');
        setPhase('idle');
      }
    }
  };

  const handleTogglePause = async () => {
    const next = !isPaused;
    setIsPaused(next);
    isPausedRef.current = next;

    if (next) {
      await onStopAll();
      setPhase('idle');
    } else if (activeModelName && hasSpeechModel) {
      beginListening();
    }
  };

  const handleEndCall = async () => {
    isCallOpenRef.current = false;
    await onStopAll();
    onClose();
  };

  const phaseLabel =
    !activeModelName
      ? 'Load a chat model first'
      : !hasSpeechModel
      ? 'Load a Whisper voice model first'
      : phase === 'listening'
      ? `Listening… (${Math.round(durationMillis / 1000)}s)`
      : phase === 'transcribing'
      ? 'Transcribing your voice…'
      : phase === 'thinking'
      ? 'Jarvis is thinking…'
      : phase === 'speaking'
      ? 'Jarvis is speaking…'
      : isPaused
      ? 'Call paused'
      : 'Tap mic to speak';

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={handleEndCall}>
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.liveBadge}>
            <View style={[styles.liveDot, phase !== 'idle' && styles.liveDotActive]} />
            <Text style={styles.liveText}>JARVIS VOICE CALL</Text>
          </View>
          {activeModelName ? (
            <Text style={styles.modelSub} numberOfLines={1}>
              {activeModelName}
            </Text>
          ) : null}
        </View>

        <View style={styles.centerStage}>
          <JarvisLogo size={112} />
          <Text style={styles.phaseTitle}>{phaseLabel}</Text>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.subtitlesBox}>
            {userTranscript ? (
              <Text style={styles.userLine} numberOfLines={3}>
                You: “{userTranscript}”
              </Text>
            ) : null}
            {jarvisSubtitle ? (
              <Text style={styles.jarvisLine} numberOfLines={6}>
                {jarvisSubtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity style={styles.secondaryControl} onPress={handleTogglePause}>
            <Ionicons
              name={isPaused ? 'play' : 'pause'}
              size={24}
              color="#E2E8F0"
            />
            <Text style={styles.controlLabel}>{isPaused ? 'Resume' : 'Pause'}</Text>
          </TouchableOpacity>

          {phase === 'listening' ? (
            <TouchableOpacity style={styles.sendVoiceBtn} onPress={handleFinishSpeakingTurn}>
              <Ionicons name="arrow-up" size={28} color="#0B0F17" />
            </TouchableOpacity>
          ) : phase === 'transcribing' || phase === 'thinking' ? (
            <View style={styles.busyBtn}>
              <ActivityIndicator size="large" color="#38BDF8" />
            </View>
          ) : (
            <TouchableOpacity
              style={styles.micStartBtn}
              onPress={beginListening}
              disabled={!activeModelName || !hasSpeechModel}
            >
              <Ionicons name="mic" size={28} color="#0B0F17" />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.endCallBtn} onPress={handleEndCall}>
            <Ionicons name="call" size={24} color="#F8FAFC" style={{ transform: [{ rotate: '135deg' }] }} />
            <Text style={styles.controlLabel}>End</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B12',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  topBar: {
    alignItems: 'center',
    gap: 6,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#64748B',
  },
  liveDotActive: {
    backgroundColor: '#34D399',
  },
  liveText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  modelSub: {
    color: '#64748B',
    fontSize: 12,
  },
  centerStage: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  phaseTitle: {
    color: '#38BDF8',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 16,
    textAlign: 'center',
  },
  errorText: {
    color: '#F87171',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitlesBox: {
    width: '100%',
    minHeight: 110,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  userLine: {
    color: '#94A3B8',
    fontSize: 13,
    fontStyle: 'italic',
  },
  jarvisLine: {
    color: '#F8FAFC',
    fontSize: 15,
    lineHeight: 22,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 16,
  },
  secondaryControl: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  micStartBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendVoiceBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#34D399',
    justifyContent: 'center',
    alignItems: 'center',
  },
  busyBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  endCallBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  controlLabel: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '600',
  },
});

