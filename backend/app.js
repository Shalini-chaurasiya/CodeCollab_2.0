import express from "express";
import mongoose from "mongoose";
import {protect, validateKeys} from "./config/security.js";
import cookieParser from "cookie-parser";
import session from "express-session";

import passport from "./config/passport.js";


// Import Routes

import accountRoutes from "./routes/accountRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import oauthRoutes from "./routes/oauthRoutes.js";
import passwordRoutes from "./routes/passwordRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import studioRoutes from "./routes/studio.js";
import messageRoutes from "./routes/messageRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";


const app = express();
protect(app);

const metrics = { requests: 0, serverErrors: 0, totalMilliseconds: 0 };
app.get("/api/metrics", (req,res)=>{
    const token=process.env.METRICS_TOKEN;
    if (!token || req.get("authorization") !== "Bearer "+token) return res.sendStatus(404);
    res.set("Cache-Control","no-store").json({...metrics, uptimeSeconds: Math.floor(process.uptime())});
});
app.use((req,res,next)=>{
    const start=performance.now();
    res.once("finish",()=>{
        metrics.requests++;
        if(res.statusCode>=500) metrics.serverErrors++;
        metrics.totalMilliseconds+=Math.round(performance.now()-start);
    });
    next();
});


// Middleware

app.use(express.json({
    limit: "512kb"
}));

app.use(express.urlencoded({
    extended: false, limit:"32kb", parameterLimit:100
}));

app.use(cookieParser());


app.use(validateKeys);


// OAuth Session Configuration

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


// Health Check

app.get("/api/health", (req, res) => {

    const redis = app.locals.redis;
    const mongoReady = mongoose.connection.readyState === 1;
    const healthy = mongoReady && (!redis || redis.ready());
    res.status(healthy ? 200 : 503).json({
        success: healthy,
        mongo: mongoReady ? "ready" : "unavailable",
        redis: !redis ? "disabled" : healthy ? "ready" : "unavailable",
        editor: app.locals.presenceOnly ? "disabled" : "local",
        message: "CodeCollab backend is running"

    });
});


// Secondary nodes only serve presence sockets and health probes.
app.use((req, res, next) => {
    if (app.locals.presenceOnly) return res.status(503).json({ code: "PRESENCE_ONLY" });
    next();
});

// Authentication Routes

app.use("/api/account", accountRoutes);
app.use("/api/auth", authRoutes);

app.use("/api/auth", oauthRoutes);

app.use("/api/auth", passwordRoutes);


// Project Management Routes

app.use("/api/notifications", notificationRoutes);
app.use("/api/projects", projectRoutes);


// File Management Routes

app.use("/api/rooms/:roomId/studio", studioRoutes);
app.use("/api/rooms/:roomId/messages", messageRoutes);
app.use("/api/rooms/:roomId/files", fileRoutes);


// Room Management Routes

app.use("/api/rooms", roomRoutes);


// Never pass a parser exception containing raw submitted code to Express's default logger.
app.use((error, req, res, next) => {
    if (res.headersSent) return next(new Error("Response interrupted"));
    if (!(error.status >= 400 && error.status < 500))
        return res.status(500).json({message:"Internal server error"});
    const oversized = error.status === 413;
    res.status(oversized ? 413 : 400).json({
        message: oversized ? "Request body too large" : "Invalid request body"
    });
});

// Export App

export default app;