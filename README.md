# CodeCollab 2.0

Install dependencies with `npm ci` in both backend and frontend. Configure backend/.env using backend/.env.example and start MongoDB. Run `npm run dev` in each directory.

## Phase 8 — Redis presence

Redis is off by default. With REDIS_ENABLED=false the backend ignores REDIS_URL and uses in-process presence. To enable it, set REDIS_ENABLED=true and configure REDIS_URL using a secret manager or an untracked environment file.

- Production requires rediss:// even on loopback. For local testing set NODE_ENV=development or NODE_ENV=test and use redis://127.0.0.1:6379 or a literal IPv6 loopback address.
- Remote endpoints require rediss:// with a trusted certificate. Never disable certificate verification. A public plaintext Redis Cloud endpoint cannot be used by this backend, even for development.
- Use a private, trusted Redis service with Pub/Sub and pattern subscriptions. Set the same REDIS_PREFIX on all nodes in a deployment and different prefixes across environments. Redis database numbers do not isolate Pub/Sub.
- Run **exactly one** primary (PRESENCE_ONLY=false). Route all application traffic, including editor sockets and REST, to it. Stop and drain it before starting a replacement. Ownership is enforced by deployment topology. There is no distributed writer lock or automatic failover.
- Optional PRESENCE_ONLY=true nodes support authenticated room presence and health only. They reject editor opens, updates and application REST routes. Use the same MongoDB, JWT configuration and client origin as the primary. Keep polling connections sticky. Do not round-robin editor clients across these nodes.

The adapter exchanges room IDs, unique user IDs and membership refresh/end signals. Each node resolves profiles from its authorized roster. Presence converges asynchronously after join. Ten-second snapshots repair missed notifications. Stale peers expire after 30 seconds plus up to one heartbeat. During an outage counts can be incomplete. Membership and session checks continue locally, including the periodic 60-second sweep. Logout by token targets local sockets only.

Yjs updates, selections, cursors and file invalidations stay local. MongoDB remains authoritative with per-file serialization and revision checks. Redis does not store document state.

GET /api/health reports mongo (ready or unavailable), redis (disabled, ready or unavailable) and editor (local or disabled). Enabled Redis must connect and subscribe before startup. Connection loss triggers retries and HTTP 503 during disconnection. SIGINT and SIGTERM drain sockets and editor tasks and close Redis and MongoDB with a 15-second shutdown limit.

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
- Open **History** in the editor toolbar or **Version history** in a file's menu. See [File history and recovery](#file-history-and-recovery).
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

Execution is optional and off by default. CodeCollab sends a snapshot of a single active Monaco file to the selected hosted execution provider. The Express process never runs programs locally. Local files, preview workspaces, viewers and inactive rooms cannot submit jobs. Keep one collaboration primary. Redis carries no execution payloads.

#### Configure a provider

**Free hosted option — Wandbox**

From `backend`, run `npm run wandbox:check` to submit disposable programs in all five languages, two stdin cases and error checks. The public service is spared deliberate CPU exhaustion. Stop the existing backend before running `npm run start:wandbox`. This selects Wandbox for that process only, without a key, card, subscription, local container or .env change. For normal startup with Wandbox, set `EXECUTION_PROVIDER=wandbox` on the server. Refresh the room and confirm the destination is wandbox.org. Use only non-sensitive programs and input.

For Java use a single top-level `class Main` without a package. Wandbox compiles prog.java. The adapter removes the public modifier from a conventional leading `public class Main` in the submitted copy only.

