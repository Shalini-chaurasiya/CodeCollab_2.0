import crypto from "node:crypto";

export function resetMinutes() {
    const minutes = Number(process.env.RESET_PASSWORD_EXPIRES_IN);
    return Number.isInteger(minutes) && minutes >= 1 && minutes <= 60 ? minutes : 15;
}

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

    const expiresIn = resetMinutes();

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