# WebSocket protocol

Connect to `ws://localhost:5000/ws?matchId=demo&since=42`. `since` is the last ball sequence durably applied by the client.

1. The server puts the socket in the match room before querying history.
2. Stored `ball` events after `since` are sent in ascending `seq`.
3. Deliveries that arrive during the query are buffered, de-duplicated against replay, and drained in sequence.
4. `replay_complete` marks the catch-up boundary; queued future deliveries follow it.
5. Live sequence gaps are repaired from MongoDB before the newer ball is sent.

Every delivery event has `type: "ball"` and an integer `seq`. Other event types include `commentary`, `chat`, `leaderboard`, `prediction_locked`, `prediction_result`, `innings_summary`, `match_reset`, and `replay_complete`. Clients persist their last sequence and reconnect with it. The client reconnects with exponential backoff and de-duplicates by sequence.

Redis pub/sub forwards events across API instances. A connection is capped at `WS_MAX_CONNECTIONS`; server heartbeats clear dead peers.
