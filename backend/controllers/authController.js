import Revocation, {fingerprint} from "../models/Revocation.js";
import {verifySession} from "../middleware/authMiddleware.js";
import {randomUUID} from "node:crypto";
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";

const dummyHash = bcrypt.hash(randomUUID(),12);

// Register user
export const register = async (req, res) => {
    try {
        const { name, email, password } = req.body ?? {};

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() || name.length > 100 || email.length > 254 ||
            !email.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Invalid email address"
            });
        }

        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters and at most 72 bytes"
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Unable to register. Try signing in or resetting your password."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword
        });

        generateToken(res, user);

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Unable to register. Try signing in or resetting your password."
            });
        }

        console.error("Authentication failed", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// Login user
export const login = async (req, res) => {
    try {
        const { email, password } = req.body ?? {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password || email.length > 254 || Buffer.byteLength(password) > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select("+password");

        const isMatch = await bcrypt.compare(password, user?.password || await dummyHash);

        if (!user?.password || !isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (req.body.linkId) {
            const pending = req.session.oauthLink;
            if (!pending || pending.id !== req.body.linkId ||
                pending.provider !== req.body.provider || pending.expires <= Date.now() || pending.email !== user.email) {
                return res.status(400).json({
                    message: "Use the same email and restart social sign-in to link your account."
                });
            }

            const field = pending.provider === "github" ? "githubId" : "googleId";
            const result = await User.updateOne(
                { _id: user._id, email: pending.email, provider: "local", [field]: null },
                { $set: { [field]: pending.subject } }
            );
            if (!result.modifiedCount) {
                return res.status(409).json({ message: "Account already linked. Try signing in again." });
            }
        }
        delete req.session.oauthLink;
        generateToken(res, user);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar
            }
        });

    } catch (error) {
        console.error("Authentication failed", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// Logout user
export const logout = async (req, res) => {
    const token = req.cookies.token;
    const session = await verifySession(token);
    if (session.user) await Revocation.updateOne(
        {_id:fingerprint(token)}, {$set:{expiresAt:new Date(session.expiresAt)}}, {upsert:true}
    );
    req.session.destroy(() => {});
    res.clearCookie("oauth.sid");
    req.app.locals.workspaceSockets?.logout(req.cookies.token);
    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax"
    });

    return res.status(200).json({
        success: true,
        message: "Logout successful"
    });
};


// Get current logged-in user
export const getMe = (req, res) => {
    return res.status(200).json({
        success: true,
        user: req.user
    });
};