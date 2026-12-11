import { RetrievedChunk } from '../types/ai';

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'with',
  'to', 'for', 'of', 'as', 'by', 'from', 'that', 'this', 'it', 'are', 'was',
  'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'can',
  'could', 'should', 'what', 'when', 'where', 'who', 'how', 'why', 'my', 'me',
]);

export function chunkText(text: string, chunkSize = 420, overlap = 60): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = Math.max(
        cleaned.lastIndexOf('\n', end),
        cleaned.lastIndexOf('. ', end),
        cleaned.lastIndexOf(' ', end)
      );
      if (lastBreak > start + chunkSize * 0.5) {
        end = lastBreak + 1;
      }
    }

    const slice = cleaned.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function scoreChunks(
  query: string,
  chunks: Array<{ docTitle: string; content: string }>,
  topK = 3
): RetrievedChunk[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || chunks.length === 0) return [];

  const totalDocs = chunks.length;
  const docFreq = new Map<string, number>();

  for (const chunk of chunks) {
    const unique = new Set(tokenize(chunk.content));
    for (const term of queryTokens) {
      if (unique.has(term)) {
        docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
      }
    }
  }

  const scored: RetrievedChunk[] = [];
  for (const chunk of chunks) {
    const tokens = tokenize(chunk.content);
    if (tokens.length === 0) continue;

    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }

    let score = 0;
    for (const term of queryTokens) {
      const freq = tf.get(term) ?? 0;
      if (freq === 0) continue;
      const df = docFreq.get(term) ?? 1;
      const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));
      score += idf * ((freq * 1.5) / (freq + 0.5 + 0.25 * (tokens.length / 60)));
    }

    if (score > 0) {
      scored.push({
        docTitle: chunk.docTitle,
        content: chunk.content,
        score,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

export function buildRagSystemPrompt(
  basePrompt: string,
  retrieved: RetrievedChunk[]
): string {
  if (retrieved.length === 0) return basePrompt;

  const contextBlock = retrieved
    .map((c, idx) => `[Source ${idx + 1}: ${c.docTitle}]\n${c.content}`)
    .join('\n\n');

  return (
    `${basePrompt}\n\n` +
    `Use the following offline notes/documents from the user's device when relevant, and mention the source name:\n\n` +
    `${contextBlock}`
  );
}

