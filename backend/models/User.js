import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            minlength: 8,
            select: false
        },

        avatar: {
            type: String,
            default: ""
        },

        provider: {
            type: String,
            enum: ["local", "google", "github"],
            default: "local"
        },

        googleId: {
            type: String
        },

        githubId: {
            type: String
        },

        bio: {
            type: String,
            default: ""
        },

        resetPasswordToken: {
            type: String,
            select: false
        },

        resetPasswordExpires: {
            type: Date,
            select: false
        }
    },
    {
        timestamps: true
    }
);

const User = mongoose.model("User", userSchema);

export default User;