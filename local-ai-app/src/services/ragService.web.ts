import { KnowledgeDoc, RetrievedChunk } from '../types/ai';
import { chunkText, scoreChunks } from '../utils/ragChunker';

const DOCS_KEY = 'local_ai_web_rag_docs_v1';
const CHUNKS_KEY = 'local_ai_web_rag_chunks_v1';

interface StoredChunk {
  docId: string;
  docTitle: string;
  content: string;
}

function readDocs(): KnowledgeDoc[] {
  try {
    const raw = globalThis.localStorage?.getItem(DOCS_KEY);
    return raw ? (JSON.parse(raw) as KnowledgeDoc[]) : [];
  } catch {
    return [];
  }
}

function readChunks(): StoredChunk[] {
  try {
    const raw = globalThis.localStorage?.getItem(CHUNKS_KEY);
    return raw ? (JSON.parse(raw) as StoredChunk[]) : [];
  } catch {
    return [];
  }
}

function writeStore(docs: KnowledgeDoc[], chunks: StoredChunk[]): void {
  try {
    globalThis.localStorage?.setItem(DOCS_KEY, JSON.stringify(docs));
    globalThis.localStorage?.setItem(CHUNKS_KEY, JSON.stringify(chunks));
  } catch {
    // Ignore storage quota errors
  }
}

class WebRagService {
  async listDocs(): Promise<KnowledgeDoc[]> {
    return readDocs().sort((a, b) => b.createdAt - a.createdAt);
  }

  async addTextDocument(title: string, text: string): Promise<KnowledgeDoc> {
    const cleanTitle = title.trim() || 'Untitled Note';
    const pieces = chunkText(text);
    if (pieces.length === 0) {
      throw new Error('Document is empty.');
    }

    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const doc: KnowledgeDoc = {
      id,
      title: cleanTitle,
      charCount: text.length,
      chunkCount: pieces.length,
      createdAt: Date.now(),
    };

    const nextDocs = [doc, ...readDocs()];
    const nextChunks = [
      ...readChunks(),
      ...pieces.map((content) => ({ docId: id, docTitle: cleanTitle, content })),
    ];
    writeStore(nextDocs, nextChunks);
    return doc;
  }

  async pickAndImportDocument(): Promise<KnowledgeDoc | null> {
    const doc = globalThis.document;
    if (!doc) {
      throw new Error('File picker is unavailable.');
    }

    return new Promise((resolve, reject) => {
      const input = doc.createElement('input');
      input.type = 'file';
      input.accept = '.txt,.md,.csv,.json,text/*';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        try {
          const text = await file.text();
          const saved = await this.addTextDocument(file.name, text);
          resolve(saved);
        } catch (err) {
          reject(err);
        }
      };
      input.click();
    });
  }

  async deleteDocument(id: string): Promise<void> {
    const nextDocs = readDocs().filter((d) => d.id !== id);
    const nextChunks = readChunks().filter((c) => c.docId !== id);
    writeStore(nextDocs, nextChunks);
  }

  async retrieveRelevant(query: string, topK = 3): Promise<RetrievedChunk[]> {
    return scoreChunks(query, readChunks(), topK);
  }
}

export const ragService = new WebRagService();

