# Testing

- `npm test`: scoring, delivery legality, moderation fallback and exact health contract, plus client formatting tests.
- `npm run build`: production Vite build.
- `npm run test:contract`: live API contract checks (health, signup/login, roles, chat moderation/rate-limit, prediction lifecycle and replay). Requires a running backend and admin environment variables.
- `npm run test:load`: 50 live WebSocket clients, delivery latency, missing sequences and duplicates. Requires running MongoDB/Redis/API and `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables for the admin login.
- `npm run test:reconnect`: connect with a prior sequence and verify ordered, duplicate-free replay.

For the load probe, run `npm run test:load` after setting the admin credentials in the current shell. It asserts each test delivery reaches every client within one second and exactly once.
