import { Server } from "socket.io";

export default function createSocketServer(server) {
    const origin = new URL(process.env.CLIENT_URL).origin;
    if (!/^https?:\/\//.test(origin) || origin.includes("*")) {
        throw new Error("CLIENT_URL must be a single HTTP or HTTPS origin");
    }
    return new Server(server, {
        cors: { origin, credentials: true },
        allowRequest: (req, done) => done(null, req.headers.origin === origin),
        transports: ["polling", "websocket"],
        maxHttpBufferSize: 196608,
        serveClient: false,
    });
}
