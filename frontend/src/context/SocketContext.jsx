import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { SocketContext } from "../hooks/useSocket";
import createSocket from "../services/socketService";

export default function SocketProvider({ children }) {
    const { user } = useAuth();
    const userId = user?._id ?? user?.id;
    const [socket] = useState(createSocket);
    const [status, setStatus] = useState("Connecting");

    useEffect(() => {
        if (!socket || !userId) return;
        let disposed = false;
        let retry;
        const connected = () => setStatus("Connected");
        const reconnecting = () => setStatus("Reconnecting");
        const disconnected = () => setStatus(socket.active ? "Reconnecting" : "Disconnected");
        const failed = (error) => {
            disconnected();
            if (!socket.active && !error.data?.code) {
                clearTimeout(retry);
                retry = setTimeout(() => {
                    if (!disposed) socket.connect();
                }, 5000);
            }
        };
        socket.on("connect", connected);
        socket.on("disconnect", disconnected);
        socket.on("connect_error", failed);
        socket.io.on("reconnect_attempt", reconnecting);
        // Strict Mode can clean up the first mount before opening a transport.
        queueMicrotask(() => {
            if (!disposed) {
                setStatus("Connecting");
                socket.connect();
            }
        });
        return () => {
            disposed = true;
            clearTimeout(retry);
            socket.off("connect", connected);
            socket.off("disconnect", disconnected);
            socket.off("connect_error", failed);
            socket.io.off("reconnect_attempt", reconnecting);
            socket.disconnect();
        };
    }, [socket, userId]);

    return (
        <SocketContext.Provider
            value={{
                socket: userId ? socket : null,
                userId,
                status: socket ? status : "Disconnected",
            }}
        >
            {children}
        </SocketContext.Provider>
    );
}
