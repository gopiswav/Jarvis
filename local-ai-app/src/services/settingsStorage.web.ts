const KEY_STORAGE = 'jarvis_gemini_api_key_v1';
const SUPABASE_URL_KEY = 'jarvis_supabase_url_v1';
const SUPABASE_ANON_KEY = 'jarvis_supabase_anon_v1';

export async function getGeminiApiKey(): Promise<string> {
  try {
    return globalThis.localStorage?.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export async function setGeminiApiKey(key: string): Promise<void> {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      globalThis.localStorage?.setItem(KEY_STORAGE, trimmed);
    } else {
      globalThis.localStorage?.removeItem(KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function getSupabaseConfig(): Promise<{ url: string; anonKey: string }> {
  try {
    return {
      url: globalThis.localStorage?.getItem(SUPABASE_URL_KEY) ?? '',
      anonKey: globalThis.localStorage?.getItem(SUPABASE_ANON_KEY) ?? '',
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export async function setSupabaseConfig(url: string, anonKey: string): Promise<void> {
  try {
    const cleanUrl = url.trim();
    const cleanKey = anonKey.trim();
    if (cleanUrl) {
      globalThis.localStorage?.setItem(SUPABASE_URL_KEY, cleanUrl);
    } else {
      globalThis.localStorage?.removeItem(SUPABASE_URL_KEY);
    }
    if (cleanKey) {
      globalThis.localStorage?.setItem(SUPABASE_ANON_KEY, cleanKey);
    } else {
      globalThis.localStorage?.removeItem(SUPABASE_ANON_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
