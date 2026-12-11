export interface WebSearchResult {
  title: string;
  snippet: string;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

const CONVERSATIONAL_STOP_PHRASES = [
  /^(saya|aku|gw|gue)\s+(nanya|tanya|minta|bilang)/i,
  /^(bukan|jangan|kenapa|kok|gimana|tolong|makasih|terima kasih|oke|ok|ya|iya|halo|hai|hi|hello)/i,
];

/**
 * Strips conversational question prefixes so Wikipedia/DuckDuckGo receive clean entity keywords.
 * Returns empty string for non-search conversational follow-ups.
 */
function extractSearchKeywords(query: string): string {
  const raw = query.trim();
  if (CONVERSATIONAL_STOP_PHRASES.some((rx) => rx.test(raw))) {
    return '';
  }

  const cleaned = raw
    .replace(/[?!.]+$/g, '')
    .replace(
      /^(siapa(?:kah)?|apa(?:kah)?|kapan(?:kah)?|dimana|di mana|jelaskan|ceritakan|tolong jelaskan|info(?:rmasi)? terbaru tentang|berita terbaru tentang|who is|who was|what is|tell me about|explain)\s+/i,
      ''
    )
    .replace(/^(itu|si|sang|the)\s+/i, '')
    .trim();

  if (cleaned.split(/\s+/).length > 7) {
    return '';
  }

  return cleaned;
}

async function fetchWithTimeout(url: string, timeoutMs = 5000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipediaLang(
  lang: 'id' | 'en',
  query: string
): Promise<WebSearchResult[]> {
  try {
    const url =
      `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=` +
      encodeURIComponent(query) +
      `&gsrlimit=2&prop=extracts&exintro=1&explaintext=1&exchars=450&format=json&origin=*`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = data?.query?.pages;
    if (!pages || typeof pages !== 'object') return [];

    return Object.values(pages)
      .sort((a: any, b: any) => (a.index ?? 99) - (b.index ?? 99))
      .map((page: any) => ({
        title: `Wikipedia (${lang.toUpperCase()}): ${page.title}`,
        snippet: stripHtml(page.extract ?? ''),
      }))
      .filter((r) => r.snippet.length > 0);
  } catch {
    return [];
  }
}

async function searchDuckDuckGo(query: string): Promise<WebSearchResult[]> {
  try {
    const url =
      `https://api.duckduckgo.com/?q=` +
      encodeURIComponent(query) +
      `&format=json&no_html=1&skip_disambig=1`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return [];
    const data = await res.json();
    const results: WebSearchResult[] = [];

    if (data?.AbstractText) {
      results.push({
        title: `Web: ${data.Heading || query}`,
        snippet: String(data.AbstractText),
      });
    }

    return results;
  } catch {
    return [];
  }
}

export async function searchWebContext(query: string): Promise<WebSearchResult[]> {
  const keywords = extractSearchKeywords(query);
  if (!keywords) return [];

  const [wikiId, wikiEn, ddg] = await Promise.all([
    searchWikipediaLang('id', keywords),
    searchWikipediaLang('en', keywords),
    searchDuckDuckGo(keywords),
  ]);

  const combined = [...ddg, ...wikiId, ...wikiEn].filter((r) => r.snippet.length > 0);
  return combined.slice(0, 3);
}

export function buildWebSystemPrompt(
  basePrompt: string,
  results: WebSearchResult[]
): string {
  const nowStr = new Date().toLocaleString();
  if (results.length === 0) {
    return `${basePrompt}\n\nCurrent local date/time: ${nowStr}.`;
  }

  const block = results
    .map((r, i) => `[Web ${i + 1} - ${r.title}]\n${r.snippet}`)
    .join('\n\n');

  return (
    `${basePrompt}\n\n` +
    `Current local date/time: ${nowStr}.\n` +
    `Use these live web search results to answer accurately:\n\n` +
    `${block}`
  );
}
