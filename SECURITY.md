# CodeCollab security review

This report covers defensive controls, dependency advisories and local regression tests. Severity reflects remediation priority. It does not certify production readiness or establish exploitability. No public deployment or external execution provider was tested.

## Findings and verification

| Priority | Component and concern | Change or required action | Evidence and residual risk |
|---|---|---|---|
| Critical | No confirmed critical advisory in the audited trees | Keep lockfiles and repeat audits in CI | Coverage excludes unknown issues and infrastructure |
| High | A Redis password was shared in conversation | Rotate it at the provider immediately, revoke the previous credential and review access logs | Pending operator action. Leave Redis disabled on the non-TLS plan |
| High | Logout previously relied on clearing a browser cookie and disconnecting sockets | Signed tokens now have unique IDs. Persist a SHA-256 fingerprint until expiry on logout | Socket disconnect, reuse rejection and independent session survival passed locally. MongoDB must remain available |
| High | Lecture write controls needed consistent enforcement across files, version actions and live edits | Share the server-side room filter, exclude blocked users, restrict student writes and recheck teaching authority during updates | Open editor and HTTP mutation denied after restriction. Separate permission reads and writes can still race |
| High | Cookie mutations needed an explicit origin policy | Require the configured origin for production mutations, apply credentialed CORS, Helmet and no-store | Local origin, parser and header tests passed. Secure the frontend host separately |
| High | DOMPurify dependency advisories inherited through editor tooling | Pin 3.5.3 with an npm override. Monaco and jsPDF resolve the same version | Both audits clear. Local editor and diff passed. Full PDF workflows were not tested |
| Medium | Authentication abuse and identity disclosure | Per-IP login, registration and logout limits of 10, 6 and 30 per minute. Generic login failures with dummy bcrypt comparison. Bound password reset to 1–60 minutes, default 15 | Local throttling test passed. Immediate signup still distinguishes existing accounts. Use verified signup if indistinguishability is required |
| Medium | Request fields, error handling and logging | Bound parser sizes and nesting, reject operator-shaped keys, suppress parser details and reduce error logging | Local malformed, oversized and invalid field tests passed. Continue field-specific validation and redact proxy logs |
| Medium | Live access, uploads and execution privacy | Cap 12 connections per user per worker, filter blocked users in chat and video, check board membership, decode bounded JPEG slides, strengthen execution warning | Local slide and collaboration tests passed. No live TURN, provider or multi-node verification |
| Low | Build size and dependency maintenance | Review the override after upstream Monaco updates | Production build passed with a large chunk warning |

The original frontend audit reported a high DOMPurify entry and a moderate inherited Monaco entry. Both [GHSA-qm7q-q8h9-jg8q](https://github.com/advisories/GHSA-qm7q-q8h9-jg8q) and [GHSA-hrxw-jjj6-2g2j](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j) concern template sanitization. No application use of SAFE_FOR_TEMPLATES was established. The backend audit was clear before and after adding Helmet.

## Trust boundaries

- Seven-day HS256 JWTs use HttpOnly, SameSite=Lax cookies with Secure in production. HTTP and socket authentication check token expiry, revocation and account session version. Keep the Revocation TTL index enabled. Passport uses OAuth state and short-lived sessions. Reset tokens are hashed at rest.
- Project ownership and membership checks remain in the existing routes. Room hosts, participants, viewers, co-hosts and granted writers have distinct permissions. Server-side checks govern access. Socket identities come from the authenticated session. Room refresh, session checks, disconnects and expiry timers invalidate access. Cross-worker propagation and periodic checks can introduce a delay.
- Keep one authoritative Yjs editor process. Redis is optional for presence. Remote Redis requires rediss and a separate REDIS_PREFIX per environment. Check health and subscription recovery before routing traffic. Do not start another document owner during an outage.
- Request limits include 512 KiB JSON, 32 KiB forms, 3 MiB raw profile images and 196608-byte socket packets. Slides accept JPEG data URLs up to 460000 characters and 8 million decoded pixels. Keep existing import and file limits. Do not treat a 20 MB import allowance as a MongoDB document allowance. BSON documents must stay below 16 MiB including metadata. Monitor history byte budgets, activity retention and TTL indexes.
- Execution sends source and input to a third party after UI confirmation. Keep disabled for confidential projects unless policy permits the provider. Wandbox uses a fixed HTTPS endpoint. Restrict optional Judge0 to trusted isolated infrastructure. Requests bound source to 65536 bytes, input and expected output to 8192 bytes each, with a 25-second execution request deadline. Test cases are separate requests. Browser cancellation cannot guarantee provider termination. Provider sandbox and retention are external trust decisions.
- Use temporary TURN credentials. Keep signing secrets server-side. Verify media consent, screen-share stopping and track cleanup on target browsers. Avoid recording signaling, cookies, editor content, submitted code or reset links.

## Before deploying

1. Rotate the disclosed Redis password. Provision independent random JWT_SECRET and SESSION_SECRET values with at least 32 random bytes each. Startup checks length and distinctness, not entropy. Keep actual environment files out of Git.
2. Set NODE_ENV=production, authenticated MONGO_URI with TLS, one HTTPS CLIENT_URL origin and GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and HTTPS GOOGLE_CALLBACK_URL. Configure all three GitHub values together if enabled. Register exact callbacks with providers. Configure SMTP and test recovery privately.
3. Use same-site HTTPS frontend and API hosts. Production writes require an exact Origin header even for non-browser clients. Development accepts requests without Origin only when Referer and Sec-Fetch-Site are also absent. Never expose development mode publicly. See [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
4. Terminate TLS securely. Set TRUST_LOOPBACK_PROXY=true only behind a trusted loopback reverse proxy replacing forwarded headers and blocking direct backend access. Verify Secure OAuth cookies and client IP attribution. Replace the default in-memory OAuth session store before production and enforce shared rate limits at the perimeter. Configure frontend CSP for Monaco workers, assets and sockets. See [Express production security](https://expressjs.com/en/advanced/best-practice-security.html).
5. Restrict database and outbound network permissions, protect backups, review indexes, set alerts and rehearse recovery. Validate distributed revocation, simultaneous role changes, private resource access and provider configuration in isolated staging. Exhaustive endpoint, event, browser and infrastructure coverage remains outstanding.

## Local verification

Use an isolated local MongoDB instance. Run `node --test tests/*.test.js` in each package, `npm audit` in both and `npm run lint` and `npm run build` in frontend. Backend lint used the frontend ESLint installation with recommended rules and Node globals.

Recorded results were 30 backend passes, one optional Redis skip, six frontend passes, clean lint and a successful build. A separate headless Chrome run with two isolated contexts verified text rendering of an inert markup checkpoint label, synchronized edits, inline and split diff, stale restore prevention, restoration and further edits. This browser check was temporary and is not part of the Node suite.
