import { getGeminiModel } from '../config/gemini.js';
import ApiError from '../utils/ApiError.js';

const localAbusePattern = /\b(?:kill yourself|kys|n[i1]gg(?:er|a)|f[a@]gg?[o0]t|asshole|bitch|cunt|fuck(?:ing)?|motherfucker|shithead)\b/i;

export async function moderateMessage(text) {
  if (localAbusePattern.test(text)) return false;
  const model = getGeminiModel();
  if (!model || process.env.CHAT_MODERATION_ENABLED === 'false') return true;
  try {
    const result = await model.generateContent({
      contents: [{
        role: 'user',
        parts: [{ text: `Classify this fan chat message for targeted harassment, hate, or threats. Reply only ALLOW or BLOCK.\nMessage: ${JSON.stringify(text)}` }]
      }],
      generationConfig: { temperature: 0, maxOutputTokens: 4 }
    });
    return (await result.response.text()).trim().toUpperCase() === 'ALLOW';
  } catch (error) {
    console.error('AI moderation unavailable:', error.message);
    throw new ApiError(503, 'Chat moderation is temporarily unavailable; please try again');
  }
}
