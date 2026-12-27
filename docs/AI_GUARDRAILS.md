# AI guardrails

- Commentary prompts receive only the delivery fields; they cannot see future balls or match-wide records. Provider calls have a timeout. Deterministic commentary is used when Gemini is absent or fails, so the feed never waits for an LLM.
- Ask the Match answers the supported scorecard questions directly from persisted deliveries. Unsupported questions receive an explicit refusal; the answer path does not ask a model to invent statistics.
- Gemini moderation is used when configured and rejects only messages classified as allowed. If the configured moderation service fails, chat returns HTTP 503 rather than treating unmoderated content as safe. A small local filter also blocks common abusive terms without a provider.
- Innings highlights are computed from the stored innings deliveries.

Set `GEMINI_API_KEY` only in `server/.env`; never expose it through a `VITE_` variable.
