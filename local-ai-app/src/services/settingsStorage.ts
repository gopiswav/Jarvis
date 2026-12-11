import { File, Paths } from 'expo-file-system';

const SETTINGS_FILE = 'jarvis_settings.json';

interface AppSettings {
  geminiApiKey?: string;
}

function readSettings(): AppSettings {
  try {
    const file = new File(Paths.document, SETTINGS_FILE);
    if (!file.exists) return {};
    const raw = file.textSync();
    return raw ? (JSON.parse(raw) as AppSettings) : {};
  } catch {
    return {};
  }
}

function writeSettings(next: AppSettings): void {
  const file = new File(Paths.document, SETTINGS_FILE);
  file.write(JSON.stringify(next));
}

export async function getGeminiApiKey(): Promise<string> {
  return readSettings().geminiApiKey ?? '';
}

export async function setGeminiApiKey(key: string): Promise<void> {
  const current = readSettings();
  writeSettings({ ...current, geminiApiKey: key.trim() });
}

