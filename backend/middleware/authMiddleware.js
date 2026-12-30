import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function verifySession(token) {
    if (!token) return { message: "Access denied. Please login." };
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (
            typeof decoded.id !== "string" ||
            !/^[a-f0-9]{24}$/i.test(decoded.id) ||
            !Number.isSafeInteger(decoded.exp)
        )
            throw new Error();
    } catch {
        return { message: "Invalid or expired token" };
    }

    const user = await User.findById(decoded.id).select(
        "name email avatar bio provider createdAt sessionVersion",
    );
    if (
        !user ||
        (decoded.version ?? 0) !== user.sessionVersion ||
        decoded.exp * 1000 <= Date.now()
    ) {
        return { message: "Session expired. Please sign in again." };
    }
    const profile = user.toObject();
    delete profile.sessionVersion;
    return { user: profile, expiresAt: decoded.exp * 1000 };
}

export default async function authMiddleware(req, res, next) {
    try {
        const { user, message } = await verifySession(req.cookies.token);
        if (!user) return res.status(401).json({ success: false, message });
        req.user = user;
        next();
    } catch {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
}
