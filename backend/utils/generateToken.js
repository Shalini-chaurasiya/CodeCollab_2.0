import {randomUUID} from "node:crypto";
import jwt from "jsonwebtoken";

const generateToken = (res, user, authenticatedAt = Date.now()) => {
    const token = jwt.sign(
        { id: user._id, version: user.sessionVersion ?? 0, authTime: Math.floor(authenticatedAt/1000) },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256", jwtid: randomUUID(), expiresIn: "7d"
        }
    );

    res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return token;
};

export default generateToken;