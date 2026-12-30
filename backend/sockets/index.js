import { drainChat } from "../controllers/messageController.js";
import chatSockets from "./chatSocket.js";
import editorSockets from "./editorSocket.js";
import createSocketServer from "../config/socket.js";
import socketAuth, { socketToken, checkSession } from "../middleware/socketAuthMiddleware.js";
import roomSockets from "./roomSocket.js";

export default function attachSockets(server, app, redis, presenceOnly = false) {
    const io = createSocketServer(server);
    redis?.install(io);
    const rooms = roomSockets(io, redis);
    if (redis) {
        io.on("workspace:end", rooms.end);
        io.on("workspace:refresh", rooms.refresh);
    }
    function notify(event, id) {
        if (redis?.ready()) io.serverSideEmit(event, String(id));
    }
    const chat = chatSockets(io, redis);
    app.locals.chatPublish = chat.publish;
    const editors = editorSockets(io);
    app.locals.workspaceSockets = {
        drain: () => Promise.all([editors.drain(), drainChat()]),
        end(id) {
            notify("workspace:end", id);
            rooms.end(id);
        },
        invalidate: editors.invalidate,
        refresh(id) {
            notify("workspace:refresh", id);
            return rooms.refresh(id);
        },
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
        if (!presenceOnly) chat.register(socket);
        if (presenceOnly) {
            const reject = (...args) => {
                const ack = args.at(-1);
                if (typeof ack === "function") ack({ success: false, code: "EDITOR_DISABLED" });
            };
            socket.on("editor:open", reject);
            socket.on("editor:update", reject);
        } else editors.register(socket);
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
