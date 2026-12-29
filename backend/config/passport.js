import passport from "passport";

import {
    Strategy as GoogleStrategy
} from "passport-google-oauth20";

import {
    Strategy as GitHubStrategy
} from "passport-github2";

import User from "../models/User.js";


// ==========================================
// GOOGLE OAUTH STRATEGY
// ==========================================

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: process.env.GOOGLE_CALLBACK_URL,
            state: true
        },

        async (accessToken, refreshToken, profile, done) => {
            try {
                let user = await User.findOne({
                    googleId: profile.id
                });

                // Existing Google user
                if (user) {
                    return done(null, user);
                }

                const email = profile.emails?.[0]?.value
                    ?.trim()
                    .toLowerCase();

                const verified =
                    profile._json?.email_verified === true ||
                    profile._json?.verified_email === true;

                if (!email || !verified) {
                    return done(null, false, {
                        code: "unverified_email"
                    });
                }

                const existingUser = await User.findOne({
                    email
                });

                // Prevent automatic account linking
                if (existingUser) {
                    return done(null, false, {
                        code: "existing_account", link: existingUser.provider === "local" && profile.id
                            ? { email, subject: profile.id } : null
                    });
                }

                // Create new Google user
                user = await User.create({
                    name: profile.displayName || email.split("@")[0],
                    email,
                    googleId: profile.id,
                    avatar: profile.photos?.[0]?.value || "",
                    provider: "google"
                });

                return done(null, user);

            } catch (error) {
                return done(error, null);
            }
        }
    )
);


// ==========================================
// GITHUB OAUTH STRATEGY
// ==========================================

export const githubEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
    process.env.GITHUB_CLIENT_SECRET?.trim() &&
    process.env.GITHUB_CALLBACK_URL?.trim()
);

if (githubEnabled) {
    passport.use(
        new GitHubStrategy(
            {
                clientID: process.env.GITHUB_CLIENT_ID,
                clientSecret: process.env.GITHUB_CLIENT_SECRET,
                callbackURL: process.env.GITHUB_CALLBACK_URL,
                state: true
            },

            async (accessToken, refreshToken, profile, done) => {
                try {
                    // Check existing GitHub user
                    let user = await User.findOne({
                        githubId: profile.id
                    });

                    if (user) {
                        return done(null, user);
                    }

                    // Retrieve GitHub email addresses
                    const response = await fetch(
                        "https://api.github.com/user/emails",
                        {
                            headers: {
                                Authorization: `Bearer ${accessToken}`,
                                Accept: "application/vnd.github+json",
                                "User-Agent": "CodeCollab"
                            }
                        }
                    );

                    if (!response.ok) {
                        return done(null, false, {
                            code: "email_access"
                        });
                    }

                    const emails = await response.json();

                    // Find primary verified email
                    const verifiedEmail = emails.find(
                        (item) => item.primary && item.verified
                    ) || emails.find(
                        (item) => item.verified
                    );

                    if (!verifiedEmail) {
                        return done(null, false, {
                            code: "unverified_email"
                        });
                    }

                    const email = verifiedEmail.email
                        .trim()
                        .toLowerCase();

                    // Check existing account
                    const existingUser = await User.findOne({
                        email
                    });

                    if (existingUser) {
                        return done(null, false, {
                            code: "existing_account", link: existingUser.provider === "local" && profile.id
                            ? { email, subject: profile.id } : null
                        });
                    }

                    // Create new GitHub user
                    user = await User.create({
                        name:
                            profile.displayName ||
                            profile.username ||
                            email.split("@")[0],

                        email,

                        githubId: profile.id,

                        avatar:
                            profile.photos?.[0]?.value ||
                            profile._json?.avatar_url ||
                            "",

                        provider: "github"
                    });

                    return done(null, user);

                } catch (error) {
                    return done(error, null);
                }
            }
        )
    );
}

export default passport;