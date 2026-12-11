import { SavedConversation } from '../types/ai';

const STORAGE_KEY = 'jarvis_saved_conversations_v1';

function readAll(): SavedConversation[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedConversation[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: SavedConversation[]): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

class WebChatHistoryService {
  async listConversations(): Promise<SavedConversation[]> {
    return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async saveConversation(conv: SavedConversation): Promise<void> {
    const filtered = readAll().filter((c) => c.id !== conv.id);
    writeAll([conv, ...filtered].slice(0, 50));
  }

  async deleteConversation(id: string): Promise<void> {
    writeAll(readAll().filter((c) => c.id !== id));
  }
}

export const chatHistoryService = new WebChatHistoryService();

