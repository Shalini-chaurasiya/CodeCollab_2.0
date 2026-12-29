import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";

import passport from "./config/passport.js";

import authRoutes from "./routes/authRoutes.js";
import oauthRoutes from "./routes/oauthRoutes.js";
import passwordRoutes from "./routes/passwordRoutes.js";

const app = express();


// ==========================================
// MIDDLEWARE
// ==========================================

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


// ==========================================
// OAUTH SESSION CONFIGURATION
// ==========================================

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


// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CodeCollab backend is running"
    });
});


// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// Email and password authentication
app.use("/api/auth", authRoutes);


// Google and GitHub OAuth authentication
app.use("/api/auth", oauthRoutes);


// Forgot password and reset password
app.use("/api/auth", passwordRoutes);


export default app;