import "dotenv/config";
import http from "http";
import app from "./app.js";
import connectDB from "./config/db.js";

const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

await connectDB();
console.log("MongoDB connected");

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
