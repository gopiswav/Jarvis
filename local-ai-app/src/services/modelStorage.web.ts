import { CURATED_MODELS } from '../constants/models';
import { DownloadProgressState, InstalledModel, ModelSpec } from '../types/ai';

const STORAGE_KEY = 'local_ai_web_installed_models_v2';

function readStoredModels(): InstalledModel[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as InstalledModel[];
    }
  } catch {
    // Ignore storage errors
  }

  // Seed default preview models on web (1.5B default + 3B option, plus vision & speech)
  const starter15b = CURATED_MODELS.find((m) => m.id === 'qwen2.5-1.5b-q4')!;
  const starter3b = CURATED_MODELS.find((m) => m.id === 'qwen2.5-3b-q4')!;
  const starterVision = CURATED_MODELS.find((m) => m.category === 'vision')!;
  const starterSpeech = CURATED_MODELS.find((m) => m.category === 'speech')!;
  const seeded: InstalledModel[] = [
    {
      id: starter15b.id,
      name: `${starter15b.name} (Web Preview)`,
      filename: starter15b.filename,
      uri: `web-preview://${starter15b.filename}`,
      sizeBytes: starter15b.sizeBytes,
      category: 'chat',
      isCustom: false,
    },
    {
      id: starter3b.id,
      name: `${starter3b.name} (Web Preview)`,
      filename: starter3b.filename,
      uri: `web-preview://${starter3b.filename}`,
      sizeBytes: starter3b.sizeBytes,
      category: 'chat',
      isCustom: false,
    },
    {
      id: starterVision.id,
      name: `${starterVision.name} (Web Preview)`,
      filename: starterVision.filename,
      uri: `web-preview://${starterVision.filename}`,
      mmprojUri: `web-preview://${starterVision.mmprojFilename}`,
      sizeBytes: starterVision.sizeBytes,
      category: 'vision',
      isCustom: false,
    },
    {
      id: starterSpeech.id,
      name: `${starterSpeech.name} (Web Preview)`,
      filename: starterSpeech.filename,
      uri: `web-preview://${starterSpeech.filename}`,
      sizeBytes: starterSpeech.sizeBytes,
      category: 'speech',
      isCustom: false,
    },
  ];
  writeStoredModels(seeded);
  return seeded;
}

function writeStoredModels(models: InstalledModel[]): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(models));
  } catch {
    // Ignore storage errors
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx >= 2 ? 2 : 0)} ${units[idx]}`;
}

export async function listInstalledModels(): Promise<InstalledModel[]> {
  return readStoredModels();
}

export async function downloadModel(
  spec: ModelSpec,
  onProgress: (state: DownloadProgressState) => void,
  signal?: AbortSignal
): Promise<InstalledModel> {
  // Simulate download progress in browser preview
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    if (signal?.aborted) {
      const err = new Error('Download aborted');
      err.name = 'AbortError';
      throw err;
    }
    await new Promise((r) => setTimeout(r, 120));
    onProgress({
      modelId: spec.id,
      progress: i / steps,
      bytesWritten: Math.round((spec.sizeBytes * i) / steps),
      totalBytes: spec.sizeBytes,
    });
  }

  const installedModel: InstalledModel = {
    id: spec.id,
    name: `${spec.name} (Web Preview)`,
    filename: spec.filename,
    uri: `web-preview://${spec.filename}`,
    mmprojUri: spec.mmprojFilename ? `web-preview://${spec.mmprojFilename}` : undefined,
    sizeBytes: spec.sizeBytes,
    category: spec.category,
    isCustom: false,
  };

  const current = readStoredModels().filter((m) => m.filename !== spec.filename);
  writeStoredModels([...current, installedModel]);
  return installedModel;
}

export async function importLocalModel(): Promise<InstalledModel | null> {
  throw new Error('Importing .gguf files into native storage is available on Android/iOS builds.');
}

export function deleteInstalledModel(filename: string): void {
  const next = readStoredModels().filter((m) => m.filename !== filename);
  writeStoredModels(next);
}

