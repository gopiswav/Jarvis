import { File, Paths } from 'expo-file-system';

const SETTINGS_FILE = 'jarvis_settings.json';

interface AppSettings {
  geminiApiKey?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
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

export async function getSupabaseConfig(): Promise<{ url: string; anonKey: string }> {
  const s = readSettings();
  return {
    url: s.supabaseUrl ?? '',
    anonKey: s.supabaseAnonKey ?? '',
  };
}

export async function setSupabaseConfig(url: string, anonKey: string): Promise<void> {
  const current = readSettings();
  writeSettings({
    ...current,
    supabaseUrl: url.trim(),
    supabaseAnonKey: anonKey.trim(),
  });
}
