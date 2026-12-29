import { randomUUID } from "node:crypto";
import express from "express";
import passport from "../config/passport.js";

import {
    googleCallback
} from "../controllers/oauthController.js";

const router = express.Router();

// Redirect user to Google
router.get(
    "/google",
    passport.authenticate("google", {
        scope: ["profile", "email"],
        session: false
    })
);

// Google callback
router.get(
    "/google/callback",
    (req, res, next) => {
        passport.authenticate(
            "google",
            { session: false },

            (error, user, info, status) => {
                if (error || !user) {
                    const login = process.env.CLIENT_URL + "/login";
                    if (!error && info?.code === "existing_account" && info.link) {
                        const id = randomUUID();
                        req.session.googleLink = {
                            ...info.link, id, expires: Date.now() + 600000
                        };
                        return res.redirect(login + "?linkGoogle=" + id);
                    }

                    let reason = "oauth_failed";
                    if (error) {
                        console.error("Google OAuth:", error.name, error.oauthError?.code);
                    } else if (req.query.error === "access_denied") {
                        reason = "oauth_cancelled";
                    } else if (status === 403) {
                        reason = "oauth_expired";
                    } else if (["unverified_email", "existing_account"].includes(info?.code)) {
                        reason = info.code;
                    }
                    return res.redirect(login + "?error=" + reason);
                }

                req.user = user;

                return googleCallback(req, res);
            }
        )(req, res, next);
    }
);

export default router;