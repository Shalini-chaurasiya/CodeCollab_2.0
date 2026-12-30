import editorSockets from "./editorSocket.js";
import createSocketServer from "../config/socket.js";
import socketAuth, { socketToken, checkSession } from "../middleware/socketAuthMiddleware.js";
import roomSockets from "./roomSocket.js";

export default function attachSockets(server, app) {
    const io = createSocketServer(server);
    const rooms = roomSockets(io);
    const editors = editorSockets(io);
    app.locals.workspaceSockets = {
        end: rooms.end,
        invalidate: editors.invalidate,
        refresh: rooms.refresh,
        logout(token) {
            if (!token) return;
            for (const socket of io.sockets.sockets.values()) {
                if (socketToken(socket) === token) socket.disconnect(true);
            }
        },
    };
    io.use(socketAuth);
    io.on("connection", (socket) => {
        rooms.register(socket);
        editors.register(socket);
        const timer = setTimeout(() => socket.disconnect(true), socket.data.expiresAt - Date.now());
        timer.unref();
        socket.once("disconnect", () => clearTimeout(timer));
        socket.on("error", () => socket.disconnect(true));
    });
    // Also detect removed users and JWT session-version changes during idle connections.
    const sweep = setInterval(() => {
        for (const socket of io.sockets.sockets.values()) {
            checkSession(socket)
                .then((ok) => {
                    if (!ok) socket.disconnect(true);
                })
                .catch(() => socket.disconnect(true));
        }
        rooms.refreshAll();
    }, 60000);
    sweep.unref();
    server.once("close", () => clearInterval(sweep));
    io.engine.on("connection_error", (err) => {
        if (err.code !== 4) console.warn("Socket handshake failed", err.code);
    });
    return io;
}
