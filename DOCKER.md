# CodeCollab containers

## What was verified

| Environment | Result for this change |
| --- | --- |
| Local Windows, Node 24, MongoDB and temporary Redis | 34 backend tests and 6 frontend tests passed. Both 82-socket checks, ESLint and the same-origin Vite build passed. Vite still warns about large lazy Monaco chunks. |
| Local configuration | Docker Compose v5.8.1 resolved four local services and two external-mode services with synthetic inputs. Both workflows passed actionlint. |
| Native Windows Nginx 1.31.11 | Syntax and the integration script passed with alternate loopback ports, a generated Nginx template, local dist, synthetic auth, disposable MongoDB and Redis. Tested SPA routes, gzip, immutable JS, missing assets, health, hostile origins, OAuth redirect and session cookie, registration, authenticated polling, WebSocket and a persisted Yjs edit. No live provider sign-in or media session. |
| Linux containers and GitHub Actions | Pending. Firmware virtualization is disabled here. No images were built or published and no workflow was dispatched. Actual image startup, Linux dependencies, service health order, volume retention and shutdown still need container verification. No AWS resources were created. |

## Topology

~~~text
browser ? localhost:5173 ? Nginx :8080 ? Vite dist
                                      ? /api/ and /socket.io/ ? Node 127.0.0.1:5000
                                                                  ? MongoDB :27017
                                                                  ? Redis :6379
~~~

The frontend owns a project-scoped bridge network namespace. The other services use network_mode service:frontend, like sidecars in one task. Only the frontend publishes a host port, on IPv4 loopback. The backend, local MongoDB and local Redis listen on shared loopback. Treat these containers as one trust boundary. Never attach unrelated containers to this namespace. When replacing the namespace owner, recreate the stack together. Outbound networking remains available for configured providers.

The local profile starts the databases after static Nginx health succeeds. The backend waits for enabled dependencies. A healthy static homepage alone does not indicate API readiness. GET /api/health returns 503 if Mongoose is disconnected or enabled Redis is unavailable. MongoDB also has a ping probe and Redis has a PONG probe. Restart policies handle process exits. A failing probe alone does not restart a container.

## Start a disposable or local development stack

Use Linux Docker Engine with current Compose v2.20+ or v5. Windows Docker Desktop is optional. Native development remains documented in README. Run from the repository root. Create .env.docker only if it does not exist. The following shell commands generate independent random local secrets without printing them.

~~~sh
test ! -e .env.docker && (
  umask 077
  sed -e "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" \
      -e "s/^SESSION_SECRET=.*/SESSION_SECRET=$(openssl rand -hex 32)/" \
      .env.docker.example > .env.docker
)
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker up --build -d --wait --wait-timeout 180
docker compose --env-file .env.docker ps
curl --fail http://127.0.0.1:5173/api/health
~~~

Open **http://localhost:5173** in the browser. The exact scheme, hostname and port must match CLIENT_URL. Stop native Vite on that port first. Keep using --env-file for every command. Shell variables can override interpolation. Avoid printing expanded config or sharing raw logs because they can expose secrets.

~~~sh
docker compose --env-file .env.docker logs --tail 80 backend
docker compose --env-file .env.docker exec frontend nginx -t
docker compose --env-file .env.docker down
~~~

Normal down retains project-scoped mongo-data and redis-data. MongoDB holds workspace files, revisions and Yjs state. Redis uses append-only storage and Pub/Sub for presence. It cannot recover lost document writes. Use down --volumes only to permanently erase a disposable stack. Test backups and restores independently. To check persistence on Linux, save an edit, wait for acknowledgement, run down, start with the same project and volumes, sign in and reopen the file.

## Configuration and images

- Docker build contexts allowlist application sources. Both stages use the committed lockfiles with npm ci. No backend credentials are Vite arguments. The Node 24 LTS Debian image installs production dependencies only and runs Node directly as the node user. Express handles SIGTERM and SIGINT, closes sockets, drains editor and chat work and closes data clients with a 15-second deadline. Compose grants 30 seconds. Clients must reconnect during replacement. Unacknowledged edits cannot be guaranteed across forced termination.
- The frontend build uses /api and a same-origin Socket.IO sentinel. The stable Alpine Nginx image serves only dist and uses its entrypoint to substitute PUBLIC_SCHEME in the template. Use http locally or https behind a trusted TLS terminator. Browser API requests and both OAuth buttons use the same host. Keep the original Host header at the edge. Nginx overwrites forwarded headers and Express trusts only loopback. Behind another proxy, configure trusted real-IP handling for only its exact addresses before relying on per-client rate limits. Without that configuration clients can share a rate-limit bucket.
- Missing SPA routes fall back to index.html. Missing assets return 404. HTML revalidates, hashed assets cache for one year and static text uses gzip. Retain previous hashed assets during a release or reload stale tabs. WebSocket upgrades and unbuffered polling share a 120-second proxy timeout. The proxy only fills missing Origin for same-origin browser polling GETs. It preserves supplied origins. The 3 MiB proxy cap matches the largest raw image route. Express retains stricter per-route limits including 512 KiB JSON, 64 KiB file text and the 196,608-byte Socket.IO payload cap.
- Use separate JWT_SECRET and SESSION_SECRET values with at least 32 random bytes each. The example's Google credentials are synthetic. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL for real login. GitHub requires all three GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and GITHUB_CALLBACK_URL values together. Register exact callbacks at the public origin under /api/auth/google/callback and /api/auth/github/callback. OAuth state currently uses process-local Express session storage. Plan a production session store before launch and expect sign-in retries during restarts.
- EXECUTION_PROVIDER=wandbox uses the application's existing hosted provider on demand. For Judge0 set judge0 and an HTTPS JUDGE0_URL plus the selected provider credential. A blank Judge0 URL disables execution in CI. No live execution is needed for the tests. Keep SMTP, optional OpenAI, METRICS_TOKEN and TURN secrets backend-only. Configure WEBRTC_STUN_URLS, WEBRTC_TURN_URLS, WEBRTC_TURN_SECRET and WEBRTC_MAX_PARTICIPANTS as needed. Nginx proxies signaling. Media still needs peer connectivity or a separately provisioned TURN relay and browser HTTPS outside localhost.

