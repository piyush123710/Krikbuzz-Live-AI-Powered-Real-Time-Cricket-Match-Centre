# Krikbuzz Live

A mobile-first, real-time cricket match centre built with React, Vite, JavaScript, Express, MongoDB, Redis and WebSocket. The `demo` T20 match runs continuously and stores every delivery with a monotonically increasing sequence.

## Start locally

1. Install Node.js 20+ and Docker Desktop.
2. Copy [server/.env.example](./server/.env.example) to `server/.env` and [client/.env.example](./client/.env.example) to `client/.env`.
3. Set a unique `JWT_SECRET` and strong admin password in `server/.env`. Gemini and push notification keys are optional.
4. For the complete two-instance stack, run `docker compose up --build -d` and open `http://localhost:8080`.
5. For local development, start only MongoDB and Redis with `docker compose up -d mongo redis`, install dependencies with `npm install`, then run `npm run dev`.
6. Open `http://localhost:5173`; API health is at `http://localhost:5000/api/health`.

The simulator broadcasts a ball independently from AI commentary. If Gemini is not configured, deterministic data-based commentary is used. The simulator persists its sequence in MongoDB; WebSocket clients replay stored balls after the `since` sequence before receiving live events.

## Configuration and credentials

Never commit `.env` files or share private keys. Configure secrets locally from the example files. Push notifications remain disabled until you configure your own VAPID pair.

To configure push notifications, run `npx web-push generate-vapid-keys` from `server/`. Put the generated public and private keys in `server/.env`, enable `PUSH_NOTIFICATIONS_ENABLED=true`, then put only the matching public key in `client/.env` and set `VITE_ENABLE_PUSH_NOTIFICATIONS=true`. Restart both dev servers after changing env files.

## Test logins

- **Fan:** use the Sign up screen with an email you control and a password of at least 8 characters. The API always creates the `fan` role.
- **Admin:** first-start seeding uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the private `server/.env`. Inspect the local values with `Select-String '^ADMIN_EMAIL=|^ADMIN_PASSWORD=' server\.env`. There is deliberately no public/shared admin password in this repository.

For a hosted evaluation, create and share a temporary test account through the evaluator's private channel; never put its password in this public README or source history.

## Feature status

| Feature | Status |
| --- | --- |
| Auth, server-side roles and required REST contract | Implemented |
| Persistent sequenced deliveries, legal-ball scorecard and reconnect replay | Implemented |
| 50-client WebSocket fan-out/load probe | Implemented; rerun against the deployed environment before claiming production capacity |
| Over predictions, lock, scoring and leaderboard | Implemented |
| Fan chat, five-per-ten-second limit and moderation | Implemented; Gemini moderation requires a configured key/quota |
| Commentary and Ask the Match | Implemented; Gemini commentary is optional and has a data-based fallback; Q&A is database-grounded |
| Offline scorecard, PWA install and browser voice | Implemented; voice depends on browser support |
| Wicket push | Implemented; HTTPS, VAPID configuration and user permission required; disabled in example configuration |
| Two-instance Redis/Nginx deployment | Configured in Docker Compose; verify with Docker before deployment |
| Innings highlights | Three data-derived highlights; not a free-form AI summary |
| Public HTTPS live demo | **Not configured in this workspace.** Add and test the deployment URL in an incognito window before submission. |

## AI usage log

- **Ball commentary:** when a server-side Gemini key is configured, the model receives only current delivery facts (batter, bowler, runs, wicket, extras/legal status). A timeout/provider failure uses a deterministic delivery-only line and does not block scoring or WebSocket fan-out.
- **Chat moderation:** when configured, Gemini receives the submitted chat text for an allow/block decision. A local abusive-term filter runs first. Provider failure returns an error rather than silently approving the message.
- **Ask the Match:** no LLM generates match statistics. Supported questions query persisted balls/match state; unsupported questions receive an explicit refusal.
- **Innings highlights:** computed from persisted delivery aggregates; no generated statistics.
- **Secrets/privacy:** Gemini credentials belong only in `server/.env`. Do not expose API keys, VAPID private keys, JWT secrets or test passwords in the public repo.

## Validation snapshot

- `npm test` — backend unit/health tests and frontend unit tests.
- `npm run build` — production Vite build.
- `npm audit` — zero known dependency vulnerabilities at the last local check.
- `npm run test:load` — delivery latency, gaps and duplicates with 50 concurrent clients.
- `npm run test:reconnect` — ordered replay from a prior sequence.
- `npm run test:contract` — live API contract; requires running MongoDB/API and admin credentials in the environment.

## Project layout

- `client/`: JSX screens, Redux state, API/socket clients, PWA assets and UI tests.
- `server/src/`: Express API, models, scoring/simulator, AI workers and WebSocket hub.
- `server/tests/`: backend contract and unit tests.
- `tests/`: end-to-end and load tests.
- `infrastructure/`: Nginx and deployment configuration.
- `docs/`: API, data, WebSocket, AI safety and operations documentation.

## Checks

- `npm test` runs backend and frontend tests.
- `npm run build` creates the production client.
- `npm run test:contract` exercises the live API, auth/roles, moderation and prediction lifecycle.
- `npm run test:load` verifies delivery latency, missing sequences and duplicates with 50 concurrent WebSocket clients.
- `npm run test:reconnect` verifies ordered ball replay from a prior sequence.

See [ARCHITECTURE.md](./ARCHITECTURE.md), [docs/TESTING.md](./docs/TESTING.md), [docs/WEBSOCKET_PROTOCOL.md](./docs/WEBSOCKET_PROTOCOL.md), and [docs/SCALABILITY.md](./docs/SCALABILITY.md) for the data model, replay behavior and scaling walkthrough.
