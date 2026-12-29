import generateToken from "../utils/generateToken.js";

export const oauthCallback = (req, res) => {
    try {
        const user = req.user;

        if (!user) {
            return res.redirect(
                `${process.env.CLIENT_URL}/login?error=oauth_failed`
            );
        }

        // Generate CodeCollab JWT
        generateToken(res, user._id);

        // Redirect to frontend dashboard
        return res.redirect(
            `${process.env.CLIENT_URL}/dashboard`
        );

    } catch (error) {
        console.error("OAuth callback failed:", error.message);

        return res.redirect(
            `${process.env.CLIENT_URL}/login?error=oauth_failed`
        );
    }
};