## External databases and AWS

For external-only Compose set COMPOSE_PROFILES= with an empty value, NODE_ENV=production, PUBLIC_SCHEME=https and a canonical HTTPS CLIENT_URL. Replace all synthetic credentials and callbacks. Supply an authenticated private MONGO_URI with verified TLS, independent backups and least privilege. Use REDIS_ENABLED=true with a trusted rediss:// endpoint and an environment-specific REDIS_PREFIX, or false to use local presence. The local profile is rejected in production. Production also rejects plaintext loopback Redis. Never expose database ports or disable certificate validation. Confirm config --services lists only frontend and backend. Bring down the previous local profile first to avoid leaving old containers running.

**Start with one write-enabled backend.** Per-file serialization, editor updates and some session coordination remain process-local. The Redis tests establish presence convergence only. Stop ingress, drain and fully stop the old writer before starting its replacement. Accept a brief maintenance window. Do not enable overlapping rolling deployments or autoscale writers until distributed ownership, persistence, reconnects and failure recovery are verified.

| Option | Deployment plan |
| --- | --- |
| EC2 and Compose | Cost-conscious starting point for modest traffic if you can maintain a VM. Use one small measured Linux instance, external data services, encrypted storage and a host TLS proxy forwarding to loopback 5173. Restrict ingress to HTTPS and controlled administration. Budget for data services, backups and egress. This is a single point of failure. |
| ECS on EC2 | Run both images in one awsvpc task with desired count one on managed EC2 capacity. Schedule and patch the hosts. Bind Node to 127.0.0.1 and expose only Nginx 8080 to the load balancer. |
| ECS Fargate | Use the same task layout and external databases with allocated task CPU and memory. Compare ongoing task, load balancer, egress and networking charges with EC2 before choosing. |

For ECS, build Linux images for the target architecture and later publish reviewed immutable digests to private ECR. Inject backend secrets through task secrets with scoped IAM. Set PORT=5000, BIND_HOST=127.0.0.1, TRUST_LOOPBACK_PROXY=true and PRESENCE_ONLY=false. Configure container checks explicitly in the task, a stop timeout of at least 30 seconds, TLS at ingress, an idle timeout longer than socket heartbeat gaps, and target health on /api/health through Nginx. Use a controlled stop-to-zero and wait for the prior writer to exit before replacing it. Restrict task security groups, configure log redaction and alarms, and rehearse recovery in staging.

## Automated checks and troubleshooting

The Docker CI workflow runs on pull requests, selected branch pushes and manual dispatch using a standard Ubuntu runner with read-only repository permissions. It generates isolated credentials, validates Compose, builds locally, waits for health, probes both databases, verifies the published proxy and runs collaboration suites in a temporary container sharing the test network. It cleans up test volumes even on failure. No registry login, real secrets, public image push or AWS action is configured. The existing workflow retains the full app tests, lint and Vite build. Check repository Actions usage limits before running.

- **Docker daemon unavailable** ? use native tests and review the Linux workflow after the branch is published. YAML validation alone does not build images.
- **502 or 503** ? check ps, database probes, backend startup settings and the shared namespace. The Nginx container starts first. Recreate the full stack if its namespace changed.
- **403 or login loop** ? check exact CLIENT_URL, PUBLIC_SCHEME, callback registration, Host forwarding and secure cookies. Never bypass origin checks.
- **Socket disconnects** ? confirm /socket.io/ supports HTTP/1.1 upgrade and polling through every proxy, then check timeouts and Redis readiness.
- **Missing dependencies** ? run npm ci in both folders before running backend/scripts/dockerSmoke.mjs manually. It creates a test user and workspace. Only run it against disposable local data.

## References

- [Docker multi-stage builds](https://docs.docker.com/build/building/multi-stage/), [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/) and [Compose up](https://docs.docker.com/reference/cli/docker/compose/up/)
- [Nginx WebSocket proxying](https://nginx.org/en/docs/http/websocket.html) and [header inheritance](https://nginx.org/en/docs/http/ngx_http_headers_module.html)
- [GitHub Actions workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) and [Node release status](https://nodejs.org/en/about/previous-releases)
- [ECS task networking](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-networking-awsvpc.html) and [deployment parameters](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service_definition_parameters.html)
