import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { Server } from "socket.io";
import { connectRedis } from "../config/redis.js";
import { createPresence } from "../sockets/presenceSocket.js";

const { io: client } = createRequire(new URL("../../frontend/package.json", import.meta.url))(
    "socket.io-client",
);

async function eventually(check, label) {
    const deadline = performance.now() + 6000;
    while (!check() && performance.now() < deadline) await delay(25);
    assert.ok(check(), label);
}

async function exercise(t, clustered) {
    const size = Number(process.env.SCALE_USERS_PER_ROOM || 12);
    assert.ok(Number.isInteger(size) && size >= 4 && size <= 40, "Choose 4–40 users per room");
    const prefix = randomUUID();
    const nodes = [];
    const clients = [];
    const violations = [];
    const rosters = ["alpha", "beta"].map(room =>
        Array.from({ length: size }, (_, i) => ({ id: room + "-" + i })),
    );
    t.after(async () => {
        for (const c of clients) c.socket.close();
        for (const node of nodes) {
            await node.io.close();
            await node.redis?.close();
        }
    });
    for (let i = 0; i < (clustered ? 2 : 1); i++) {
        const http = createServer();
        const io = new Server(http, { serveClient: false });
        const node = { io };
        nodes.push(node);
        if (clustered) {
            node.redis = await connectRedis({
                NODE_ENV: "test",
                REDIS_ENABLED: "true",
                REDIS_URL: "redis://127.0.0.1:" + Number(process.env.REDIS_TEST_PORT),
                REDIS_PREFIX: prefix,
            });
            node.redis.install(io);
            await node.redis.waitForSubscriptions();
            assert.ok(node.redis.ready());
        }
        const presence = createPresence(io, node.redis);
        node.presence = presence;
        io.on("connection", socket => {
            const { room, index } = socket.handshake.auth;
            socket.data.user = rosters[room][index];
            presence.join(socket, String(room), rosters[room]);
            socket.on("disconnect", () => presence.leave(socket));
        });
        http.listen(0, "127.0.0.1");
        await once(http, "listening");
        node.url = "http://127.0.0.1:" + http.address().port;
    }
    function open(room, index, tab = 0) {
        const node = nodes[(index + tab) % nodes.length];
        const socket = client(node.url, {
            auth: { room, index }, autoConnect: false, forceNew: true,
            transports: ["websocket"], reconnection: false,
        });
        const entry = { socket, room, index, tab };
        clients.push(entry);
        socket.on("room:presence", snapshot => {
            const ids = new Set(snapshot.online.map(user => user.id));
            const allowed = new Set(rosters[room].map(user => user.id));
            if (snapshot.roomId !== String(room) || ids.size !== snapshot.count ||
                ids.size !== snapshot.online.length || [...ids].some(id => !allowed.has(id)) ||
                snapshot.members.some(user => !allowed.has(user.id))) {
                violations.push(socket.id);
            }
            entry.ids = ids;
        });
        socket.connect();
    }
    const start = performance.now();
    for (const room of [0, 1]) {
        for (let i = 0; i < size; i++) open(room, i);
        open(room, 0, 1);
    }
    async function converge(label) {
        await eventually(() => clients.every(c => c.socket.connected &&
            c.ids?.size === size && rosters[c.room].every(m => c.ids.has(m.id))), label);
    }
    await converge("all clients see their complete room");
    t.diagnostic(clients.length + " sockets, " + nodes.length + " nodes, initial convergence " +
        Math.round(performance.now() - start) + " ms");
    const lost = clients.filter(c => !c.tab && c.index % 2 === 0);
    for (const c of lost) c.socket.disconnect();
    await eventually(() => clients.filter(c => !lost.includes(c)).every(c =>
        c.ids.size === Math.floor(size / 2) + 1 &&
        rosters[c.room].every((m, i) => c.ids.has(m.id) === (i === 0 || i % 2 === 1))),
        "remaining tabs preserve exactly one identity");
    for (const c of lost) {
        c.ids = null;
        c.socket.connect();
    }
    await converge("reconnected clients converge");
    for (const c of clients) c.socket.close();
    await eventually(() => nodes.every(n => n.presence.rooms().length === 0 &&
        n.io.sockets.sockets.size === 0), "empty rosters and sockets after teardown");
    assert.deepEqual(violations, []);
}

test("concurrent room isolation, tab churn and reconnects", { timeout: 30000 },
    t => exercise(t, false));
test("Redis cross-node room isolation, tab churn and reconnects", {
    skip: !process.env.REDIS_TEST_PORT, timeout: 60000,
}, t => exercise(t, true));
