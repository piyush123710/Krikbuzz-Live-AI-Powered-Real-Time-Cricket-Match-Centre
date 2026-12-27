import { GoogleGenerativeAI } from '@google/generative-ai';

let cachedModel;

export function getGeminiModel() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || process.env.AI_ENABLED === 'false') return null;
  if (cachedModel) return cachedModel;
  const client = new GoogleGenerativeAI(apiKey);
  cachedModel = client.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' });
  return cachedModel;
}
