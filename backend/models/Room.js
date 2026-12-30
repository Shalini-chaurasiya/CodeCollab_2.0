import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },

        roomCode: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            select: false
        },

        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        host: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        language: {
            type: String,
            required: true
        },

        visibility: {
            type: String,
            enum: ["public", "private", "restricted"],
            default: "private"
        },

        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        joinRequests: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        videoEnabled: {
            type: Boolean,
            default: true
        },

        status: {
            type: String,
            enum: ["active", "ended"],
            default: "active"
        },

        endedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

roomSchema.index({ host: 1, status: 1 });
roomSchema.index({ participants: 1, updatedAt: -1 });
roomSchema.index({ visibility: 1, status: 1 });

const Room = mongoose.model("Room", roomSchema);

export default Room;