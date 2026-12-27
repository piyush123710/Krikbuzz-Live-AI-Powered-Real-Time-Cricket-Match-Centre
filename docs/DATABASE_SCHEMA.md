# MongoDB data model

- `users`: unique lowercase email, password hash, role, display name.
- `matches`: demo cycle, innings score, legal balls, current batters, and the persistent global `lastSeq`.
- `balls`: immutable delivery facts, commentary, cycle/innings/over and globally increasing match sequence. Unique `(matchId, seq)` index.
- `predictions`: fan, cycle, innings, over, bucket, points/status. Unique `(userId, matchId, cycleId, innings, over)` index.
- `chatmessages`: moderated message, match, fan and creation time.
- `pushsubscriptions`: fan-owned browser push subscriptions.

Scorecards and leaderboard totals are computed from stored deliveries and scored predictions to avoid a second unsynchronized source of truth. Ball history is queried by `matchId` and `seq`; reconnect replay uses that durable sequence.

## Score rules

Wides and no-balls add team runs without incrementing legal balls. Run rate is `runs * 6 / legalBalls`; overs are displayed as completed overs and remaining legal balls. Batter balls-faced accounting treats a no-ball as faced and a wide as not faced.
