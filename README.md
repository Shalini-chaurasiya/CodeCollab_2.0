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

## Workspace calls

The editor primary owns an in-memory call roster per active room. All call participants must connect to that primary. The existing authenticated Socket.IO connection carries call control, SDP and ICE. Direct peer messages stay on the primary even when the Redis adapter is enabled. Presence-only instances do not accept call commands. Audio, video and shared displays travel by WebRTC between browsers or through a configured TURN relay. The application does not record them or persist signaling. Peers may learn each other's network addresses.

### Local test

Start MongoDB and the existing backend and frontend development servers. In two separate browser profiles, sign in as different members and enter the same active workspace. Enable video when creating the room. Disabling it blocks all calls, including audio and display sharing.

1. Click Video call or Voice call and choose Start. Voice requests microphone access only. Other users can accept, decline, or open the call panel later to join.
2. Test mute, camera, participant focus and expansion. Minimize the panel or switch to chat. The small call bar keeps the controls available.
3. In a call, choose Share screen and select a source in the browser picker. Browser support determines which screens, windows and tabs are offered. Display audio is excluded. Stop in the browser or in the call controls to restore the previous camera state.
4. Try leaving, disconnecting, joining again, and ending the call as host. A second tab cannot join as the same user. Losing the socket stops local capture. After reconnection the user explicitly rejoins. A server restart clears calls.
5. Run `node --test tests/*.test.js` from backend with local MongoDB. Run `npm run build` from frontend.

### ICE configuration

All settings belong in backend/.env. Never place a shared TURN secret in Vite configuration. Restart the backend after changing these settings.

| Variable | Meaning |
| --- | --- |
| WEBRTC_MAX_PARTICIPANTS | Defaults to 4. Integers from 2 to 8 are accepted. |
| WEBRTC_STUN_URLS | Optional comma-separated STUN URLs such as stun:stun.example.org:3478. |
| WEBRTC_TURN_URLS | Optional comma-separated TURN URLs such as turns:turn.example.org:5349?transport=tcp. |
| WEBRTC_TURN_SECRET | Shared secret for a coturn-compatible REST credential service configured on your own TURN server. |

With empty URLs, browsers use host candidates for localhost testing. STUN-only calls may fail across restrictive NATs or firewalls. Configure both TURN settings for relay support. Authenticated participants receive temporary one-hour credentials when joining. Long calls may require leaving and rejoining to renew credentials. No provider is provisioned automatically.

Use HTTPS and secure Socket.IO transport for deployed sites. Loopback localhost is a development exception. Browsers require user permission for capture. This mesh sends a separate media stream to each other participant. Bandwidth and CPU costs grow with the group. Use an SFU for larger conferences.

### Signaling

Clients request call:sync, call:start, call:accept, call:decline, call:join, call:leave, call:end and call:media. The server returns acknowledgments and pushes call:incoming, call:declined and call:state snapshots. A missing peer in a snapshot indicates departure. A null call means the session has ended. The host can end the call for everyone. Otherwise the last departure ends it. Peer-specific call:offer, call:answer, call:ice and call:restart events use ephemeral peer IDs. One designated offerer per pair handles negotiation and ICE restarts. After repeated timeouts leave and rejoin.

## Collaborative Explorer

Use the Explorer toolbar to create folders and files, collapse the tree, import, export, undo a file operation or open the recycle bin. Right-click a row for more actions. Drag a shared entry to a folder or the workspace root to move it. Hold Ctrl or Alt to copy. F2 renames the focused entry. Ctrl+X, Ctrl+C and Ctrl+V operate on Explorer entries while the tree has focus. Private local folder copies stay separate from shared imports.

