# CodeCollab 2.0

Install dependencies with `npm ci` in both backend and frontend. Configure backend/.env using backend/.env.example and start MongoDB. Run `npm run dev` in each directory.

## Phase 8 — Redis presence

Redis is off by default. With REDIS_ENABLED=false the backend ignores REDIS_URL and uses in-process presence. To enable it, set REDIS_ENABLED=true and configure REDIS_URL using a secret manager or an untracked environment file.

- For local testing use redis://127.0.0.1:6379 or a literal IPv6 loopback address.
- Remote endpoints require rediss:// with a trusted certificate. Never disable certificate verification. A public plaintext Redis Cloud endpoint cannot be used by this backend, even for development.
- Use a private, trusted Redis service with Pub/Sub and pattern subscriptions. Set the same REDIS_PREFIX on all nodes in a deployment and different prefixes across environments. Redis database numbers do not isolate Pub/Sub.
- Run **exactly one** primary (PRESENCE_ONLY=false). Route all application traffic, including editor sockets and REST, to it. Stop and drain it before starting a replacement. Ownership is enforced by deployment topology. There is no distributed writer lock or automatic failover.
- Optional PRESENCE_ONLY=true nodes support authenticated room presence and health only. They reject editor opens, updates and application REST routes. Use the same MongoDB, JWT configuration and client origin as the primary. Keep polling connections sticky. Do not round-robin editor clients across these nodes.

The adapter exchanges room IDs, unique user IDs and membership refresh/end signals. Each node resolves profiles from its authorized roster. Presence converges asynchronously after join. Ten-second snapshots repair missed notifications. Stale peers expire after 30 seconds plus up to one heartbeat. During an outage counts can be incomplete. Membership and session checks continue locally, including the periodic 60-second sweep. Logout by token targets local sockets only.

Yjs updates, selections, cursors and file invalidations stay local. MongoDB remains authoritative with per-file serialization and revision checks. Redis does not store document state.

GET /api/health reports redis (disabled, ready or unavailable) and editor (local or disabled). Enabled Redis must connect and subscribe before startup. Connection loss triggers retries and HTTP 503 during disconnection. SIGINT and SIGTERM drain sockets and editor tasks and close Redis and MongoDB with a 15-second shutdown limit.

## Verification

With both dependency trees installed and MongoDB on loopback port 27017, run from backend in PowerShell. The tests use isolated MongoDB databases and random Redis channel prefixes.

```powershell
node --test tests/*.test.js
# With a disposable Redis on loopback, also exercise cross-server presence
$env:REDIS_TEST_PORT = "6379"
node --test tests/*.test.js
Remove-Item Env:REDIS_TEST_PORT
```

Without REDIS_TEST_PORT the live two-server test is skipped. Run `npm run build` in frontend to verify the client.
