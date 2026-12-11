import * as Speech from 'expo-speech';
import {
  initLlama,
  LlamaContext,
  releaseAllLlama,
  RNLlamaMessagePart,
  RNLlamaOAICompatibleMessage,
} from 'llama.rn';
import { Platform } from 'react-native';
import { DEFAULT_SYSTEM_PROMPT } from '../constants/models';
import { ChatMessage, InstalledModel } from '../types/ai';

class OfflineLLMService {
  private context: LlamaContext | null = null;
  private loadedModel: InstalledModel | null = null;
  private visionEnabled = false;
  private isGenerating = false;

  getLoadedModel(): InstalledModel | null {
    return this.loadedModel;
  }

  hasVisionSupport(): boolean {
    return this.visionEnabled;
  }

  getIsGenerating(): boolean {
    return this.isGenerating;
  }

  /**
   * Loads a GGUF model into memory, releasing any previously loaded model first.
   * On 4-6 GB RAM phones, only one model should reside in memory at a time.
   */
  async loadModel(
    model: InstalledModel,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (this.loadedModel?.uri === model.uri && this.context) {
      return;
    }

    await this.unloadModel();

    const isIOS = Platform.OS === 'ios';
    let ctx: LlamaContext;
    try {
      ctx = await initLlama(
        {
          model: model.uri,
          n_ctx: 2048,
          n_batch: 256,
          n_threads: isIOS ? 4 : 4,
          // Metal acceleration on iOS; keep conservative on budget Android devices
          n_gpu_layers: isIOS ? 99 : 0,
          use_mlock: false,
        },
        onProgress
      );
    } catch (err: any) {
      const msg = String(err?.message ?? err ?? '');
      if (
        msg.includes('JSI bindings') ||
        msg.includes('null') ||
        msg.includes('not found') ||
        msg.includes('UnsatisfiedLinkError') ||
        msg.includes('RNLlama')
      ) {
        throw new Error(
          'Model GGUF offline butuh HP 64-bit (arm64-v8a). Di HP 32-bit, buka Controls (kanan atas) → isi Gemini API Key gratis → nyalakan ikon Globe.'
        );
      }
      throw err;
    }

    let mmReady = false;
    if (model.mmprojUri) {
      mmReady = await ctx.initMultimodal({
        path: model.mmprojUri,
        use_gpu: isIOS,
        image_max_tokens: 512,
      });
    }

    this.context = ctx;
    this.loadedModel = model;
    this.visionEnabled = mmReady;
  }

  async unloadModel(): Promise<void> {
    if (this.context) {
      try {
        if (this.visionEnabled) {
          await this.context.releaseMultimodal();
        }
        await this.context.release();
      } catch {
        await releaseAllLlama();
      }
      this.context = null;
      this.loadedModel = null;
      this.visionEnabled = false;
    }
  }

  async clearConversationCache(): Promise<void> {
    if (this.context) {
      await this.context.clearCache(false);
    }
  }

  async stopGeneration(): Promise<void> {
    if (this.context && this.isGenerating) {
      await this.context.stopCompletion();
    }
  }

  async generateReply(
    history: ChatMessage[],
    onToken: (partialText: string) => void,
    systemPrompt: string = DEFAULT_SYSTEM_PROMPT
  ): Promise<{ text: string; tokensPerSec?: number }> {
    if (!this.context) {
      throw new Error('No offline model is loaded.');
    }
    if (this.isGenerating) {
      throw new Error('Generation is already in progress.');
    }

    this.isGenerating = true;
    try {
      const messages: RNLlamaOAICompatibleMessage[] = [
        { role: 'system', content: systemPrompt },
        ...history
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-12) // Keep recent turns to stay within 2048-token budget
          .map((m): RNLlamaOAICompatibleMessage => {
            if (m.imageUri && this.visionEnabled) {
              const parts: RNLlamaMessagePart[] = [
                { type: 'image_url', image_url: { url: m.imageUri } },
                { type: 'text', text: m.content || 'Describe this image.' },
              ];
              return { role: m.role, content: parts };
            }
            return { role: m.role, content: m.content };
          }),
      ];

      let accumulated = '';
      const result = await this.context.completion(
        {
          messages,
          n_predict: 384,
          temperature: 0.45,
          top_p: 0.85,
          penalty_repeat: 1.1,
          stop: ['</s>', '<|end|>', '<|eot_id|>', '<|im_end|>'],
        },
        (data) => {
          if (data.token) {
            accumulated += data.token;
            onToken(accumulated);
          }
        }
      );

      const finalText = (result.text || accumulated).trim();
      const tokensPerSec = result.timings?.predicted_per_second
        ? Math.round(result.timings.predicted_per_second * 10) / 10
        : undefined;

      return { text: finalText, tokensPerSec };
    } finally {
      this.isGenerating = false;
    }
  }

  speak(text: string, onDone?: () => void): void {
    Speech.stop();
    Speech.speak(text, {
      rate: 1.0,
      pitch: 1.0,
      onDone,
      onStopped: onDone,
      onError: onDone,
    });
  }

  stopSpeaking(): void {
    Speech.stop();
  }
}

export const llmService = new OfflineLLMService();

