import { DEFAULT_SYSTEM_PROMPT } from '../constants/models';
import { ChatMessage } from '../types/ai';

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

let activeController: AbortController | null = null;

export function stopGeminiGeneration(): void {
  activeController?.abort();
  activeController = null;
}

export async function generateGeminiReply(
  apiKey: string,
  history: ChatMessage[],
  onToken: (partialText: string) => void,
  systemPrompt: string = DEFAULT_SYSTEM_PROMPT
): Promise<{ text: string; sources: string[] }> {
  const controller = new AbortController();
  activeController = controller;

  try {
    const contents = history
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-12)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const nowStr = new Date().toLocaleString();
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [
            {
              text: `${systemPrompt}\n\nCurrent local date/time: ${nowStr}.`,
            },
          ],
        },
        contents,
        tools: [{ google_search: {} }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 1024,
        },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error?.message ?? `Gemini API error (${res.status})`;
      throw new Error(msg);
    }

    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const fullText = parts
      .map((p: any) => p?.text ?? '')
      .join('')
      .trim();

    const groundingChunks = candidate?.groundingMetadata?.groundingChunks ?? [];
    const webTitles: string[] = [];
    for (const chunk of groundingChunks) {
      const title = chunk?.web?.title;
      if (title && !webTitles.includes(title)) {
        webTitles.push(title);
      }
    }

    const sources =
      webTitles.length > 0
        ? [`Gemini (${webTitles.slice(0, 3).join(', ')})`]
        : ['Gemini 2.5 Flash'];

    onToken(fullText || '(No response)');
    return { text: fullText || '(No response)', sources };
  } finally {
    if (activeController === controller) {
      activeController = null;
    }
  }
}

