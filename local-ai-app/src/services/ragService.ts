import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { KnowledgeDoc, RetrievedChunk } from '../types/ai';
import { chunkText, scoreChunks } from '../utils/ragChunker';

const DB_NAME = 'local_ai_rag.db';

class NativeRagService {
  private db: SQLite.SQLiteDatabase | null = null;

  private async getDb(): Promise<SQLite.SQLiteDatabase> {
    if (this.db) return this.db;
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS docs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        char_count INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        doc_id TEXT NOT NULL,
        doc_title TEXT NOT NULL,
        content TEXT NOT NULL,
        FOREIGN KEY (doc_id) REFERENCES docs(id) ON DELETE CASCADE
      );
    `);
    this.db = db;
    return db;
  }

  async listDocs(): Promise<KnowledgeDoc[]> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<{
      id: string;
      title: string;
      char_count: number;
      created_at: number;
      chunk_count: number;
    }>(`
      SELECT d.id, d.title, d.char_count, d.created_at, COUNT(c.id) as chunk_count
      FROM docs d
      LEFT JOIN chunks c ON c.doc_id = d.id
      GROUP BY d.id
      ORDER BY d.created_at DESC
    `);

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      charCount: r.char_count,
      chunkCount: r.chunk_count,
      createdAt: r.created_at,
    }));
  }

  async addTextDocument(title: string, text: string): Promise<KnowledgeDoc> {
    const cleanTitle = title.trim() || 'Untitled Note';
    const chunks = chunkText(text);
    if (chunks.length === 0) {
      throw new Error('Document is empty.');
    }

    const db = await this.getDb();
    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const createdAt = Date.now();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'INSERT INTO docs (id, title, char_count, created_at) VALUES (?, ?, ?, ?)',
        id,
        cleanTitle,
        text.length,
        createdAt
      );
      for (const content of chunks) {
        await db.runAsync(
          'INSERT INTO chunks (doc_id, doc_title, content) VALUES (?, ?, ?)',
          id,
          cleanTitle,
          content
        );
      }
    });

    return {
      id,
      title: cleanTitle,
      charCount: text.length,
      chunkCount: chunks.length,
      createdAt,
    };
  }

  async pickAndImportDocument(): Promise<KnowledgeDoc | null> {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['text/*', 'application/json'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.length) {
      return null;
    }

    const asset = result.assets[0];
    const file = new File(asset.uri);
    const text = await file.text();
    return this.addTextDocument(asset.name, text);
  }

  async deleteDocument(id: string): Promise<void> {
    const db = await this.getDb();
    await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', id);
    await db.runAsync('DELETE FROM docs WHERE id = ?', id);
  }

  async retrieveRelevant(query: string, topK = 3): Promise<RetrievedChunk[]> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<{ doc_title: string; content: string }>(
      'SELECT doc_title, content FROM chunks'
    );
    return scoreChunks(
      query,
      rows.map((r) => ({ docTitle: r.doc_title, content: r.content })),
      topK
    );
  }
}

export const ragService = new NativeRagService();

