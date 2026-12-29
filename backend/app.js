import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";

import passport from "./config/passport.js";

import authRoutes from "./routes/authRoutes.js";
import oauthRoutes from "./routes/oauthRoutes.js";

const app = express();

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


// Initialize Passport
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


// Google and GitHub OAuth routes
app.use("/api/auth", oauthRoutes);


export default app;