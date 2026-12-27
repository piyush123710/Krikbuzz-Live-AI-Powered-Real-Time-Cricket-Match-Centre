import test from 'node:test';
import assert from 'node:assert/strict';
import { moderateMessage } from '../../src/ai/moderationService.js';

test('deterministic moderation blocks abusive chat when no LLM is configured', async () => {
  const previousEnabled = process.env.AI_ENABLED;
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.AI_ENABLED = 'false';
  delete process.env.GEMINI_API_KEY;
  try {
    assert.equal(await moderateMessage('Great shot, what a match!'), true);
    assert.equal(await moderateMessage('You are an asshole'), false);
  } finally {
    if (previousEnabled === undefined) delete process.env.AI_ENABLED;
    else process.env.AI_ENABLED = previousEnabled;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
