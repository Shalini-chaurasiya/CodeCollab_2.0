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

        trashRoot: { type: mongoose.Schema.Types.ObjectId, default: null },
        deletedAt: Date,
        versions: {
            type: [{ _id: false, content: String, revision: Number, at: Date }],
            select: false,
        },
        checkpointAt: { type: Date, select: false },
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

fileSchema.index({ roomId: 1, trashRoot: 1 });
fileSchema.pre(
    ["find", "findOne", "findOneAndUpdate", "updateOne", "updateMany", "countDocuments"],
    function () {
        if (!Object.hasOwn(this.getFilter(), "trashRoot")) this.where({ trashRoot: null });
    },
);

export function checkpoint(file) {
    return {
        versions: {
            $each: [{ content: file.content, revision: file.revision, at: new Date() }],
            $slice: -20,
        },
    };
}

const File = mongoose.model("File", fileSchema);

export default File;
