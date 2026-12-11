import { CreateMLCEngine, MLCEngineInterface } from '@mlc-ai/web-llm';
import { DEFAULT_SYSTEM_PROMPT } from '../constants/models';
import { ChatMessage, InstalledModel } from '../types/ai';

const WEB_MODEL_MAP: Record<string, string> = {
  'qwen2.5-0.5b-q4': 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
  'llama-3.2-1b-q4': 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
  'qwen2.5-1.5b-q4': 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  'qwen2.5-3b-q4': 'Qwen2.5-3B-Instruct-q4f16_1-MLC',
};

const DEFAULT_WEB_MODEL = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';

class WebLLMService {
  private engine: MLCEngineInterface | null = null;
  private loadedModel: InstalledModel | null = null;
  private isGenerating = false;

  getLoadedModel(): InstalledModel | null {
    return this.loadedModel;
  }

  hasVisionSupport(): boolean {
    return this.loadedModel?.category === 'vision';
  }

  getIsGenerating(): boolean {
    return this.isGenerating;
  }

  async loadModel(
    model: InstalledModel,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (this.loadedModel?.uri === model.uri && this.engine) {
      return;
    }

    if (!(globalThis.navigator as any)?.gpu) {
      throw new Error(
        'WebGPU is not available in this browser. Use Chrome/Edge 113+ with hardware acceleration enabled, or build to Android/iOS.'
      );
    }

    await this.unloadModel();

    const webModelId = WEB_MODEL_MAP[model.id] ?? DEFAULT_WEB_MODEL;
    this.engine = await CreateMLCEngine(webModelId, {
      initProgressCallback: (report) => {
        onProgress?.(report.progress ?? 0);
      },
    });
    this.loadedModel = model;
  }

  async unloadModel(): Promise<void> {
    if (this.engine) {
      try {
        await this.engine.unload();
      } catch {
        // Ignore unload cleanup errors
      }
      this.engine = null;
    }
    this.loadedModel = null;
  }

  async clearConversationCache(): Promise<void> {
    if (this.engine) {
      await this.engine.resetChat();
    }
  }

  async stopGeneration(): Promise<void> {
    if (this.engine && this.isGenerating) {
      await this.engine.interruptGenerate();
    }
  }

  async generateReply(
    history: ChatMessage[],
    onToken: (partialText: string) => void,
    systemPrompt: string = DEFAULT_SYSTEM_PROMPT
  ): Promise<{ text: string; tokensPerSec?: number }> {
    if (!this.engine || !this.loadedModel) {
      throw new Error('Jarvis model is not loaded yet.');
    }
    if (this.isGenerating) {
      throw new Error('Generation is already in progress.');
    }

    this.isGenerating = true;
    const startedAt = Date.now();
    let tokenCount = 0;

    try {
      const messages = [
        { role: 'system' as const, content: systemPrompt },
        ...history
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-8)
          .map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.imageUri
              ? `[User attached an image: ${m.imageUri}]\n${m.content}`
              : m.content,
          })),
      ];

      const chunks = await this.engine.chat.completions.create({
        messages,
        stream: true,
        temperature: 0.45,
        top_p: 0.85,
        repetition_penalty: 1.1,
        max_tokens: 384,
      });

      let accumulated = '';
      for await (const chunk of chunks) {
        const delta = chunk.choices[0]?.delta?.content ?? '';
        if (delta) {
          accumulated += delta;
          tokenCount += 1;
          onToken(accumulated);
        }
      }

      const elapsedSec = Math.max((Date.now() - startedAt) / 1000, 0.1);
      const tokensPerSec =
        tokenCount > 0 ? Math.round((tokenCount / elapsedSec) * 10) / 10 : undefined;

      return { text: accumulated.trim(), tokensPerSec };
    } finally {
      this.isGenerating = false;
    }
  }

  speak(text: string, onDone?: () => void): void {
    const synth = globalThis.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      onDone?.();
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => onDone?.();
    utterance.onerror = () => onDone?.();
    synth.speak(utterance);
  }

  stopSpeaking(): void {
    globalThis.speechSynthesis?.cancel();
  }
}

export const llmService = new WebLLMService();
