import "dotenv/config";
import attachSockets from "./sockets/index.js";
import http from "http";

import app from "./app.js";
import connectDB from "./config/db.js";


// Import Models

import Room from "./models/Room.js";
import File from "./models/File.js";


// Create HTTP Server

const server = http.createServer(app);

const PORT = process.env.PORT || 5000;


// Start Server

const startServer = async () => {

    try {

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

        await File.init();

        console.log("File model initialized successfully");


        attachSockets(server, app);

        // Start HTTP Server

        server.listen(PORT, () => {

            console.log(`Server running on port ${PORT}`);

        });

    } catch (error) {

        console.error("Server startup failed:", error.message);

        process.exit(1);
    }
};


// Handle Server Errors

server.on("error", (error) => {

    console.error("HTTP server error:", error.message);

    process.exit(1);
});


// Initialize Server

startServer();