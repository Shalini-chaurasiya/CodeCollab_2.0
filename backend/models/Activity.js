import mongoose from "mongoose";
const id = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema(
    {
        actor: { type: id, ref: "User", required: true },
        category: String,
        description: String,
        room: id,
        project: id,
        resourceName: String,
        key: String,
        removeAt: Date,
    },
    { timestamps: true },
);
schema.index({ room: 1, _id: -1 });
schema.index({ project: 1, _id: -1 });
schema.index({ actor: 1, _id: -1 });
schema.index({ actor: 1, createdAt: -1 });
schema.index({ key: 1 }, { unique: true });
schema.index({ removeAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.model("Activity", schema);
