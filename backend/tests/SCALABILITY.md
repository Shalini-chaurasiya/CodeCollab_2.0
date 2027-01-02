# Local scalability checks

Run from backend with both project dependency trees installed, a local MongoDB on port 27017 and a dedicated loopback Redis instance. Set REDIS_TEST_PORT to the actual local port. The suite uses random Redis namespaces and disposable MongoDB databases.

~~~powershell
$env:REDIS_TEST_PORT = '17239'
node --test tests/*.test.js
$env:SCALE_USERS_PER_ROOM = '40'
node --test tests/scalability.test.js
~~~

Without REDIS_TEST_PORT the cluster tests skip. The presence fixture accepts 4 to 40 synthetic users per room (default 12). It opens two rooms with one extra tab per room. All clients must see the correct distinct identities before and after half the primary connections drop and reconnect. Both nodes must release sockets and room rosters after teardown. The fixture uses the real Socket.IO presence service and Redis adapter on loopback with synthetic identities. It tests two server instances in one process.

The authenticated workspace suite separately opens eight clients across two accounts. Each sends an independent Yjs delta based on the same revision. The test compares MongoDB content with a reference document, checks revisions 1 through 8 and replays all updates to verify idempotency.

## Local observations

On Windows with Node 24, MongoDB and a temporary Redis 8.12.2 Windows build, 34 backend tests passed with no skips. Eight write acknowledgements took 153 ms in the full run. The additional 82-socket run reached complete initial presence in 331 ms on one server and 258 ms on two Redis-connected servers. These single-run diagnostics include local scheduling and client setup for joins. They do not establish production capacity, speedup or multi-node editing support. No public execution services were targeted.
