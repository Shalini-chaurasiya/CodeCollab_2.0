import { io } from "socket.io-client";

export default function createSocket() {
    const url = import.meta.env.VITE_SOCKET_URL;
    if (!url) return null;
    return io(url === "same-origin" ? window.location.origin : url, {
        autoConnect: false,
        withCredentials: true,
        transports: ["polling", "websocket"],
        reconnection: true,
        reconnectionDelay: 800,
        reconnectionDelayMax: 8000,
        timeout: 10000,
    });
}
