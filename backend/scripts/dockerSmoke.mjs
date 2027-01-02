// Run only against a disposable local stack with synthetic users.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { once } from "node:events";
import * as Y from "yjs";

const { io } = createRequire(new URL("../../frontend/package.json", import.meta.url))("socket.io-client");
const port = Number(process.env.SMOKE_PORT || 5173);
const url = "http://127.0.0.1:" + port;
const origin = "http://localhost:" + port;
let cookie;
async function request(path, body, status = 200, headers = {}) {
    const response = await fetch(url + path, {
        method: body ? "POST" : "GET",
        headers: { Origin: origin, ...(cookie && { Cookie: cookie }),
            ...(body && { "Content-Type": "application/json" }), ...headers },
        body: body && JSON.stringify(body),
        redirect: "manual", signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, status, path + " returned " + response.status);
    return response;
}
const home = await (await request("/")).text();
assert.match(home, /id="root"/);
for (const route of ["/dashboard/rooms/demo/workspace", "/login?provider=google"]) {
    const page = await request(route);
    assert.match(page.headers.get("cache-control"), /no-cache/);
    assert.equal(await page.text(), home);
}
const asset = home.match(/src="(\/assets\/[^"]+\.js)"/)[1];
const bundle = await request(asset, null, 200, { "Accept-Encoding": "gzip" });
assert.match(bundle.headers.get("cache-control"), /immutable/);
assert.equal(bundle.headers.get("content-encoding"), "gzip");
await bundle.arrayBuffer();
await request("/assets/absent.js", null, 404);
const health = await (await request("/api/health")).json();
assert.equal(health.mongo, "ready");
assert.equal(health.redis, "ready");
assert.equal(health.editor, "local");
const oauth = await request("/api/auth/google", null, 302);
assert.match(oauth.headers.get("location"), /^https:\/\/accounts\.google\.com\//);
assert.match(oauth.headers.get("set-cookie"), /oauth\.sid=/);
await request("/api/auth/register", {}, 403, { Origin: "https://other.invalid" });
await request("/socket.io/?EIO=4&transport=polling", null, 403, { Origin: "https://other.invalid" });
const user = await request("/api/auth/register", {
    name: "Container test", email: randomUUID() + "@example.invalid", password: randomUUID(),
}, 201);
const token = user.headers.getSetCookie().find(value => value.startsWith("token="));
assert.match(token, /HttpOnly/i);
cookie = token.split(";")[0];
await request("/api/auth/me");
const { project } = await (await request("/api/projects", { name: "CI project" }, 201)).json();
const { room } = await (await request("/api/rooms", { name: "CI room", projectId: project._id }, 201)).json();
const path = "/api/rooms/" + room._id + "/files";
const { data } = await (await request(path, { name: "check.js", content: "seed" }, 201)).json();
const address = { roomId: room._id, fileId: data.file._id };
for (const transport of ["polling", "websocket"]) {
    const socket = io(url, { autoConnect: false, forceNew: true, reconnection: false,
        transports: [transport], extraHeaders: { Cookie: cookie, Origin: origin } });
    const doc = new Y.Doc();
    try {
        const ready = once(socket, "connect", { signal: AbortSignal.timeout(8000) });
        socket.connect();
        await ready;
        const ack = (event, payload) => socket.timeout(6000).emitWithAck(event, payload);
        assert.ok((await ack("room:join", { roomId: room._id })).success);
        const opened = await ack("editor:open", address);
        assert.ok(opened.success);
        Y.applyUpdate(doc, new Uint8Array(opened.state));
        const code = doc.getText("code");
        if (transport === "polling") {
            assert.equal(code.toString(), "seed");
            const vector = Y.encodeStateVector(doc);
            code.insert(4, "-saved");
            const result = await ack("editor:update", {
                ...address, epoch: opened.epoch, update: Y.encodeStateAsUpdate(doc, vector),
            });
            assert.equal(result.revision, 1);
        }
        assert.equal(code.toString(), "seed-saved");
    } finally {
        socket.disconnect();
        doc.destroy();
    }
}
const saved = await (await request(path + "/" + address.fileId)).json();
assert.equal(saved.data.file.content, "seed-saved");
console.log("SPA, cache, gzip, OAuth redirect, cookies, MongoDB, Redis, polling, WebSocket and Yjs passed");
