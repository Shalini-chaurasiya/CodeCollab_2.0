# CodeCollab performance review

Baseline d593679 on feature/performance-optimization. Local Windows measurements with Node 24.3, Vite 8.4.6, Edge and MongoDB 8.2. The results describe this machine and fixture. They are not AWS capacity estimates.

## Measurements

| Metric | Baseline | Optimized |
| --- | ---: | ---: |
| Landing JS bytes / gzip bytes | 5,013,087 / 1,327,173 | 540,156 / 176,560 |
| Workspace shell cumulative JS / gzip | 5,013,087 / 1,327,173 | 683,273 / 230,912 |
| Workspace with editor cumulative JS / gzip | 5,013,087 / 1,327,173 | 4,849,917 / 1,291,513 |
| Vite build time, one run | 8.74 s | 4.11 s |
| Landing loadEventEnd median | 337 ms | 97.2 ms |
| First contentful paint median | 548 ms | 284 ms |
| Landing JS heap median | 22,129,585 B | 5,166,625 B |
| Public rooms HTTP median / p95 | 19.533 / 27.294 ms | 4.997 / 8.488 ms |
| Mongo lean find median / p95 | 15.197 / 19.400 ms | 3.135 / 4.650 ms |
| Keys / documents examined for 100 rows | 2,000 / 2,000 | 100 / 100 |
| In-process Yjs median / p95 | 0.050 / 0.125 ms | 0.083 / 0.262 ms |
| Benchmark process heap after GC | 26,059,640 B | 25,749,208 B |

The landing route shed 89.2% of raw JS. When a file is already active, React requests the editor immediately. Most editor bytes still load in that case. Vite still warns about the deferred Monaco editor.api and vs chunks (2.81 and 1.26 MB). Language workers are additional assets, including a 6.96 MB TypeScript worker. No warning threshold change. The small Yjs sample got slower and varied across runs. It measures local application of an update only. No evidence of faster network collaboration or long-term memory stability.

## What changed

- App routes formerly pulled in the entire workspace. Route Suspense and local boundaries now isolate panels, archived chat, code snippets, lecture board, version diffs, video UI and Monaco. Shared worker setup works regardless of import order. Keep call audio and signaling mounted. PDF and jsPDF imports were already on demand. Separate React runtime for cache reuse. Removed unused @monaco-editor/react.
- Public search waits 150 ms and passes a stable handler to memoized cards. Public results are capped at 100. No virtualization added without evidence of a scroll bottleneck.
- Reuse Monaco peer decorations and widgets, bound inactive view state to 100 entries and suppress identical activity announcements. Kept 70 ms cursor scheduling, 100 ms incremental Yjs batching, close flush, durable revision checks and acknowledgement order. A trial of volatile server cursor delivery failed a socket test and was reverted. Keep reliable messages and updates. Editor model, listener, undo and Yjs disposal already exist.
- Board pointer samples still accumulate before submission. Schedule stroke paints once per frame, cancel pending work, index selection overlays by ID and avoid idle cursor state changes. Keep existing volatile preview intervals and authoritative board writes. Group PDF export marks once and yield between pages. PDF import already renders one selected page and destroys its loading task.
- Public room reads use lean results and an equality-plus-sort index. My Rooms excludes unused arrays and retains host-only code handling. No changes to authentication, permission checks, rate limits, TLS or upload limits. This checkout enforces 65,536 UTF-8 bytes for file content and 4 MiB aggregate archive import. A general 20 MB file limit could not be located. Confirm the intended upload path before changing limits.

## Reproduction

Run from the repository root with dependencies installed, local MongoDB at 127.0.0.1:27017 and Edge installed in its standard Windows location. For baseline comparison use a separate checkout of d593679 with the three reporting scripts copied to the same locations. Baseline has no separate panel entries, so run --smoke only on the optimized build.

~~~powershell
Set-Location frontend
npm.cmd run build -- --manifest
node bundleReport.mjs
npm.cmd run lint
node --test tests/*.test.js
Set-Location ../backend
node scripts/pageBenchmark.mjs
node scripts/pageBenchmark.mjs --smoke
node --expose-gc scripts/performance.mjs
node --test tests/*.test.js
~~~

- Bundle report sums unique transitive static JS imports cumulatively, gzipping each with Node defaults. Excludes CSS, deferred imports, fonts and worker URLs. Vite may report different gzip sizes.
- Browser script serves dist on loopback with API connections blocked by CSP. Three fresh headless processes share one temporary profile per invocation with a minimal disk cache. Reports load, paint, JS heap sampled 500 virtual ms after load and rendered text length. Virtual time, local caching and process startup affect results. The script prints the temporary profile path and leaves it under the OS temp directory.
- Backend fixture uses a random disposable local database with 4,000 rooms, half public, 30 participants each. It checks ordering, counts and omitted participant IDs and codes. A separate lean find uses executionStats. HTTP uses the real controller on a minimal Express route without production middleware. Five warmups and 20 sequential samples per metric, lower median and nearest-rank p95. Two Yjs documents synchronize single-character edits in a synthetic 100,000-character buffer outside the app. Heap is a single post-GC snapshot.
- Frontend lint and build passed. Six frontend tests passed. Backend had 30 passes, zero failures and one skipped two-adapter Redis test without REDIS_TEST_PORT. All seven lazy workspace modules imported in Edge. Tests cover account security, recovery, files, notifications, history, presence, concurrent edits, chat, studio permissions, provider logic and WebRTC configuration. No public execution service load tests.

## Rollout and remaining work

1. Build and verify the Room index {visibility:1,status:1,createdAt:-1} before relying on the improvement. Existing databases may retain the old two-field prefix index. Review production explain plans and index usage before retiring it. No production index was dropped. Review host and participant query plans at real membership sizes before adding more indexes.
2. Dashboard analytics already runs parallel scoped queries with bounded recent lists. Notification and activity reads use indexed filters and bounded pages. Deep skip pagination, large membership ID sets, unpaginated project and room lists and embedded version reads warrant production profiling. Consider cursor pagination with compatible UI changes. Version reads already use projections and lean results.
3. No new Redis cache. Dashboard counts depend on multiple private collections and current membership. Public rooms measured about 5 ms locally. Revisit only with sustained repeated demand, authorization-aware invalidation and a database fallback. Retain opt-in TLS requirements and verify multi-node presence in staging.
4. Serve hashed static assets with immutable caching and Brotli or gzip at the AWS edge. Revalidate HTML and retain previous release assets during rollout. Keep authenticated responses private. Measure API compression separately. Express body limits, shared Mongoose connection, execution timeouts and eight-job process cap remain intact. Monitor event-loop delay, pool wait, queue rejection and p95 latency before tuning.
5. Before release, exercise real OAuth callbacks, room and project navigation, account settings, notifications, two-browser editing and reconnects, version restoration, chat, camera, screen sharing, drawing and lecture PDF workflows. Verify media tracks and peer connections after leaving, object URL cleanup, heap retention across repeated mounts, frame times and end-to-end edit latency including persistence. Existing WebRTC teardown closes peers and stops tracks. Import smoke checks and unit tests do not establish full interactive coverage.

