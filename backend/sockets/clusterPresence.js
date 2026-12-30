import { randomUUID } from "node:crypto";

// Exchange only local user IDs. Resolve profiles against each server's authorized roster.
export function clusterPresence(io, redis, rooms, localIds, render) {
    const node = randomUUID();
    const peers = new Map();
    function send(roomId, request = false) {
        if (redis.ready())
            io.serverSideEmit("presence:snapshot", node, roomId, localIds(roomId), request);
    }
    io.on("presence:snapshot", (sender, roomId, ids, request) => {
        if (!rooms.has(roomId)) return;
        if (!peers.has(roomId)) peers.set(roomId, new Map());
        const entries = peers.get(roomId);
        if (ids.length) entries.set(sender, { ids, expires: Date.now() + 30000 });
        else entries.delete(sender);
        if (request) send(roomId);
        render(roomId);
    });
    // Refresh after dropped messages and expire nodes that crashed without a leave.
    const heartbeat = setInterval(() => {
        for (const roomId of rooms.keys()) {
            send(roomId);
            const entries = peers.get(roomId);
            if (!entries) continue;
            for (const [sender, entry] of entries) {
                if (entry.expires <= Date.now()) {
                    entries.delete(sender);
                    render(roomId);
                }
            }
        }
    }, 10000);
    heartbeat.unref();
    io.httpServer.once("close", () => clearInterval(heartbeat));
    return {
        changed(roomId, first) {
            if (!rooms.has(roomId)) peers.delete(roomId);
            send(roomId, first);
        },
        ids(roomId) {
            return Array.from(peers.get(roomId)?.values() || []).flatMap((entry) => entry.ids);
        },
    };
}
