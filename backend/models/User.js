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
            type: String,
            unique: true,
            sparse: true
        },

        githubId: {
            type: String,
            unique: true,
            sparse: true
        },

        bio: {
            type: String,
            default: ""
        },
         
   
        sessionVersion: { type: Number, default: 0 },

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