The [Wandbox FAQ](https://github.com/melpon/wandbox#faq) allows classroom and commercial use with per-IP limits and no SLA. The backend discovers stable compilers at /api/list.json, sends one /api/compile.json request per case with save disabled and never forwards Judge0 keys. Disabling permalinks does not guarantee deletion from provider logs. [Wandbox's sandbox](https://github.com/melpon/wandbox/blob/develop/feline/src/jail.rs) disables container networking. CPU, memory and timeout enforcement depend on the host. Timing and memory are unavailable in the response. Compiler failure classification uses diagnostics because there is no separate compilation status. The backend limits concurrent Wandbox jobs to two, waits up to 25 seconds per job and never automatically resubmits or changes providers. A cancelled request may still execute remotely.

**Optional Judge0 setup**

Use `EXECUTION_PROVIDER=judge0` or leave the selector unset for existing Judge0 installations.

1. Use an isolated Judge0 CE deployment you control or trust. Obtain its API base URL and required credentials from the administrator. In backend/.env, set JUDGE0_URL to the HTTPS base URL, including any API prefix. For example, a deployment serving https://judge.example.org/languages uses JUDGE0_URL=https://judge.example.org. Replace that example with a real deployment. Do not append /languages or /submissions. Plain HTTP is only accepted on loopback for testing.
2. For direct Judge0 authentication, set JUDGE0_TOKEN to the raw X-Auth-Token value. Leave it blank if the server requires no token. For an existing RapidAPI endpoint, use the HTTPS base URL from the provider console ending in .p.rapidapi.com and set JUDGE0_RAPIDAPI_KEY instead. X-RapidAPI-Host is derived from the URL. Never put keys in frontend variables, URLs, source files or logs.
3. From `backend`, run `npm run judge0:check`. This sends one disposable C++ job that reads 6 and prints 42. It uses your provider quota. A successful language lookup alone does not verify execution. HTTP 502 during submission means the gateway or provider failed to process the request. Check provider availability and the API base URL before retrying. Use `npm run start:verified` instead of normal startup to require this check on launch.
4. Restart the backend. Open a shared room file and check the execution language menu. The backend fetches GET /languages, filters C, C++, Java, Python 3 and JavaScript, and caches IDs for five minutes. For multiple matches it selects the highest active ID per language. Unsupported selections cannot run. Leaving JUDGE0_URL blank disables the integration without substituting output.
4. Verify with disposable code. In Python, enter print(int(input()) * 2), add a case with input 21 and expected output 42, and choose Run selected. Review the destination before confirming. A provider may charge for each submission. A five-case run can create five submissions. Java programs should use Main.

#### Editor workflow

- Drag the bottom divider to resize. Input stores up to five independent stdin buffers for Run Code. Test Cases keeps up to five separate editable pairs of input and expected output. They remain in component memory until the workspace unmounts. Choose a language in the execution panel to override the active file's default without changing syntax highlighting, Yjs content or the saved file.
- Ctrl/Cmd+Enter runs the file. Ctrl/Cmd+Shift+Enter runs all cases sequentially. Run selected executes just the selected case. Comparisons normalize CRLF and ignore trailing whitespace. A runtime or compiler failure fails the case regardless of output. Output shows streams and resource usage. Problems also shows Monaco diagnostics. Cancel aborts the client request and stops polling and remaining cases. The provider may finish an already submitted job. Clearing the panel leaves history intact.
- Results are private by default. The checkbox in each confirmation shares that submission's results with room members. Execution History displays the latest 25 visible records. MongoDB retains results without an automatic expiry, including stdout, stderr, diagnostics, author and filename. Input, expected output and source are not stored as execution history fields. Programs and compiler messages can echo sensitive material. The selected provider receives source and stdin and may retain them. Review its privacy policy. Sharing sends a room-scoped refresh notification with no result body.
- Authenticated endpoints under /api/rooms/:roomId/studio/runs include GET /languages for discovery, POST / for one submission and GET / for visible history. The body accepts language, name, source, input, optional expected and optional boolean shared. The client cannot supply compiler IDs, command lines, environment variables, callbacks or resource settings.

#### Limits and isolation

Source is limited to 64 KiB, input and expected output to 8 KiB each. Up to 16 KiB per output stream is retained. Each primary limits the run endpoint to 12 requests per user per minute and one in-flight job per user with eight concurrent guarded operations. A provider request has a 25-second overall deadline and a bounded polling loop. Failures never fall back to local execution.

Every Judge0 submission requests 3 CPU seconds, 0.5 seconds extra CPU allowance, 6 wall seconds, 128 MiB of memory, 128 KiB of file size, 32 processes or threads and disabled networking. Judge0 workers must enforce these settings. Use patched workers isolated from the application, secrets and databases. Block outbound traffic at the worker firewall, disable network access in Judge0 configuration, and enforce quotas upstream. Verify the chosen deployment supports these limits before enabling untrusted users. A request flag alone cannot establish isolation.

Run node --test tests/*.test.js in backend and frontend. Backend integration tests use a disposable MongoDB database and controlled HTTP fixtures for provider responses, time limits and failures. They do not prove that a real compiler or deployment enforces isolation.

After configuring a trusted, network-isolated provider, an optional live check can be run from backend with `node --env-file=.env --test scripts/judgeSmoke.mjs`. For Judge0 this sends ten synthetic jobs, including an intentional CPU timeout. Run it only on a provider you are authorized to test and after checking usage costs.

### File history and recovery

Open a synchronized room file and choose **History**. Use **Save Checkpoint** for a named snapshot with an optional description. The timeline shows ten entries per page. Search names, descriptions, checkpoint creators or revisions such as `r12`, and filter by automatic or manual. Preview shows the selected snapshot. Split and Inline compare it against the saved revision loaded with the timeline. To compare two checkpoints, choose **Compare to this** on the target, then select the other version. Refresh to load newer edits.

- History requires both room membership and ownership or membership of the parent project. A room invitation alone does not grant access to past code. Removing project membership blocks future history requests. Viewers with both permissions can browse. Active editors with writing permission can create checkpoints. Only writable hosts and co-hosts can restore. Checkpoint creation and restoration share a 12-request limit per authenticated user per minute. The creator records who requested the checkpoint or restore. Collaborative text is shared work.
- An automatic baseline preserves the file before its first live edit. The first change in a window schedules capture of the latest saved content, including when typing stops. Unchanged content skips the history write. Regular REST replacements capture prior content. History uses the existing single editor owner and flushes pending captures on graceful drain. A crash before the timer fires can skip a snapshot. Acknowledged live edits are already persisted separately from the timer.
- A confirmed restore atomically appends the previous content and a restore event, advances the revision, and replaces the Yjs state and epoch. Refresh and review again if a concurrent edit wins. Connected clean clients reload. Old-generation edits are rejected. Download any paused local draft before refreshing, then reapply changes manually. Restore never truncates history. If capacity is exhausted the restore is refused.
- **Recycle bin** recovers files and folder trees with their retained history. The original parent is preferred, with root as fallback. Rename or move a conflicting entry first. Trash has no automatic expiry. Local-only files and previews have no server history.

| Backend variable | Default | Policy |
| --- | --- | --- |
| HISTORY_INTERVAL_SECONDS | 30 | Live autosnapshot window from 1 to 86400 seconds |
| HISTORY_MAX_VERSIONS | 50 | Total entries per file from 4 to 120 |
| HISTORY_MAX_BYTES | 3145728 | Unique snapshot content per file from 131072 to 8388608 bytes |

Values below the minimum or invalid integers use defaults. Larger values are capped. Ordinary captures retain the newest entries within both limits, reserving two slots and 64 KiB for restoration. This rolling policy includes named checkpoints. Export important code separately. Restoring does not remove newer versions. Multiple restores near capacity may require increasing limits.

File versions are embedded in the indexed room file document for standalone MongoDB atomicity. The parent supplies the file and room IDs. Each entry includes an ID, timestamp, revision, SHA-256 digest and UTF-8 size. Identical snapshots share one stored payload per file. Existing legacy versions remain readable. The hard ceiling of 8 MiB of snapshot content leaves room under MongoDB's 16 MiB document limit for metadata, a 64 KiB file and the existing bounded Yjs state. The limits apply per file, not per database. The timeline endpoint `GET /api/rooms/:roomId/files/:fileId/versions` accepts `page`, `q` and `type`. POST to the same path with revision, name and optional description for a checkpoint, or POST to `/versions/:versionId/restore` under that file with the reviewed revision.

### Notifications, invitations and activity

Open the bell in the dashboard or workspace for the five latest notifications. **Notifications** in the dashboard opens the full center. Choose All, Unread or Invitations, mark one or all as read, delete an item, or clear read items. **Notification preferences** controls project and room invites, mentions, board, video, lecture alerts, the unread badge and sound. Access and security updates remain enabled. Sound is opt-in and needs a browser interaction. Multiple visible tabs may each play the short alert.

**Invitations** supports received and sent views, status filters, and recipient-specific links. Use **New invitation** with the email address of a registered account. This sends an in-app invitation only. The link contains an invitation ID and cannot confer membership by itself. Sign in with the recipient account to act on it. Muting a category suppresses its alerts while invitations remain actionable. Deleting an alert does not cancel the invitation.

- Project owners can share a project. A room host can directly invite a new participant to an unlocked active room. A direct host invitation represents approval for that recipient. Existing room-code and temporary-link flows still use the room's normal join and approval policy. Room membership does not grant parent project membership.
- Video, board and lecture invitations are for existing participants. Video must be enabled. Lecture invitations require a host or co-host. Accepting a call invitation never turns on a microphone or camera. Choose Open, then use the workspace controls to join.
- Project and room invitations last seven days. Session invitations last one hour. The configured retention period can shorten either interval. The API checks current authorization and expiry before granting access. Each sender can create 12 invitations per minute. Duplicate pending invitations for a recipient, resource and kind are rejected. Accept, decline and cancel compete for a conditional MongoDB update. Membership uses set insertion. If the single collaboration primary stops during acceptance, listing invitations after two minutes reconciles interrupted grants against actual membership without granting access again.
- For mentions, type @ followed by a unique display name in a new text message. Ambiguous names are skipped. Up to five recipients are notified per message. Chat edits, code snippets, typing, cursor movement, drawing strokes and execution payloads do not create alerts.

**Recent Activity** groups project and room events, membership and permission changes, file operations, manual checkpoints, version restoration and lecture mode changes. Filter by category and personal or shared events, or search descriptions and resource names. Visibility follows current project or room membership. Activity contains event metadata such as actor, resource name and filename. Keep sensitive information out of names. There is no historical backfill.

**Operation and limits**

- Authenticated endpoints live under `/api/notifications`, including `/invitations`, `/activity`, `/choices` and `/settings`. Lists use pages of 15, ordered newest first. The invitation picker lists up to 200 owned projects and 200 active rooms. Navigation uses internal dashboard routes and target APIs enforce access.
- MongoDB stores notifications, invitations, preferences and activity. Set `NOTIFICATION_RETENTION_DAYS` on the backend for new notification, invitation and activity records. The default is 90 days and the maximum is 365. Expired records disappear from queries before the MongoDB TTL monitor removes them. Preferences persist until changed.
- The existing authenticated Socket.IO connection joins a server-selected private user channel. Only refresh signals cross the adapter, without notification text or activity payloads. Single-server use works with Redis disabled. The UI refreshes on reconnect, focus and every minute while visible. Offline recovery covers persisted records. This is an in-app inbox, with no email or background push service.
- Keep one application primary. Recording side effects is best effort on standalone MongoDB. A database failure or abrupt process exit between the underlying action and its notification or activity write can leave a missing entry. These records are unsuitable as a guaranteed audit log.
- Run `node --test tests/*.test.js` in backend and frontend. Backend integration tests require local MongoDB and use disposable databases. Redis integration remains opt-in.

### Developer profiles, account controls and analytics

Use **My Profile** to edit identity, biography, role, organization, location, skills and HTTPS links. A unique, case-insensitive username (3–30 letters, digits, underscores or hyphens, starting with a letter or digit) is required when saving profile edits. Older accounts can keep signing in without a username. Profiles are private by default. Enable public visibility under **Settings → Privacy** to share `/u/<username>`. Location, organization, skills and links have separate public visibility switches. Email and private statistics are excluded. Workspace identity, author attribution and avatars remain visible to collaborators. Turning off invitations prevents new direct invitations and leaves existing invitations and room announcements intact.

**Images** use the backend's open-source sharp dependency. Run `npm ci` in backend after pulling the updated lockfile. Use still JPEG, PNG or WebP files up to 3 MiB and 16 megapixels. The server decodes, rotates, crops and re-encodes to WebP without original metadata. Avatar and cover limits are 160 × 160 (32 KiB) and 1200 × 300 (200,000 bytes) respectively. Images exceeding the output limit are rejected. MongoDB stores the resulting images. Removal clears the local copy. Existing OAuth avatars may come from the connected provider.

**Security and account access**

- Password accounts must confirm their current password for sensitive changes. OAuth-only users must sign in with a linked provider within the past five minutes. Add a password before unlinking a provider. To link another provider, use the existing sign-in flow with a matching verified email and confirm with your password. Actual Google and GitHub availability depends on the existing callback configuration.
- Updating email requires the single-use verification code sent to the new address using the existing SMTP configuration. It expires after ten minutes. Email delivery failure keeps the previous address. Email changes do not change the provider identity attached to an existing link.
- The session panel shows the original authentication time and token expiry. Sign out other sessions rotates the account session version, renews the current browser cookie and terminates previous socket connections. Password, email and provider changes also rotate sessions. Tabs sharing the current cookie use the renewed session after refresh. The stateless JWT system has no per-device session inventory.
- **Export** downloads JSON containing profile, preferences, sign-in method flags, statistics and project/room metadata. This is an account summary. Use workspace ZIP export for source code. Chat, execution output, credentials and provider identifiers are excluded.
- **Delete account** requires fresh proof and typing `DELETE MY ACCOUNT`. All projects and rooms, including ended rooms, must first have another owner or host. Each transfer requires typing `TRANSFER` and choosing an existing collaborator. Transferring a project removes the previous owner's ownership rights. A transfer takes effect even if deletion is later cancelled. Without an eligible successor deletion stays blocked. An ended room with no successor requires administrator assistance. No shared workspace is automatically deleted.
- Account removal deletes the user, private execution records, inbox, invitation receipts and notification settings, and removes membership references. Shared messages, code, checkpoints, shared runs, activity and historical author labels can remain. Standalone MongoDB cleanup spans multiple documents. Keep one application write primary. If interrupted after user removal, administrators may need to finish cleanup of references.

**Preferences and dashboard**

- Settings reuses the existing notification center and Monaco options. Editor changes sync between connected tabs through private refresh signals. Explicit saves format the active file only where Monaco provides a formatter. Background Yjs persistence continues independently of draft auto-save. Local browser preferences serve as a fallback.
- Audio and video settings list devices only after a user action. No stream starts on the settings page. Saved device IDs are specific to a browser and origin. The browser may hide devices, prompt for permission when joining or fall back to the system default. In-call device overrides apply to the tab.
- Analytics derives counts from accessible MongoDB records. Hosted and joined rooms are disjoint, with Active Rooms counting active rooms across both. Collaborators are distinct project teammates. Executions count retained runs by this user, including individual test cases. Checkpoints count retained manual saves by this user in accessible non-deleted files, excluding restore records. Weekly activity uses the last seven UTC calendar days of visible personal events, including today. Recent projects and rooms use modification time. Counts can decrease as history expires or permissions change.
- Account endpoints live under `/api/account`. Only the filtered public profile endpoint allows anonymous reads. Tests use disposable databases and a local mail capture. No additional service subscription is required.

### Operations

Set a strong independent METRICS_TOKEN to enable GET /api/metrics with a Bearer token. It returns process uptime, completed HTTP requests, 5xx counts and cumulative latency in milliseconds. Counters reset at restart. Use HTTPS and restrict access. External alerts and centralized error tracking require separate infrastructure.

With Node 24 and a disposable MongoDB for tests, install dependencies in both folders with npm ci. Run node --test tests/*.test.js from each folder and npm run build from frontend. CI adds an isolated Redis service and builds both container images. It does not publish images or deploy.

## Docker and AWS preparation

See [DOCKER.md](DOCKER.md) for the isolated local stack, external databases, synthetic Linux CI checks and single-writer AWS rollout. Use a separate untracked .env.docker file. Only Nginx is published at http://localhost:5173. Docker Desktop is optional for native development.
