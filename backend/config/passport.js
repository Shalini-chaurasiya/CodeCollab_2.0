import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/User.js";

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
                // Find an existing Google account
                let user = await User.findOne({
                    googleId: profile.id
                });

                if (user) {
                    return done(null, user);
                }

                // Extract verified Google email
                const email = profile.emails?.[0]?.value
                    ?.trim()
                    .toLowerCase();

                const verified =
                    profile.emails?.[0]?.verified === true ||
                    profile._json?.email_verified === true ||
                    profile._json?.verified_email === true;

                if (!email || !verified) {
                    return done(null, false, {
                        code: "unverified_email"
                    });
                }

                // Check whether email is already registered
                const existingUser = await User.findOne({
                    email
                });

                if (existingUser) {
                    return done(null, false, {
                        code: "existing_account",
                        link: existingUser.provider === "local" && !existingUser.googleId && profile.id
                            ? { email, googleId: profile.id } : null
                    });
                }

                // Create a new Google user
                user = await User.create({
                    name: profile.displayName || email.split("@")[0],
                    email: email,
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

export default passport;