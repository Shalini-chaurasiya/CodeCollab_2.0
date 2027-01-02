import {resetMinutes} from "../utils/generateResetToken.js";
import transporter from "../config/mail.js";

export const sendResetPasswordEmail = async (
    email,
    resetToken
) => {

    const resetURL =
        `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    const expiresIn =
        resetMinutes();

    await transporter.sendMail({

        from: process.env.EMAIL_FROM === "CodeCollab " + process.env.SMTP_USER
            ? { name: "CodeCollab", address: process.env.SMTP_USER }
            : process.env.EMAIL_FROM,

        to: email,

        subject: "Reset your CodeCollab password",

        text: `Reset your CodeCollab password using this link:

${resetURL}

This link expires in ${expiresIn} minutes.

If you did not request a password reset, ignore this email.`,

        html: `
        <div style="
            background:#080b16;
            padding:40px 20px;
            font-family:Arial,sans-serif;
        ">

            <div style="
                max-width:500px;
                margin:auto;
                background:#111525;
                padding:35px;
                border-radius:16px;
                color:#ffffff;
            ">

                <h1 style="color:#a78bfa;">
                    CodeCollab
                </h1>

                <h2>Reset your password</h2>

                <p style="color:#cbd5e1;line-height:1.7;">
                    We received a request to reset your
                    CodeCollab account password.
                </p>

                <p style="color:#cbd5e1;">
                    Click the button below to create
                    a new password.
                </p>

                <a
                    href="${resetURL}"
                    style="
                        display:inline-block;
                        padding:14px 28px;
                        background:#7c3aed;
                        color:#ffffff;
                        text-decoration:none;
                        border-radius:10px;
                        margin:20px 0;
                    "
                >
                    Reset Password
                </a>

                <p style="color:#94a3b8;font-size:14px;">
                    This link expires in ${expiresIn} minutes.
                </p>

                <p style="color:#94a3b8;font-size:14px;">
                    If you did not request this reset,
                    you can safely ignore this email.
                </p>

                <hr style="border:1px solid #25283a;">

                <p style="color:#64748b;font-size:12px;">
                    CodeCollab — Code Together. Build Together.
                </p>

            </div>
        </div>
        `
    });
};