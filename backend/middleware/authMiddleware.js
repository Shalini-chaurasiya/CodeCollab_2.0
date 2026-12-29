import jwt from "jsonwebtoken";
import User from "../models/User.js";

const authMiddleware = async (req, res, next) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please login."
            });
        }

        let decoded;

        try {
            decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );
        } catch {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        const user = await User.findById(decoded.id)
            .select("name email avatar bio provider createdAt sessionVersion");

        if (!user || (decoded.version ?? 0) !== user.sessionVersion) {
            return res.status(401).json({
                success: false,
                message: "Session expired. Please sign in again."
            });
        }

        req.user = user.toObject();
        delete req.user.sessionVersion;

        next();

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export default authMiddleware;