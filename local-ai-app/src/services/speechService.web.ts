import { InstalledModel } from '../types/ai';

class WebSpeechService {
  private loadedModel: InstalledModel | null = null;

  getLoadedModel(): InstalledModel | null {
    return this.loadedModel;
  }

  async loadModel(model: InstalledModel): Promise<void> {
    await new Promise((r) => setTimeout(r, 100));
    this.loadedModel = model;
  }

  async unloadModel(): Promise<void> {
    this.loadedModel = null;
  }

  async transcribeFile(transcriptOrUri: string): Promise<string> {
    // On web, useVoiceRecorder.web.ts already produces the transcript via Web Speech API
    return transcriptOrUri.trim();
  }
}

export const speechService = new WebSpeechService();

