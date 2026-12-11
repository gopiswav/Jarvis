import { Platform } from 'react-native';
import { initWhisper, releaseAllWhisper, WhisperContext } from 'whisper.rn';
import { InstalledModel } from '../types/ai';

class OfflineSpeechService {
  private context: WhisperContext | null = null;
  private loadedModel: InstalledModel | null = null;

  getLoadedModel(): InstalledModel | null {
    return this.loadedModel;
  }

  async loadModel(model: InstalledModel): Promise<void> {
    if (this.loadedModel?.uri === model.uri && this.context) {
      return;
    }

    await this.unloadModel();

    this.context = await initWhisper({
      filePath: model.uri,
      useGpu: Platform.OS === 'ios',
      useCoreMLIos: Platform.OS === 'ios',
    });
    this.loadedModel = model;
  }

  async unloadModel(): Promise<void> {
    if (this.context) {
      try {
        await this.context.release();
      } catch {
        await releaseAllWhisper();
      }
      this.context = null;
      this.loadedModel = null;
    }
  }

  async transcribeFile(audioUri: string): Promise<string> {
    if (!this.context || !this.loadedModel) {
      throw new Error('No Whisper voice model is loaded.');
    }

    const isEnglishOnly = this.loadedModel.filename.includes('.en.');
    const { promise } = this.context.transcribe(audioUri, {
      language: isEnglishOnly ? 'en' : 'auto',
      maxThreads: 4,
    });

    const result = await promise;
    return (result.result || '').trim();
  }
}

export const speechService = new OfflineSpeechService();
