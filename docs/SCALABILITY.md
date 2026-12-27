# Scaling notes

Run multiple API instances behind Nginx. Keep `REDIS_URL` identical on all instances so pub/sub distributes balls/chat and the match lock elects one simulator. MongoDB is the durable replay source; Redis is not used as the sole event store.

At 100,000 concurrent fans, measure outbound bandwidth, event-loop delay, memory per WebSocket, Mongo query latency, and Redis publish time. Use multiple WS gateway processes with sticky routing where needed, match-room fan-out partitions, bounded per-client queues and slow-consumer eviction. Move AI and push work to BullMQ workers; avoid synchronous work in the ball path. The included limits and a 50-client load probe are a local demo baseline, not a production capacity claim.
