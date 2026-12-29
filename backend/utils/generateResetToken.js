import crypto from "node:crypto";

const generateResetToken = () => {

    // Generate a random token
    const resetToken = crypto
        .randomBytes(32)
        .toString("hex");

    // Hash the token before storing in MongoDB
    const hashedToken = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    const expiresIn = Number(
        process.env.RESET_PASSWORD_EXPIRES_IN || 15
    );

    const resetPasswordExpires = new Date(
        Date.now() + expiresIn * 60 * 1000
    );

    return {
        resetToken,
        hashedToken,
        resetPasswordExpires
    };
};

export default generateResetToken;