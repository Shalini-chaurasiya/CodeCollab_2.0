import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { iceServers, callLimit } from "../config/webrtc.js";

test("mesh defaults and optional ephemeral relay credentials", () => {
    // Node's test runner isolates this file in its own process.
    for (const key of Object.keys(process.env)) {
        if (key.startsWith("WEBRTC_")) delete process.env[key];
    }
    assert.equal(callLimit(), 4);
    assert.deepEqual(iceServers(), []);
    process.env.WEBRTC_MAX_PARTICIPANTS = "3";
    assert.equal(callLimit(), 3);
    process.env.WEBRTC_STUN_URLS = "stun:example.invalid:3478";
    process.env.WEBRTC_TURN_URLS = "turns:example.invalid:5349";
    assert.equal(iceServers().length, 1);
    const secret = randomUUID();
    process.env.WEBRTC_TURN_SECRET = secret;
    const [, relay] = iceServers();
    const expiry = Number(relay.username.split(":")[0]) - Date.now() / 1000;
    assert.ok(expiry > 3500 && expiry <= 3600);
    assert.equal(
        relay.credential,
        createHmac("sha1", secret).update(relay.username).digest("base64"),
    );
    assert.notEqual(iceServers()[1].username, relay.username);
    assert.ok(!JSON.stringify(relay).includes(secret));
});
