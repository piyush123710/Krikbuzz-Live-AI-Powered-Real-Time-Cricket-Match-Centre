import { getGeminiModel } from '../config/gemini.js';

export function fallbackCommentary(ball) {
  if (ball.extras === 'wide') return `Wide from ${ball.bowler}; an extra run.`;
  if (ball.extras === 'no-ball') return `No-ball from ${ball.bowler}; an extra run.`;
  if (ball.wicket) return `${ball.batsman} is gone! ${ball.bowler} breaks through.`;
  if (ball.batsmanRuns === 6) return `Six! ${ball.batsman} launches it over the rope.`;
  if (ball.batsmanRuns === 4) return `Four! ${ball.batsman} finds the boundary.`;
  if (ball.runs === 0) return `Dot ball from ${ball.bowler}; ${ball.batsman} cannot score.`;
  return `${ball.batsman} takes ${ball.runs} run${ball.runs === 1 ? '' : 's'} from the delivery.`;
}

export async function generateCommentary(ball) {
  const fallback = fallbackCommentary(ball);
  const model = getGeminiModel();
  if (!model) return fallback;
  let timeoutId;
  try {
    const result = await Promise.race([
      model.generateContent({
        contents: [{
          role: 'user',
          parts: [{
            text: `Write one short cricket commentary line using only this delivery data. Do not infer match context, records, intent, or statistics. Return only the line. Data: ${JSON.stringify({
              batsman: ball.batsman,
              bowler: ball.bowler,
              runs: ball.runs,
              batsmanRuns: ball.batsmanRuns,
              wicket: ball.wicket,
              extras: ball.extras,
              legal: ball.legal
            })}`
          }]
        }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 45 }
      }),
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Commentary timeout')), Number(process.env.AI_TIMEOUT_MS) || 8000);
        timeoutId.unref?.();
      })
    ]);
    const text = (await result.response.text()).trim().replace(/^["']|["']$/g, '');
    return text && text.length <= 180 ? text : fallback;
  } catch (error) {
    console.warn('AI commentary unavailable; data-based fallback used:', error.message);
    return fallback;
  } finally {
    clearTimeout(timeoutId);
  }
}
