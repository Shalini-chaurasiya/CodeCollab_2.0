import express from "express";

import {
    register,
    login,
    logout,
    getMe
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", register);

router.post("/login", login);

router.post("/logout", logout);

router.get("/session", (req, res, next) => {
    if (!req.cookies.token) {
        return res.json({ success: true, user: null });
    }

    return authMiddleware(req, res, next);
}, getMe);

router.get("/me", authMiddleware, getMe);

export default router;