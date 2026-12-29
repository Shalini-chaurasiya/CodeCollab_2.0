import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";

import passport from "./config/passport.js";

import authRoutes from "./routes/authRoutes.js";
import oauthRoutes from "./routes/oauthRoutes.js";

const app = express();

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

app.use(
    cors({
        origin: process.env.CLIENT_URL,
        credentials: true
    })
);

if (!process.env.SESSION_SECRET?.trim()) {
    throw new Error("Set SESSION_SECRET in backend/.env before starting the server");
}

// Temporary session for OAuth state verification
app.use(
    session({
        name: "oauth.sid",
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,

        cookie: {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 10 * 60 * 1000
        }
    })
);

// Initialize Passport
app.use(passport.initialize());

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CodeCollab backend is running"
    });
});

// Existing authentication routes
app.use("/api/auth", authRoutes);

// OAuth authentication routes
app.use("/api/auth", oauthRoutes);

export default app;