import { ModelSpec, SpeakingStyle } from '../types/ai';

/**
 * Curated GGUF models sized for 4-6 GB RAM phones.
 * Keeping models under ~1.1 GB (Q4_K_M) leaves enough headroom for OS + KV cache.
 */
export const CURATED_MODELS: ModelSpec[] = [
  {
    id: 'qwen2.5-0.5b-q4',
    name: 'Qwen 2.5 0.5B Instruct',
    filename: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    url: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    sizeLabel: '491 MB',
    sizeBytes: 491_000_000,
    ramRequiredLabel: '4 GB RAM+',
    description: 'Fastest & lightest. Great for quick Q&A and older 4 GB phones.',
    category: 'chat',
    recommended: true,
  },
  {
    id: 'llama-3.2-1b-q4',
    name: 'Llama 3.2 1B Instruct',
    filename: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    url: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    sizeLabel: '808 MB',
    sizeBytes: 808_000_000,
    ramRequiredLabel: '4-6 GB RAM',
    description: 'Balanced quality and speed for everyday offline chat.',
    category: 'chat',
  },
  {
    id: 'qwen2.5-1.5b-q4',
    name: 'Qwen 2.5 1.5B Instruct',
    filename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    sizeLabel: '1.12 GB',
    sizeBytes: 1_120_000_000,
    ramRequiredLabel: '6 GB RAM',
    description: 'Smartest for 6 GB phones. Much cleaner Indonesian & everyday Q&A.',
    category: 'chat',
  },
  {
    id: 'qwen2.5-3b-q4',
    name: 'Qwen 2.5 3B Instruct',
    filename: 'qwen2.5-3b-instruct-q4_k_m.gguf',
    url: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',
    sizeLabel: '2.10 GB',
    sizeBytes: 2_100_000_000,
    ramRequiredLabel: '8 GB+ / PC',
    description: 'Best everyday knowledge & natural Indonesian (recommended for browser/PC or 8 GB+ phones).',
    category: 'chat',
  },
  {
    id: 'smolvlm-500m-vision',
    name: 'SmolVLM 500M Vision',
    filename: 'SmolVLM-500M-Instruct-Q8_0.gguf',
    url: 'https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/SmolVLM-500M-Instruct-Q8_0.gguf',
    mmprojFilename: 'mmproj-SmolVLM-500M-Instruct-Q8_0.gguf',
    mmprojUrl: 'https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf',
    sizeLabel: '625 MB',
    sizeBytes: 625_000_000,
    ramRequiredLabel: '4-6 GB RAM',
    description: 'Compact offline vision + chat model (includes mmproj encoder).',
    category: 'vision',
    recommended: true,
  },
  {
    id: 'whisper-tiny-en',
    name: 'Whisper Tiny (English)',
    filename: 'ggml-tiny.en.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin',
    sizeLabel: '75 MB',
    sizeBytes: 75_000_000,
    ramRequiredLabel: '4 GB RAM+',
    description: 'Fast offline English speech-to-text for voice input.',
    category: 'speech',
    recommended: true,
  },
  {
    id: 'whisper-tiny-multi',
    name: 'Whisper Tiny (Multilingual)',
    filename: 'ggml-tiny.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin',
    sizeLabel: '75 MB',
    sizeBytes: 75_000_000,
    ramRequiredLabel: '4 GB RAM+',
    description: 'Offline speech-to-text supporting 90+ languages.',
    category: 'speech',
  },
];

export const SPEAKING_STYLES: SpeakingStyle[] = [
  {
    id: 'adaptive',
    label: 'Adaptive',
    instruction:
      'Mirror the user’s tone and language naturally: if the user is casual, reply casually; if formal, reply formally.',
  },
  {
    id: 'jarvis',
    label: 'Jarvis',
    instruction:
      'Speak like Jarvis: sharp, polite, confident, and address the user as Boss when natural.',
  },
  {
    id: 'casual',
    label: 'Santai',
    instruction:
      'Speak in a relaxed, friendly, everyday conversational tone (e.g., natural Indonesian like "aku/kamu" or casual English).',
  },
  {
    id: 'gaul',
    label: 'Gaul',
    instruction:
      'Speak in natural, fun Indonesian slang (bahasa gaul sehari-hari seperti "gue/lo", "nggak", "banget", "santuy", "oke siap") while still answering clearly and accurately.',
  },
  {
    id: 'formal',
    label: 'Formal',
    instruction:
      'Use polite, well-structured, professional language with proper grammar and clear formatting.',
  },
  {
    id: 'concise',
    label: 'Singkat',
    instruction:
      'Be ultra-concise and direct. Give the exact answer in 1-3 short sentences with zero filler.',
  },
];

export const DEFAULT_SYSTEM_PROMPT =
  'You are Jarvis, a helpful AI assistant. ' +
  'Always reply in the exact same language as the user using clean, natural, typo-free grammar. ' +
  'Answer the question directly in your very first sentence (for example, if asked "who is...", name the person immediately instead of defining the role). ' +
  'Only use provided web/document context if it directly answers the question; otherwise ignore irrelevant context.';

