import { createHmac, randomUUID } from "node:crypto";

export function callLimit() {
    const limit = Number(process.env.WEBRTC_MAX_PARTICIPANTS);
    return Number.isInteger(limit) && limit >= 2 && limit <= 8 ? limit : 4;
}

function urls(value, pattern) {
    return (value || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => pattern.test(s));
}

export function iceServers() {
    const servers = [];
    const stun = urls(process.env.WEBRTC_STUN_URLS, /^stuns?:[^\s@]+$/i);
    const turn = urls(process.env.WEBRTC_TURN_URLS, /^turns?:[^\s@]+$/i);
    if (stun.length) servers.push({ urls: stun });
    const secret = process.env.WEBRTC_TURN_SECRET;
    if (turn.length && secret) {
        // Coturn REST shared-secret authentication. Only the expiring password reaches the client.
        const username = Math.floor(Date.now() / 1000 + 3600) + ":" + randomUUID();
        const credential = createHmac("sha1", secret).update(username).digest("base64");
        servers.push({ urls: turn, username, credential });
    }
    return servers;
}
