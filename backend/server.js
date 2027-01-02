import "dotenv/config";
import {validateProduction} from "./config/security.js";
import attachSockets from "./sockets/index.js";
import http from "http";
import mongoose from "mongoose";
import { connectRedis } from "./config/redis.js";

import app from "./app.js";
import connectDB from "./config/db.js";


// Import Models

import Room from "./models/Room.js";
import Message, { ChatRead } from "./models/Message.js";
import File from "./models/File.js";


// Create HTTP Server

const server = http.createServer(app);

const PORT = process.env.PORT || 5000;


// Start Server

const startServer = async () => {

    try {

        validateProduction(process.env);
        if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "your_actual_generated_secret") {
            if (process.env.NODE_ENV === "production") throw new Error("Configure a private JWT_SECRET before starting production.");
            console.warn("JWT_SECRET is missing or a placeholder. Set a private signing key before sharing this server.");
        }

        // Connect MongoDB

        await connectDB();


        // Initialize Room Model and Indexes

        await Room.init();

        console.log("Room model initialized successfully");


        // Initialize File Model and Indexes

        await Promise.all([File.init(), Message.init(), ChatRead.init()]);

        console.log("File model initialized successfully");


        if (!["true", "false", undefined].includes(process.env.PRESENCE_ONLY))
            throw new Error("Invalid PRESENCE_ONLY");
        const redis = await connectRedis();
        const presenceOnly = process.env.PRESENCE_ONLY === "true";
        app.locals.redis = redis;
        app.locals.presenceOnly = presenceOnly;
        const io = attachSockets(server, app, redis, presenceOnly);
        await redis?.waitForSubscriptions();

        let stopping = false;
        async function shutdown() {
            if (stopping) return;
            stopping = true;
            const limit = setTimeout(() => process.exit(1), 15000);
            try {
                await io.close();
                await app.locals.workspaceSockets.drain();
                await redis?.close();
                await mongoose.disconnect();
                clearTimeout(limit);
            } catch {
                console.error("Backend shutdown failed");
                process.exitCode = 1;
            }
        }
        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);

        // Start HTTP Server

        server.listen(PORT, process.env.BIND_HOST, () => {

            console.log(`Server running on port ${PORT}`);

        });

    } catch {
        console.error("Server startup failed. Check database, Redis and authentication configuration.");

        process.exit(1);
    }
};


// Handle Server Errors

server.on("error", (error) => {

    console.error("HTTP server error:", error.name);

    process.exit(1);
});


// Initialize Server

startServer();