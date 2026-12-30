import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";

import passport from "./config/passport.js";

import authRoutes from "./routes/authRoutes.js";
import oauthRoutes from "./routes/oauthRoutes.js";
import passwordRoutes from "./routes/passwordRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";

const app = express();

// Middleware
app.use(express.json());

app.use(express.urlencoded({
    extended: true
}));

app.use(cookieParser());

app.use(
    cors({
        origin: process.env.CLIENT_URL,
        credentials: true
    })
);

// OAuth session configuration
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

app.use(passport.initialize());

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CodeCollab backend is running"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/auth", oauthRoutes);
app.use("/api/auth", passwordRoutes);

// Project routes
app.use("/api/projects", projectRoutes);

export default app;