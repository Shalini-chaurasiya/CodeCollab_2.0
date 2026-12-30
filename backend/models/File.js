import mongoose from "mongoose";

const fileSchema = new mongoose.Schema(
    {
        roomId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            required: true,
        },

        kind: { type: String, enum: ["file", "folder"], default: "file" },
        parentId: { type: mongoose.Schema.Types.ObjectId, ref: "File", default: null },

        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
        },

        nameKey: {
            type: String,
            required: true,
            maxlength: 125,
        },

        language: {
            type: String,
            required: true,
            default: "plaintext",
        },

        yState: { type: Buffer, select: false },
        yEpoch: { type: String, select: false },

        content: {
            type: String,
            default: "",
            validate: {
                validator: function (value) {
                    return Buffer.byteLength(value, "utf8") <= 65536;
                },
                message: "File content cannot exceed 64 KB.",
            },
        },

        revision: {
            type: Number,
            default: 0,
            min: 0,
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    },
);

// Prevent duplicate filenames within the same directory

fileSchema.index({ roomId: 1, nameKey: 1 }, { unique: true });

const File = mongoose.model("File", fileSchema);

export default File;
