import * as SQLite from 'expo-sqlite';
import { SavedConversation } from '../types/ai';

const DB_NAME = 'jarvis_history.db';

class NativeChatHistoryService {
  private db: SQLite.SQLiteDatabase | null = null;

  private async getDb(): Promise<SQLite.SQLiteDatabase> {
    if (this.db) return this.db;
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        messages_json TEXT NOT NULL
      );
    `);
    this.db = db;
    return db;
  }

  async listConversations(): Promise<SavedConversation[]> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<{
      id: string;
      title: string;
      updated_at: number;
      messages_json: string;
    }>('SELECT id, title, updated_at, messages_json FROM conversations ORDER BY updated_at DESC');

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      updatedAt: r.updated_at,
      messages: JSON.parse(r.messages_json),
    }));
  }

  async saveConversation(conv: SavedConversation): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO conversations (id, title, updated_at, messages_json)
       VALUES (?, ?, ?, ?)`,
      conv.id,
      conv.title,
      conv.updatedAt,
      JSON.stringify(conv.messages)
    );
  }

  async deleteConversation(id: string): Promise<void> {
    const db = await this.getDb();
    await db.runAsync('DELETE FROM conversations WHERE id = ?', id);
  }
}

export const chatHistoryService = new NativeChatHistoryService();

