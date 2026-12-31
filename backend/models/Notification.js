import mongoose from "mongoose";
const { Schema } = mongoose;
const id = Schema.Types.ObjectId;
const options = { timestamps: true };
const notice = new Schema(
    {
        recipient: { type: id, required: true },
        sender: id,
        type: String,
        title: String,
        message: String,
        project: id,
        room: id,
        invitation: id,
        read: { type: Boolean, default: false },
        key: String,
        removeAt: Date,
    },
    options,
);
notice.index({ recipient: 1, _id: -1 });
notice.index({ recipient: 1, read: 1, _id: -1 });
notice.index({ recipient: 1, key: 1 }, { unique: true });
notice.index({ removeAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.model("Notification", notice);
const invite = new Schema(
    {
        sender: { type: id, ref: "User" },
        recipient: { type: id, ref: "User" },
        kind: String,
        resource: id,
        label: String,
        status: { type: String, default: "pending" },
        expiresAt: Date,
        removeAt: Date,
    },
    options,
);
invite.index(
    { recipient: 1, resource: 1, kind: 1 },
    { unique: true, partialFilterExpression: { status: "pending" } },
);
invite.index({ sender: 1, _id: -1 });
invite.index({ recipient: 1, _id: -1 });
invite.index({ removeAt: 1 }, { expireAfterSeconds: 0 });
export const Invitation = mongoose.model("Invitation", invite);
export const Preferences = mongoose.model(
    "NotificationPreferences",
    new Schema({
        _id: id,
        project: Boolean,
        room: Boolean,
        mention: Boolean,
        video: Boolean,
        lecture: Boolean,
        board: Boolean,
        sound: Boolean,
        badge: Boolean,
    }),
);