Use Ctrl+P for quick open, Ctrl+Shift+P for commands, Ctrl+Shift+F for case-sensitive search and Ctrl+Shift+H for replacement across saved shared files. Ctrl+S flushes the active editor. Double-click a tab to pin it or drag it to reorder within its pin group. Ctrl+Tab, Ctrl+W and Ctrl+Shift+T switch, close and reopen tabs when the browser forwards those shortcuts. Browser-reserved combinations may require Ctrl+Alt+Arrow keys or the tab menu.

- Import accepts up to 500 entries and 4 MB of UTF-8 text, with the existing 64 KB file limit. ZIP input and expansion are both capped at 4 MB. Hidden paths, generated folders, binary files and common secret filenames are filtered. Review files for sensitive content before approving. Existing files are never silently overwritten. Workspace ZIP export excludes private local copies.
- The primary sends room-scoped file notifications. Clients reconcile with MongoDB after changes and reconnects. A deleted remote file with pending edits is retained as a private recovered draft. Tree operations use a single backend primary. Multi-file imports, replacements and tree writes are not database transactions. A failure can leave partial results. Refresh before retrying.
- Version history keeps the latest 20 prior content snapshots per file. Live edits checkpoint at most once every 30 seconds. REST content writes capture the previous contents. Compare and restore from the file menu. A stale revision prevents replacement.
- Room members share the recycle bin. Restore uses the original folder if it still exists, otherwise the workspace root. Resolve naming conflicts first. Trash has no automatic expiry. Operation undo, tab pins and recent files are per workspace session. Use version history for content changes.
- Run node --test frontend/tests/workspaceArchive.test.js from the project root and node --test tests/*.test.js from backend.

## Lecture board

### Editing and presenting

Drawing tools sit on the left on desktop. On small screens, scroll the horizontal tool rows to reach more controls. Portrait phones start at 175% zoom. Use Pan to move around, or choose Fit to see the full page. Live opens beside the page on desktop and below it on phones. Files contains PDF, code, export and clear actions.

Choose Present to hide the editing controls and fit the current page on screen. Use the arrow keys or page picker to navigate. Exit presentation or press Escape to return to editing. Present changes your own view. To direct followers to a page, use Class and Present page.

- Choose Move (M), click a mark, then click its destination. The point you picked up lands at the second click. Press Escape or Cancel move to leave it in place. Background slides and eraser marks stay fixed.
- Press V to select. Shift-click more objects to move them together. Drag the circular handle to rotate the main selection or its corner to resize. Snap uses a 32-pixel grid. Front and Back change drawing order. Lock protects an object from direct edits. A manager clearing the page still clears locked items.
- Use Ctrl/Cmd+C, V and D for internal board copy, paste and duplicate. Delete removes selected unlocked marks. P chooses the pen, E the eraser, T keyboard typing. Ctrl/Cmd+Z and Y undo and redo supported edits. Group actions save individual changes and can be partially applied. Deletion has no undo. Ctrl+wheel zooms and Space+drag pans when zoomed.
- While typing, use the movable toolbar for font, size, alignment, bold, italic, underline, strike, bullets and math templates. Formatting applies to the whole block. Saved text wraps to fit. Math uses plain Unicode symbols.
- Open Live for the board roster, collaborator following, invitations, page thumbnails, classroom polls and presentation aids. Pen and highlighter previews are temporary and the full stroke is saved on release. The roster counts open board sessions. Spotlight, curtain and clocks are local presentation aids for screen sharing.
- Hosts and co-hosts can upload or paste a JPEG, PNG or WebP as the shared page background, duplicate to an empty page, and start a poll or quiz. Image backgrounds replace slide backgrounds. Only paste material you intend to share. One answer per eligible member is accepted. Closing the poll reveals results.


Choose **Board** in the workspace header. It opens directly without a Tools menu. The previous Room, Interview, GitHub, Assistant and Personalize tabs are hidden. Their server integrations have not been removed.

- Choose a pen, highlighter, eraser, line, arrow, rectangle or ellipse. Choose Keyboard and tap the canvas to type at the caret. Shift+Enter adds a line, Enter or Save text shares the block, and Escape discards it. Drafts are private and limited to 500 characters. Starting a draft pauses teacher following. Text and Sticky note still let you type in the toolbar and tap to place. Use the laser pointer to draw attention without saving a mark.
- Use **Select** to click a text block, note or drawn stroke. Click the outline of a hollow shape. Drag the selection to move it, or drag its lower-right handle to resize. Double-click selected text or choose Edit text to type again. Changes sync on release or save. Teachers can transform any writer's marks. Others can change their own while permitted to write. Eraser marks and background slides stay fixed. Undo and redo for transformations are local to the current page and reset after adding a new mark.
- Each room has 50 pages accessible from the page picker with a combined limit of 500 saved marks. Choose the same page as the presenter to follow their drawings and pointers. Paper style and zoom are local preferences. Choose ink with sufficient contrast for everyone.
- Undo and redo affect your own marks. Redo history resets when leaving a page. Managers can clear the current page for everyone. Export PNG saves the current page with your paper style and excludes pointers.
- Drag the toolbar by its grip and double-click the grip to dock. Drag on the canvas with Ruler for length, Compass for a circle from its center or Protractor for an angle measured from the horizontal.
- Hosts and co-hosts can choose Class → Teacher only. Students use Ask to write, and a teacher can approve or revoke access. Room viewers remain read-only. Students who enable Follow teacher see the last page explicitly shared with Present page. Navigating manually stops following.
- Teachers can select one PDF page (up to 16 MB per source PDF) or select code in Monaco before opening Board (up to 26 lines, 90 characters per line). Confirm to replace the shared slide for the current page. The browser creates a JPEG snapshot. The server stores that snapshot in MongoDB. Inspect the selection for private data first. Removing the slide preserves ink, and clearing ink preserves the slide.
- Export PDF includes all nonempty pages as raster images. Paper choices are local. Shared slides cover the paper.
- Use fullscreen where supported. Drawings are shared when you lift your pen. The workspace uses a single backend for live Yjs ownership.
- Chat supports mentions, emoji reactions and pinned messages. Select camera and microphone before joining calls. Device labels and background blur depend on browser support. The hand button signals other participants. Speaking highlights use local audio analysis and latency uses WebRTC statistics when available.

### Run and test code

Configure JUDGE0_URL for an isolated Judge0 CE service over HTTPS and optionally JUDGE0_TOKEN for X-Auth-Token. Loopback HTTP is for controlled local tests. Verify language IDs in backend/services/providers.js against the provider. Supported languages are C, C++, Java, JavaScript and Python. Run sends the active source and input to that service. The console accepts program input only. Check the output, time and memory in the results panel. Shared results are visible to room members. Output and error text can contain sensitive values.

Provision provider-side sandboxing, network isolation, resource limits and quotas before enabling execution. The application requests limits and disabled networking. The provider enforces isolation. Keep both execution and AI configuration blank to disable them. Use synthetic data to test configuration.

### Operations

Set a strong independent METRICS_TOKEN to enable GET /api/metrics with a Bearer token. It returns process uptime, completed HTTP requests, 5xx counts and cumulative latency in milliseconds. Counters reset at restart. Use HTTPS and restrict access. External alerts and centralized error tracking require separate infrastructure.

With Node 24 and a disposable MongoDB for tests, install dependencies in both folders with npm ci. Run node --test tests/*.test.js from each folder and npm run build from frontend. CI adds an isolated Redis service and builds both container images. It does not publish images or deploy.

Containers are optional. Compose reads backend/.env at runtime. Use a MongoDB address reachable from the container. Run docker compose up --build for a loopback-only preview on ports 5173 and 5000. For hosting, supply public VITE_API_URL (including /api) and VITE_SOCKET_URL build arguments, configure CLIENT_URL and OAuth callbacks, and terminate HTTPS with WebSocket forwarding. Keep credentials out of frontend build arguments.
