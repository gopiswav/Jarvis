export type ModelCategory = 'chat' | 'vision' | 'speech';

export interface ModelSpec {
  id: string;
  name: string;
  filename: string;
  url: string;
  mmprojFilename?: string;
  mmprojUrl?: string;
  sizeLabel: string;
  sizeBytes: number;
  ramRequiredLabel: string;
  description: string;
  category: ModelCategory;
  recommended?: boolean;
}

export interface InstalledModel {
  id: string;
  name: string;
  filename: string;
  uri: string;
  mmprojUri?: string;
  sizeBytes: number;
  category: ModelCategory;
  isCustom?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  tokensPerSec?: number;
  sources?: string[];
  imageUri?: string;
}

export type DownloadProgressState = {
  modelId: string;
  progress: number; // 0 to 1
  bytesWritten: number;
  totalBytes: number;
};

export interface KnowledgeDoc {
  id: string;
  title: string;
  chunkCount: number;
  charCount: number;
  createdAt: number;
}

export interface RetrievedChunk {
  docTitle: string;
  content: string;
  score: number;
}

export type SpeakingStyleId = 'adaptive' | 'formal' | 'casual' | 'gaul' | 'concise' | 'jarvis';

export interface SpeakingStyle {
  id: SpeakingStyleId;
  label: string;
  instruction: string;
}

export interface SavedConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

