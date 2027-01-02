import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { Server } from "socket.io";
import { connectRedis, redisOptions } from "../config/redis.js";
import { createPresence } from "../sockets/presenceSocket.js";

const { io: client } = createRequire(new URL("../../frontend/package.json", import.meta.url))("socket.io-client");

test("Redis is opt-in and refuses public plaintext before connecting", async () => {
    assert.equal(await connectRedis({}), null);
    assert.equal(await connectRedis({ REDIS_ENABLED: "false" }), null);
    const config = (url) => redisOptions({ REDIS_ENABLED: "true", REDIS_URL: url });
    assert.throws(() => config("redis://example.org"), /TLS/);
    const loopback = { REDIS_ENABLED: "true", REDIS_URL: "redis://127.0.0.1:6379" };
    assert.throws(() => redisOptions({ ...loopback, NODE_ENV: "production" }), /TLS/);
    assert.throws(() => redisOptions(loopback), /TLS/);
    assert.ok(redisOptions({ ...loopback, NODE_ENV: "test" }));
    assert.throws(() => config("invalid"), /Invalid REDIS_URL/);
    assert.equal(config("rediss://example.org").key, "codecollab");
});

test("two adapters converge on unique users across tabs and disconnects", {
    skip: !process.env.REDIS_TEST_PORT, timeout: 30000,
}, async (t) => {
    const prefix = randomUUID();
    const members = [{ id: "a" }, { id: "b" }];
    async function node() {
        const redis = await connectRedis({
            NODE_ENV: "test",
            REDIS_ENABLED: "true",
            REDIS_URL: "redis://127.0.0.1:" + Number(process.env.REDIS_TEST_PORT),
            REDIS_PREFIX: prefix,
        });
        const io = new Server();
        io.listen(0, { serveClient: false });
        t.after(async () => {
            await io.close();
            await redis.close();
        });
        redis.install(io);
        await redis.waitForSubscriptions();
        assert.ok(redis.ready());
        const presence = createPresence(io, redis);
        io.on("connection", (socket) => {
            socket.data.user = members[Number(socket.handshake.auth.index)];
            presence.join(socket, "room", members);
            socket.on("disconnect", () => presence.leave(socket));
        });
        return async (index) => {
            const socket = client("http://127.0.0.1:" + io.httpServer.address().port, {
                auth: { index }, transports: ["websocket"], reconnection: false,
            });
            t.after(() => socket.close());
            socket.on("room:presence", (snapshot) => { socket.snapshot = snapshot; });
            await once(socket, "connect");
            return socket;
        };
    }
    async function expectCount(socket, count) {
        for (let i = 0; i < 100 && socket.snapshot?.count !== count; i++) await delay(30);
        assert.equal(socket.snapshot?.count, count);
    }
    const first = await node();
    const second = await node();
    const a = await first(0);
    const duplicate = await second(0);
    const b = await second(1);
    await expectCount(a, 2);
    await expectCount(b, 2);
    duplicate.close();
    await delay(150);
    assert.equal(a.snapshot.count, 2);
    b.close();
    await expectCount(a, 1);
    assert.deepEqual(a.snapshot.online, [members[0]]);
});
