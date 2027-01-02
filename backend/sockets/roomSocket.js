import Room from "../models/Room.js";
import User from "../models/User.js";
import { checkSession } from "../middleware/socketAuthMiddleware.js";
import { createPresence } from "./presenceSocket.js";

function failure(code, message, roomId) {
    return { success: false, code, message, roomId };
}

export default function roomSockets(io, redis) {
    const presence = createPresence(io, redis);
    // Invalidate in-flight reads when the REST layer changes membership or ends a room.
    const reads = new Map();
    async function roster(roomId) {
        if (reads.has(roomId)) return reads.get(roomId);
        const query = (async () => {
            const room = await Room.findById(roomId).select("host status participants viewers coHosts blocked").lean();
            if (!room) return null;
            const people = await User.find({ _id: { $in: [room.host, ...room.participants].filter(id=>!room.blocked?.some(value=>String(value)===String(id))) } })
                .select("_id name avatar")
                .lean();
            return {
                status: room.status,
                hostId: String(room.host),
                members: people.map((u) => ({
                    id: String(u._id),
                    name: u.name,
                    avatar: u.avatar || "",
                    role: String(u._id)===String(room.host)?'host':room.coHosts?.some(id=>String(id)===String(u._id))?'co-host':room.viewers?.some(id=>String(id)===String(u._id))?'viewer':'editor',
                })),
            };
        })();
        const read = query
            .then((data) => (reads.get(roomId) === read ? data : roster(roomId)))
            .finally(() => {
                if (reads.get(roomId) === read) reads.delete(roomId);
            });
        reads.set(roomId, read);
        return read;
    }

    function end(id) {
        const roomId = String(id);
        reads.delete(roomId);
        presence.end(roomId);
    }

    async function refresh(id) {
        const roomId = String(id);
        reads.delete(roomId);
        if (!presence.rooms().includes(roomId)) return;
        try {
            const data = await roster(roomId);
            if (data?.status !== "active") end(roomId);
            else presence.update(roomId, data.members);
        } catch {
            console.warn("Could not refresh workspace membership");
        }
    }

    function register(socket) {
        let editorBudget = 50;
        let callBudget = 120;
        let chain = Promise.resolve(),
            budget = 20,
            last = Date.now();
        socket.use((packet, next) => {
            const now = Date.now();
            budget = Math.min(20, budget + (now - last) / 500);
            editorBudget = Math.min(50, editorBudget + (now - last) / 30);
            callBudget = Math.min(120, callBudget + (now - last) / 50);
            last = now;
            const event = String(packet[0]);
            const remaining = (event.startsWith("editor:") || event==="board:cursor" || event==="board:live") ? --editorBudget :
                /^call:(ice|offer|answer|restart)$/.test(event) ? --callBudget : --budget;
            if (remaining < 0) {
                socket.emit(
                    "room:error",
                    failure("RATE_LIMIT", "Too many events. Reconnect later."),
                );
                return socket.disconnect(true);
            }
            next();
        });
        socket.on("disconnect", () => presence.leave(socket));
        function listen(event, joining) {
            socket.on(event, (...args) => {
                const ack = typeof args.at(-1) === "function" ? args.pop() : () => {};
                const payload = args[0];
                const valid =
                    args.length === 1 &&
                    payload &&
                    typeof payload === "object" &&
                    !Array.isArray(payload) &&
                    Object.keys(payload).length === 1 &&
                    typeof payload.roomId === "string" &&
                    /^[a-f0-9]{24}$/i.test(payload.roomId);
                const roomId = valid ? payload.roomId.toLowerCase() : undefined;
                function reject(code, message) {
                    const result = failure(code, message, roomId);
                    socket.emit("room:error", result);
                    ack(result);
                }
                chain = chain
                    .then(async () => {
                        if (!socket.connected) return;
                        if (!valid) return reject("INVALID_ROOM", "Expected a valid room ID.");
                        if (!joining) {
                            // A leave can only remove this socket's own subscription.
                            if (socket.data.roomId === roomId) presence.leave(socket);
                            return ack({ success: true, roomId });
                        }
                        if (socket.data.roomId !== roomId) presence.leave(socket);
                        if (!(await checkSession(socket))) {
                            reject("AUTH_REQUIRED", "Sign in again.");
                            return socket.disconnect(true);
                        }
                        const room = await roster(roomId);
                        if (!socket.connected || Date.now() >= socket.data.expiresAt) return;
                        if (!room?.members.some((m) => m.id === socket.data.user.id)) {
                            presence.leave(socket);
                            return reject("DENIED", "Room access denied.");
                        }
                        if (room.status !== "active") {
                            end(roomId);
                            return reject("ENDED", "This room has ended.");
                        }
                        const snapshot = presence.join(socket, roomId, room.members);
                        const result = {
                            success: true,
                            roomId,
                            hostId: room.hostId,
                            userId: socket.data.user.id,
                            ...snapshot,
                        };
                        ack(result);
                        socket.emit("room:joined", result);
                    })
                    .catch(() => reject("UNAVAILABLE", "Room service temporarily unavailable."));
            });
        }
        listen("room:join", true);
        listen("room:leave", false);
    }
    return { register, end, refresh, refreshAll: () => presence.rooms().forEach(refresh) };
}
