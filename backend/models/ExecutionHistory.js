import mongoose from "mongoose";

// Use the same collection and kind as pre-existing studio runs.
const schema = new mongoose.Schema(
    {
        room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        kind: { type: String, default: "run", enum: ["run"], immutable: true },
        shared: { type: Boolean, default: false },
        data: {
            language: String,
            languageName: String,
            name: String,
            author: String,
            status: String,
            statusId: Number,
            output: String,
            error: String,
            stderr: String,
            compileOutput: String,
            runtimeError: String,
            exitCode: Number,
            truncated: Boolean,
            time: Number,
            memory: Number,
            passed: Boolean,
        },
    },
    { timestamps: true, collection: "workspacerecords" },
);
schema.index({ room: 1, kind: 1, user: 1, createdAt: -1 });
schema.index({user:1,kind:1});
export default mongoose.model("ExecutionHistory", schema);
