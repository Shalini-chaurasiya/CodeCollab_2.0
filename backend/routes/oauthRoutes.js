import { randomUUID } from "node:crypto";
import express from "express";

import passport, { githubEnabled } from "../config/passport.js";

import {
    oauthCallback
} from "../controllers/oauthController.js";

const router = express.Router();

if (!githubEnabled) {
    router.get(["/github", "/github/callback"], (req, res) => {
        res.redirect(process.env.CLIENT_URL + "/login?error=github_unavailable");
    });
}


// ==========================================
// COMMON CALLBACK HANDLER
// ==========================================

const handleOAuthCallback = (provider) => {
    return (req, res, next) => {

        passport.authenticate(
            provider,
            {
                session: false
            },

            (error, user, info, status) => {
                if (error || !user) {
                    const login = process.env.CLIENT_URL + "/login?provider=" + provider;
                    if (!error && info?.code === "existing_account" && info.link) {
                        const id = randomUUID();
                        req.session.oauthLink = {
                            ...info.link, provider, id, expires: Date.now() + 600000
                        };
                        return res.redirect(login + "&linkId=" + id);
                    }

                    let reason = "oauth_failed";
                    if (error) {
                        console.error(provider, "OAuth failure", error.name, error.oauthError?.code);
                        if (error.name === "TokenError" || error.oauthError) reason = "oauth_exchange";
                    } else if (req.query.error === "access_denied") {
                        reason = "oauth_cancelled";
                    } else if (status === 403) {
                        reason = "oauth_expired";
                    } else if (["existing_account", "email_access", "unverified_email"].includes(info?.code)) {
                        reason = info.code;
                    }
                    return res.redirect(login + "&error=" + reason);
                }

                delete req.session.oauthLink;
                req.user = user;

                return oauthCallback(req, res);
            }

        )(req, res, next);
    };
};


// ==========================================
// GOOGLE ROUTES
// ==========================================

router.get(
    "/google",

    passport.authenticate("google", {
        scope: ["profile", "email"],
        session: false
    })
);

router.get(
    "/google/callback",

    handleOAuthCallback("google")
);


// ==========================================
// GITHUB ROUTES
// ==========================================

router.get(
    "/github",

    passport.authenticate("github", {
        scope: ["user:email"],
        session: false
    })
);

router.get(
    "/github/callback",

    handleOAuthCallback("github")
);


export default router;