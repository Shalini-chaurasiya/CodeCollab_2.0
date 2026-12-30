import { useEffect, useState } from "react";
import useSocket from "./useSocket";

export default function useRoomPresence(roomId) {
    const { socket, status: transport, userId } = useSocket();
    const [state, setState] = useState(null);

    useEffect(() => {
        if (!socket || !roomId) return;
        let stopped = false;
        let joined = false;
        let attempt = 0;
        let retry;
        function update(status, snapshot) {
            if (!stopped) setState({ roomId, status, snapshot });
        }
        function ended(event) {
            if (event.roomId !== roomId) return;
            update("Room ended");
            stopped = true;
            clearTimeout(retry);
        }
        function denied(event) {
            if (event.roomId !== roomId) return;
            if (event.code === "ENDED") return ended(event);
            if (event.code === "DENIED" || event.code === "INVALID_ROOM") {
                joined = false;
                update("Room access denied");
            }
        }
        function presence(snapshot) {
            if (joined && snapshot.roomId === roomId) update("Connected", snapshot);
        }
        function disconnect() {
            attempt++;
            joined = false;
            clearTimeout(retry);
            update(socket.active ? "Reconnecting" : "Disconnected");
        }
        function join() {
            if (stopped || !socket.connected) return;
            const request = ++attempt;
            joined = false;
            update("Connecting");
            socket.timeout(8000).emit("room:join", { roomId }, (err, result) => {
                if (stopped || request !== attempt || !socket.connected) return;
                if (err || result?.code === "UNAVAILABLE") {
                    update("Reconnecting");
                    retry = setTimeout(join, 3000);
                    return;
                }
                if (!result?.success || result.roomId !== roomId || result.userId !== userId) {
                    if (result?.code === "ENDED") return ended(result);
                    update("Room access denied");
                    if (result?.success) socket.emit("room:leave", { roomId });
                    return;
                }
                joined = true;
                presence(result);
            });
        }
        socket.on("connect", join);
        socket.on("disconnect", disconnect);
        socket.on("room:presence", presence);
        socket.on("room:ended", ended);
        socket.on("room:error", denied);
        queueMicrotask(join);
        return () => {
            stopped = true;
            clearTimeout(retry);
            socket.off("connect", join);
            socket.off("disconnect", disconnect);
            socket.off("room:presence", presence);
            socket.off("room:ended", ended);
            socket.off("room:error", denied);
            if (socket.connected && attempt) socket.emit("room:leave", { roomId });
        };
    }, [socket, roomId, userId]);

    const current = roomId && state?.roomId === roomId ? state : null;
    const status =
        current?.status === "Room ended"
            ? "Room ended"
            : transport === "Connected"
              ? current?.status || "Connecting"
              : transport;
    return {
        status,
        userId,
        ...(status === "Connected" ? current?.snapshot : {}),
        locked: status === "Room ended" || status === "Room access denied",
    };
}
