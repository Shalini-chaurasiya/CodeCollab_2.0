import express from "express";

import {
    register,
    login,
    logout,
    getMe
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";

import {rateLimit} from "express-rate-limit";

const router = express.Router();
const throttle = limit => rateLimit({
    limit, windowMs: 60000, standardHeaders: true, legacyHeaders: false,
    message: {message:"Too many requests. Try again in a minute."}
});

router.post("/register", throttle(6), register);

router.post("/login", throttle(10), login);

router.post("/logout", throttle(30), logout);

router.get("/session", (req, res, next) => {
    if (!req.cookies.token) {
        return res.json({ success: true, user: null });
    }

    return authMiddleware(req, res, next);
}, getMe);

router.get("/me", authMiddleware, getMe);

export default router;