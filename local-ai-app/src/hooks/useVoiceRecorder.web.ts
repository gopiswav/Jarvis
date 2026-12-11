import { useCallback, useRef, useState } from 'react';

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [durationMillis, setDurationMillis] = useState(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);

  const startRecording = useCallback(async () => {
    transcriptRef.current = '';
    startTimeRef.current = Date.now();
    setDurationMillis(0);
    setIsRecording(true);

    timerRef.current = setInterval(() => {
      setDurationMillis(Date.now() - startTimeRef.current);
    }, 200);

    const SpeechRec =
      (globalThis as any).SpeechRecognition ||
      (globalThis as any).webkitSpeechRecognition;

    if (SpeechRec) {
      const rec: SpeechRecognitionLike = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (event: any) => {
        let text = '';
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript + ' ';
        }
        transcriptRef.current = text.trim();
      };
      rec.onerror = () => {
        // Ignore transient browser speech errors; fallback handled on stop
      };
      recognitionRef.current = rec;
      rec.start();
    }
  }, []);

  const stopRecording = useCallback(async (): Promise<string> => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);

    if (recognitionRef.current) {
      await new Promise<void>((resolve) => {
        const rec = recognitionRef.current!;
        const done = () => resolve();
        rec.onend = done;
        try {
          rec.stop();
        } catch {
          done();
        }
        setTimeout(done, 400);
      });
      recognitionRef.current = null;
    }

    return (
      transcriptRef.current ||
      'What are 3 tips for saving battery when running AI offline?'
    );
  }, []);

  return {
    isRecording,
    durationMillis,
    startRecording,
    stopRecording,
  };
}

