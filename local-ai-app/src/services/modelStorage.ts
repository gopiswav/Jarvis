import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { CURATED_MODELS } from '../constants/models';
import { DownloadProgressState, InstalledModel, ModelSpec } from '../types/ai';

const MODELS_DIR_NAME = 'models';

function getModelsDirectory(): Directory {
  return new Directory(Paths.document, MODELS_DIR_NAME);
}

export function ensureModelsDirectory(): Directory {
  const dir = getModelsDirectory();
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx >= 2 ? 2 : 0)} ${units[idx]}`;
}

function inferCategory(filename: string): 'chat' | 'speech' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.bin')) return 'speech';
  return 'chat';
}

export async function listInstalledModels(): Promise<InstalledModel[]> {
  const dir = ensureModelsDirectory();
  const entries = dir.list();
  const models: InstalledModel[] = [];

  for (const entry of entries) {
    const lower = entry.name.toLowerCase();
    // Skip standalone mmproj files; they are linked to their parent vision model
    if (lower.startsWith('mmproj-')) continue;
    if (entry instanceof File && (lower.endsWith('.gguf') || lower.endsWith('.bin'))) {
      const curated = CURATED_MODELS.find((m) => m.filename === entry.name);
      let mmprojUri: string | undefined;
      let totalSize = entry.size ?? 0;

      if (curated?.mmprojFilename) {
        const mmprojFile = new File(dir, curated.mmprojFilename);
        if (mmprojFile.exists) {
          mmprojUri = mmprojFile.uri;
          totalSize += mmprojFile.size ?? 0;
        }
      }

      models.push({
        id: curated?.id ?? `custom-${entry.name}`,
        name: curated?.name ?? entry.name.replace(/\.(gguf|bin)$/i, ''),
        filename: entry.name,
        uri: entry.uri,
        mmprojUri,
        sizeBytes: totalSize,
        category: curated?.category ?? inferCategory(entry.name),
        isCustom: !curated,
      });
    }
  }

  return models.sort((a, b) => a.name.localeCompare(b.name));
}

export async function downloadModel(
  spec: ModelSpec,
  onProgress: (state: DownloadProgressState) => void,
  signal?: AbortSignal
): Promise<InstalledModel> {
  const dir = ensureModelsDirectory();
  const destination = new File(dir, spec.filename);
  const mmprojDest = spec.mmprojFilename ? new File(dir, spec.mmprojFilename) : null;

  try {
    const mainWeightFraction = spec.mmprojUrl ? 0.72 : 1;
    const downloaded = await File.downloadFileAsync(spec.url, destination, {
      idempotent: true,
      signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        const effectiveTotal = totalBytes > 0 ? totalBytes : spec.sizeBytes;
        const rawProgress = effectiveTotal > 0 ? Math.min(bytesWritten / effectiveTotal, 1) : 0;
        onProgress({
          modelId: spec.id,
          progress: rawProgress * mainWeightFraction,
          bytesWritten,
          totalBytes: spec.sizeBytes,
        });
      },
    });

    let mmprojUri: string | undefined;
    let totalSize = downloaded.size ?? spec.sizeBytes;

    if (spec.mmprojUrl && mmprojDest) {
      const mmprojFile = await File.downloadFileAsync(spec.mmprojUrl, mmprojDest, {
        idempotent: true,
        signal,
        onProgress: ({ bytesWritten, totalBytes }) => {
          const mmProgress = totalBytes > 0 ? Math.min(bytesWritten / totalBytes, 1) : 0;
          onProgress({
            modelId: spec.id,
            progress: 0.72 + mmProgress * 0.28,
            bytesWritten: Math.round(spec.sizeBytes * (0.72 + mmProgress * 0.28)),
            totalBytes: spec.sizeBytes,
          });
        },
      });
      mmprojUri = mmprojFile.uri;
      totalSize = (downloaded.size ?? 0) + (mmprojFile.size ?? 0);
    }

    return {
      id: spec.id,
      name: spec.name,
      filename: spec.filename,
      uri: downloaded.uri,
      mmprojUri,
      sizeBytes: totalSize,
      category: spec.category,
      isCustom: false,
    };
  } catch (error) {
    // Clean up partial download if aborted or failed
    for (const f of [destination, mmprojDest]) {
      if (f?.exists) {
        try {
          f.delete();
        } catch {
          // Ignore cleanup errors
        }
      }
    }
    throw error;
  }
}

export async function importLocalModel(): Promise<InstalledModel | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: false,
    multiple: false,
  });

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];
  const lower = asset.name.toLowerCase();
  if (!lower.endsWith('.gguf') && !lower.endsWith('.bin')) {
    throw new Error('Please select a .gguf (chat) or .bin (Whisper) model file.');
  }

  const dir = ensureModelsDirectory();
  const source = new File(asset.uri);
  const destination = new File(dir, asset.name);

  if (destination.exists) {
    destination.delete();
  }
  source.copy(destination);

  return {
    id: `custom-${asset.name}`,
    name: asset.name.replace(/\.(gguf|bin)$/i, ''),
    filename: asset.name,
    uri: destination.uri,
    sizeBytes: destination.size ?? asset.size ?? 0,
    category: inferCategory(asset.name),
    isCustom: true,
  };
}

export function deleteInstalledModel(filename: string): void {
  const dir = ensureModelsDirectory();
  const target = new File(dir, filename);
  if (target.exists) {
    target.delete();
  }
  const curated = CURATED_MODELS.find((m) => m.filename === filename);
  if (curated?.mmprojFilename) {
    const mmprojTarget = new File(dir, curated.mmprojFilename);
    if (mmprojTarget.exists) {
      mmprojTarget.delete();
    }
  }
}

