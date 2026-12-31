import mongoose from "mongoose";

// Embedded in File so checkpoints and a new document generation commit together.
// The first occurrence of each hash owns its bytes. Subsequent events reference it.
export default new mongoose.Schema(
    {
        id: String,
        revision: Number,
        at: Date,
        hash: String,
        size: Number,
        content: String,
        name: String,
        description: String,
        type: { type: String, enum: ["automatic", "manual"] },
        creator: mongoose.Schema.Types.ObjectId,
        creatorName: String,
        restoredFrom: String,
    },
    { _id: false, id: false },
);
