const KEY_STORAGE = 'jarvis_gemini_api_key_v1';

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

