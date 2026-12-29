import nodemailer from "nodemailer";

const { SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM, CLIENT_URL } = process.env;
const password = SMTP_HOST === "smtp.gmail.com"
    ? SMTP_PASS?.replace(/\s/g, "")
    : SMTP_PASS;
const port = Number(process.env.SMTP_PORT || 587);
export const mailConfigured = Boolean(
    SMTP_HOST?.trim() && EMAIL_FROM?.trim() && CLIENT_URL &&
    Number.isInteger(port) && port > 0 && port <= 65535 &&
    Boolean(SMTP_USER) === Boolean(password)
);

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,

    port,

    secure: port === 465,

    auth: SMTP_USER ? { user: SMTP_USER, pass: password } : undefined,

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
});

export default transporter;