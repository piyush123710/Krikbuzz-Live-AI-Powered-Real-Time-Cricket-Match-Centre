# Local and deployment setup

1. Copy `server/.env.example` to `server/.env`, and `client/.env.example` to `client/.env`.
2. Generate a unique JWT secret and admin password. Add Gemini credentials only to the server environment.
3. For push, generate a fresh VAPID key pair, put the private key only in `server/.env`, and the matching public key in both environments. Set push notifications enabled only after configuring both.
4. Start the two-instance stack with `docker compose up --build -d` and open `http://localhost:8080`. For source development instead, run `docker compose up -d mongo redis`, `npm install`, and `npm run dev`.
5. Deploy behind HTTPS. Set the production client origin, use managed MongoDB/Redis, rotate secrets, configure backups/monitoring, and set finite connection/rate limits.

The checked-in Nginx example proxies `/api` and upgrades `/ws`. The browser service worker and push API require HTTPS in production (localhost is permitted for development).
