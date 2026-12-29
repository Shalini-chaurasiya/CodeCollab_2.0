import { mailConfigured } from "../config/mail.js";
import express from "express";
import { rateLimit } from "express-rate-limit";

import {
    forgotPassword,
    resetPassword
} from "../controllers/passwordController.js";

const router = express.Router();


// Forgot password rate limiter
const forgotPasswordLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {
        success: false,
        message:
            "Too many password reset requests. Try again later."
    }
});


// Reset password rate limiter
const resetPasswordLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {
        success: false,
        message:
            "Too many reset attempts. Try again later."
    }
});


router.post(
    "/forgot-password",
    (req, res, next) => {
        if (!mailConfigured) {
            return res.status(503).json({
                success: false,
                message: "Password reset email is not configured. Please contact support."
            });
        }
        next();
    },
    forgotPasswordLimiter,
    forgotPassword
);


router.post(
    "/reset-password/:token",
    resetPasswordLimiter,
    resetPassword
);


export default router;