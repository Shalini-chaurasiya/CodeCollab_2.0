import generateToken from "../utils/generateToken.js";

export const googleCallback = (req, res) => {
    try {
        const user = req.user;

        if (!user) {
            return res.redirect(
                `${process.env.CLIENT_URL}/login?error=oauth_failed`
            );
        }

        // Generate our existing JWT cookie
        generateToken(res, user._id);

        // Redirect to frontend dashboard
        return res.redirect(
            `${process.env.CLIENT_URL}/dashboard`
        );

    } catch (error) {
        console.error("Google OAuth error:", error);

        return res.redirect(
            `${process.env.CLIENT_URL}/login?error=oauth_failed`
        );
    }
};