import crypto from "node:crypto";
import bcrypt from "bcryptjs";

import User from "../models/User.js";

import generateResetToken from "../utils/generateResetToken.js";

import {
    sendResetPasswordEmail
} from "../services/emailService.js";


// ==========================================
// FORGOT PASSWORD
// ==========================================

export const forgotPassword = async (req, res) => {

    const successMessage = {
        success: true,
        message:
            "If an eligible account exists, a password reset link will be sent to your email."
    };

    try {

        const { email } = req.body ?? {};

        if (
            typeof email !== "string" ||
            !email.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const normalizedEmail =
            email.trim().toLowerCase();



        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        // Do not reveal whether an account exists
        // or whether it uses social authentication.

        if (!user || !user.password) {
            return res.status(200).json(successMessage);
        }

        const {
            resetToken,
            hashedToken,
            resetPasswordExpires
        } = generateResetToken();

        await User.updateOne(
            { _id: user._id },
            {
                $set: {
                    resetPasswordToken: hashedToken,
                    resetPasswordExpires
                }
            }
        );

        try {

            await sendResetPasswordEmail(
                user.email,
                resetToken
            );

        } catch (error) {

            // Remove only the token belonging
            // to this failed email request.

            await User.updateOne(
                {
                    _id: user._id,
                    resetPasswordToken: hashedToken
                },
                {
                    $unset: {
                        resetPasswordToken: "",
                        resetPasswordExpires: ""
                    }
                }
            );

            console.error(
                "Password reset email failed:",
                error.code || error.name
            );
        }

        return res.status(200).json(successMessage);

    } catch (error) {

        console.error(
            "Forgot password error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to process request"
        });
    }
};


// ==========================================
// RESET PASSWORD
// ==========================================

export const resetPassword = async (req, res) => {

    try {

        const { token } = req.params;
        const { password } = req.body ?? {};

        if (
            typeof password !== "string" ||
            password.length < 8
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Password must be at least 8 characters"
            });
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Password must not exceed 72 bytes"
            });
        }

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/.test(token)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid password reset token"
            });
        }

        // Hash the received token
        const hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const user = await User.findOne({
            resetPasswordToken: hashedToken,

            resetPasswordExpires: {
                $gt: new Date()
            }
        }).select("+password");

        if (!user || !user.password) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired reset token"
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(
            password,
            12
        );

        // Atomically update the password and consume
        // the token to prevent multiple uses.

        const updatedUser = await User.findOneAndUpdate(
            {
                _id: user._id,

                resetPasswordToken: hashedToken,

                resetPasswordExpires: {
                    $gt: new Date()
                }
            },

            {
                $inc: { sessionVersion: 1 },
                $set: {
                    password: hashedPassword
                },

                $unset: {
                    resetPasswordToken: "",
                    resetPasswordExpires: ""
                }
            },

            {
                returnDocument: "after"
            }
        );

        if (!updatedUser) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired reset token"
            });
        }

        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        return res.status(200).json({
            success: true,
            message: "Password reset successfully"
        });

    } catch (error) {

        console.error(
            "Reset password error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to reset password"
        });
    }
};