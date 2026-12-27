# API contract

Base URL: `http://localhost:5000/api`. JSON errors use `{ "error": "..." }`.

| Method | Path | Access | Response / body |
| --- | --- | --- | --- |
| GET | `/health` | Public | `{ "status": "ok" }` |
| POST | `/auth/signup` | Public | `{ email, password, name }` → `{ token, user }` |
| POST | `/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| GET | `/matches` | Public | Current `demo` match and scorecard |
| GET | `/matches/:id/balls?since=N` | Public | `{ "balls": [...] }`, ascending sequence |
| POST | `/matches/:id/predictions` | Bearer | `{ innings, over, bucket }`, zero-based over |
| GET | `/matches/:id/leaderboard` | Public | `{ "leaderboard": [...] }` |
| GET | `/matches/:id/chat` | Public | Recent chat history |
| POST | `/matches/:id/chat` | Bearer | `{ "text": "..." }` |
| POST | `/matches/:id/ask` | Bearer | `{ "question": "..." }` → `{ "answer": "..." }` |
| POST | `/matches/:id/simulate` | Admin | Emits one simulator delivery |
| POST | `/notifications/subscribe` | Bearer | `{ "subscription": PushSubscription }` |

Prediction buckets are `0-5`, `6-10`, and `11+`. A fan can submit once per user, match cycle, innings and over. The next over is open only before its first delivery (including wides/no-balls). Correct predictions earn 10 points; an adjacent bucket earns 3.

Sign-up always creates a `fan`. An `admin` is created from the private server environment variables on first startup; the public API cannot assign roles.
