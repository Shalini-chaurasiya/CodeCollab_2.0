import { checkSession } from "../middleware/socketAuthMiddleware.js";
import { authorize, change, requireChat } from "../controllers/messageController.js";

export default function chatSockets(io, redis) {
    function deliver(event, data, room) {
        const allowed = new Set([room.host, ...room.participants].map(String));
        for (const id of room.blocked || []) allowed.delete(String(id));
        for (const id of io.sockets.adapter.rooms.get("workspace:" + data.roomId) || []) {
            const peer = io.sockets.sockets.get(id);
            if (!peer || peer.data.roomId !== data.roomId || peer.data.expiresAt <= Date.now())
                continue;
            const user = peer.data.user.id;
            if (allowed.has(user) && (event !== "read" || user === data.userId))
                peer.emit("chat:" + event, data);
        }
    }
    if (redis)
        io.on("workspace:chat", async (event, data) => {
            try {
                if (!io.sockets.adapter.rooms.has("workspace:" + data.roomId)) return;
                const room = await authorize(data.roomId, data.userId || data.sender._id, true);
                deliver(event, data, room);
            } catch {
                // Fail closed if membership cannot be verified.
            }
        });
    function publish(event, data, room) {
        deliver(event, data, room);
        if (redis?.ready()) io.serverSideEmit("workspace:chat", event, data);
    }
    function register(socket) {
        let last = 0;
        let typing;
        let expiry;
        function stop() {
            clearTimeout(expiry);
            if (!typing) return;
            const { data, room } = typing;
            typing = null;
            publish("typing", { ...data, active: false }, room);
        }
        socket.on("disconnecting", stop);
        for (const action of ["send", "edit", "delete", "read", "typing", "stop_typing","pin","reaction"]) {
            socket.on("chat:" + action, async (payload, callback) => {
                const ack = typeof callback === "function" ? callback : () => {};
                const room = payload?.roomId;
                try {
                    requireChat(room && socket.data.roomId === room, 403);
                    if (action === "typing" && Date.now() - last < 1200)
                        return ack({ success: true });
                    if (action === "typing") last = Date.now();
                    requireChat(
                        (await checkSession(socket)) &&
                            socket.connected &&
                            room === socket.data.roomId,
                        403,
                    );
                    const user = socket.data.user;
                    if (action === "typing" || action === "stop_typing") {
                        const members = await authorize(room, user.id, true);
                        requireChat(socket.connected && room === socket.data.roomId, 403);
                        if (action === "stop_typing") stop();
                        else {
                            const data = {
                                roomId: room,
                                userId: user.id,
                                name: user.name,
                                peer: socket.id,
                                active: true,
                            };
                            typing = { data, room: members };
                            clearTimeout(expiry);
                            expiry = setTimeout(stop, 4000);
                            publish("typing", data, members);
                        }
                        return ack({ success: true });
                    }
                    const result = await change(action, room, user.id, payload, publish);
                    if (action === "send") stop();
                    ack({ success: true, ...result });
                } catch (error) {
                    const result = { success: false, status: error.chatStatus || 500 };
                    socket.emit("chat:error", result);
                    ack(result);
                }
            });
        }
    }
    return { register, publish };
}
