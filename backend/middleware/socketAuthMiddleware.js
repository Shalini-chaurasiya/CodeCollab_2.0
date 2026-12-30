import { parse } from "cookie";
import { verifySession } from "./authMiddleware.js";

export function socketToken(socket) {
    return parse(socket.request.headers.cookie || "").token;
}

export async function checkSession(socket) {
    const { user, expiresAt } = await verifySession(socketToken(socket));
    if (!user) return false;
    const id = String(user._id);
    if (socket.data.user && socket.data.user.id !== id) return false;
    socket.data.user = { id, name: user.name, avatar: user.avatar || "" };
    socket.data.expiresAt = expiresAt;
    return true;
}

export default async function socketAuth(socket, next) {
    try {
        if (await checkSession(socket)) return next();
        next(Object.assign(new Error("Sign in required"), { data: { code: "AUTH_REQUIRED" } }));
    } catch {
        next(new Error("Session check unavailable"));
    }
}
