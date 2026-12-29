import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true
}));

// Health check route
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CodeCollab backend is running"
    });
});

export default app;