import { GoogleGenAI } from '@google/genai';

export function getGeminiServerClient(): {
  ai: GoogleGenAI | null;
  error?: string;
} {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ai: null,
      error:
        'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets to enable AI responses.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  return { ai };
}
