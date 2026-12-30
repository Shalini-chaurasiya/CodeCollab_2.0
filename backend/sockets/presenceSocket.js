// The default adapter maintains the per-socket membership sets for this process.
const channel = (id) => "workspace:" + id;

export function createPresence(io) {
    const rosters = new Map();
    const connections = (id) => io.sockets.adapter.rooms.get(channel(id));
    function publish(roomId) {
        const ids = connections(roomId);
        if (!ids?.size) {
            rosters.delete(roomId);
            return;
        }
        const users = new Map();
        for (const id of ids) {
            const user = io.sockets.sockets.get(id)?.data.user;
            if (user) users.set(user.id, user);
        }
        const payload = {
            roomId,
            online: [...users.values()],
            count: users.size,
            members: rosters.get(roomId),
        };
        io.to(channel(roomId)).emit("room:presence", payload);
        return payload;
    }
    function leave(socket) {
        const id = socket.data.roomId;
        if (!id) return;
        delete socket.data.roomId;
        socket.leave(channel(id));
        publish(id);
    }
    function join(socket, roomId, members) {
        if (socket.data.roomId !== roomId) {
            leave(socket);
            socket.join(channel(roomId));
            socket.data.roomId = roomId;
        }
        rosters.set(roomId, members);
        return publish(roomId);
    }
    function end(roomId) {
        io.to(channel(roomId)).emit("room:ended", { roomId, message: "The host ended this room." });
        for (const id of connections(roomId) || []) {
            const socket = io.sockets.sockets.get(id);
            if (socket) delete socket.data.roomId;
        }
        io.in(channel(roomId)).socketsLeave(channel(roomId));
        rosters.delete(roomId);
    }
    function update(roomId, members) {
        if (!connections(roomId)?.size) return;
        rosters.set(roomId, members);
        const admitted = new Set(members.map((m) => m.id));
        for (const id of [...connections(roomId)]) {
            const socket = io.sockets.sockets.get(id);
            if (socket && !admitted.has(socket.data.user.id)) {
                socket.emit("room:error", {
                    success: false,
                    roomId,
                    code: "DENIED",
                    message: "Room access denied.",
                });
                socket.leave(channel(roomId));
                delete socket.data.roomId;
            }
        }
        publish(roomId);
    }
    return { join, leave, end, update, rooms: () => [...rosters.keys()] };
}
