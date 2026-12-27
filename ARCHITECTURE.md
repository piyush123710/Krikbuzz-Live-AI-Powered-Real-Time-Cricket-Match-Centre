# Krikbuzz Live architecture

## System

```mermaid
flowchart TD
  Browser[React + Vite client\nPWA · Redux · mobile UI]
  Proxy[Nginx load balancer]
  Api1[Express + WebSocket instance 1]
  Api2[Express + WebSocket instance 2]
  Mongo[(MongoDB\nusers · matches · balls · predictions · chat)]
  Redis[(Redis\npub/sub · chat rate window · simulator lock)]
  Simulator[Always-live demo simulator\none delivery every 3 seconds]
  Gemini[Optional Gemini API\ncommentary · moderation]
  Push[Web Push / VAPID]

  Browser <-->|REST + /ws?matchId=demo&since=N| Proxy
  Proxy --> Api1
  Proxy --> Api2
  Api1 <--> Mongo
  Api2 <--> Mongo
  Api1 <--> Redis
  Api2 <--> Redis
  Simulator --> Mongo
  Simulator --> Redis
  Simulator -. async, delivery-only input .-> Gemini
  Api1 -. async chat moderation .-> Gemini
  Simulator -. wicket alerts .-> Push
  Api1 --> Push
```

Each delivery is persisted with a unique `(matchId, seq)` before a `ball` event is published. `matches.lastSeq` persists across restarts and demo cycles. WebSocket clients replay stored deliveries after their last sequence before consuming live events. Redis pub/sub fans events across API instances, and a Redis lock prevents multiple simulator instances from generating the same demo delivery. A single-instance local setup can run without Redis.

## Data model

```mermaid
erDiagram
  USER ||--o{ PREDICTION : submits
  MATCH ||--o{ BALL : sequences
  MATCH ||--o{ PREDICTION : receives
  USER ||--o{ CHAT_MESSAGE : writes
  MATCH ||--o{ CHAT_MESSAGE : contains
  USER ||--o{ PUSH_SUBSCRIPTION : registers

  USER {
    ObjectId id PK
    string email UK
    string passwordHash
    string role
  }
  MATCH {
    string matchId UK
    int cycleId
    int innings
    int score
    int legalBalls
    int lastSeq
  }
  BALL {
    string matchId
    int cycleId
    int seq
    int innings
    int over
    int runs
    boolean legal
    boolean wicket
  }
  PREDICTION {
    ObjectId userId
    string matchId
    int cycleId
    int innings
    int over
    string bucket
    int points
  }
  CHAT_MESSAGE {
    ObjectId userId
    string matchId
    string text
    datetime createdAt
  }
```

`balls` have unique `(matchId, seq)` and innings/over indexes. Predictions are unique per `(userId, matchId, cycleId, innings, over)`. The leaderboard is aggregated from scored predictions rather than kept as a second mutable copy. Chat history is indexed by match and creation time. Push subscriptions belong to a user; the VAPID private key is server-only.

## Trade-offs

- **MongoDB is the durable history.** Indexed delivery records make reconnect replay straightforward. Scorecards and leaderboards are derived to avoid duplicate sources of truth; production can add verified snapshots if aggregation latency grows.
- **Persist before publish.** Every broadcast can be replayed after reconnect, at the cost of MongoDB write latency on the delivery path.
- **Redis is optional for one instance.** The in-process fallback is convenient locally but is not cross-instance consistent. Multi-instance fan-out, rate limits and simulator election require Redis.
- **Ask the Match is intentionally bounded.** Supported statistics come from stored match data and unknown questions are refused instead of asking an LLM to invent numbers.
- **AI and push are asynchronous.** Gemini is not on the scoring path; provider failure falls back to delivery-only commentary. Push requires HTTPS, browser permission and VAPID configuration.
- **Direct WebSocket room fan-out favors latency at demo scale.** At 100,000 fans, gateway memory/file descriptors, broadcast CPU and network egress become bottlenecks; partition rooms, apply slow-consumer backpressure, and consider managed fan-out.

## Required API and events

The REST contract is documented in [docs/API_CONTRACT.md](./docs/API_CONTRACT.md); the ordered replay protocol is in [docs/WEBSOCKET_PROTOCOL.md](./docs/WEBSOCKET_PROTOCOL.md). Required paths remain `/api/health`, `/api/auth/signup`, `/api/auth/login`, `/api/matches`, `/api/matches/:id/balls`, `/api/matches/:id/predictions`, `/api/matches/:id/leaderboard`, `/api/matches/:id/chat`, `/api/matches/:id/ask`, `/api/matches/:id/simulate`, and `/ws`.
