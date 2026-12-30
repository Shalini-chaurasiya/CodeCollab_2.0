import mongoose from "mongoose";

import File from "../models/File.js";

// Helper: Validate filename

function isValidFilename(name) {
    return (
        typeof name === "string" &&
        name.length <= 100 &&
        /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(name)
    );
}

// Helper: Validate file content

function isValidContent(content) {
    return typeof content === "string" && Buffer.byteLength(content, "utf8") <= 65536;
}

// Helper: Detect programming language

function getFileLanguage(filename) {
    const extension = filename.split(".").pop().toLowerCase();

    const languages = {
        js: "javascript",
        jsx: "javascript",
        ts: "typescript",
        tsx: "typescript",
        py: "python",
        cpp: "cpp",
        hpp: "cpp",
        c: "c",
        h: "c",
        java: "java",
        go: "go",
        rs: "rust",
        html: "html",
        css: "css",
        json: "json",
        md: "markdown",
        txt: "plaintext",
    };

    return languages[extension] || "plaintext";
}

// Helper: Validate file ID and revision

function isValidRevision(revision) {
    return Number.isSafeInteger(revision) && revision >= 0;
}

// Helper: Handle revision conflict or missing file

async function handleFileConflict(res, filter) {
    const existingFile = await File.exists(filter);

    if (!existingFile) {
        return res.status(404).json({
            success: false,
            message: "File not found.",
        });
    }

    return res.status(409).json({
        success: false,
        message: "This file has been modified. Reload it before making further changes.",
    });
}

// Keep root keys compatible with existing files and the unique room index.
function entryKey(parentId, name) {
    return (parentId ? String(parentId).toLowerCase() + "/" : "") + name.toLowerCase();
}

// Serialize hierarchy mutations per room on this standalone MongoDB server.
const pending = new Map();
function treeMutation(handler) {
    return async (req, res) => {
        const key = String(req.room._id);
        const previous = pending.get(key) || Promise.resolve();
        const task = previous.catch(() => {}).then(() => handler(req, res));
        pending.set(key, task);
        try {
            await task;
        } finally {
            if (pending.get(key) === task) pending.delete(key);
        }
    };
}

// CREATE FILE

const createEntry = async (req, res) => {
    const { name, content = "", kind = "file", parentId = null } = req.body || {};

    const roomId = req.room._id;

    if (!isValidFilename(name)) {
        return res.status(400).json({
            success: false,
            message: "Please provide a valid filename.",
        });
    }

    if (!isValidContent(content)) {
        return res.status(400).json({
            success: false,
            message: "File content is invalid or exceeds 64 KB.",
        });
    }

    if (!["file", "folder"].includes(kind) || (kind === "folder" && content !== "")) {
        return res
            .status(400)
            .json({ success: false, message: "Invalid entry type or folder contents." });
    }
    if (
        parentId !== null &&
        (typeof parentId !== "string" ||
            !mongoose.isObjectIdOrHexString(parentId) ||
            !(await File.exists({ _id: parentId, roomId, kind: "folder" })))
    ) {
        return res
            .status(400)
            .json({ success: false, message: "Select an existing folder in this room." });
    }
    const file = await File.create({
        kind,
        parentId,

        roomId,

        name,

        nameKey: entryKey(parentId, name),

        language: kind === "folder" ? "folder" : getFileLanguage(name),

        content,

        createdBy: req.user._id,

        updatedBy: req.user._id,
    });

    return res.status(201).json({
        success: true,

        message: "File created successfully.",

        data: {
            file,
        },
    });
};

// GET ALL FILES

export const getFiles = async (req, res) => {
    const files = await File.find({
        roomId: req.room._id,
    })
        .select("-nameKey")
        .sort({ createdAt: 1 });

    return res.status(200).json({
        success: true,

        data: {
            files,
        },
    });
};

// GET SINGLE FILE

export const getFileById = async (req, res) => {
    const { fileId } = req.params;

    if (!mongoose.isObjectIdOrHexString(fileId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid file ID.",
        });
    }

    const file = await File.findOne({
        _id: fileId,

        roomId: req.room._id,
    }).select("-nameKey");

    if (!file) {
        return res.status(404).json({
            success: false,
            message: "File not found.",
        });
    }

    return res.status(200).json({
        success: true,

        data: {
            file,
        },
    });
};

// SAVE FILE CONTENT

export const updateFile = async (req, res) => {
    const { fileId } = req.params;

    const { content, revision } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(fileId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid file ID.",
        });
    }

    if (!isValidContent(content)) {
        return res.status(400).json({
            success: false,
            message: "File content is invalid or exceeds 64 KB.",
        });
    }

    if (!isValidRevision(revision)) {
        return res.status(400).json({
            success: false,
            message: "A valid file revision is required.",
        });
    }

    const filter = {
        _id: fileId,

        roomId: req.room._id,
    };

    const file = await File.findOneAndUpdate(
        {
            ...filter,
            kind: { $ne: "folder" },
            revision,
        },

        {
            $unset: { yState: "", yEpoch: "" },
            $set: {
                content,
                updatedBy: req.user._id,
            },

            $inc: {
                revision: 1,
            },
        },

        {
            returnDocument: "after",
            runValidators: true,
        },
    ).select("-nameKey");

    if (!file) {
        return handleFileConflict(res, filter);
    }

    req.app.locals.workspaceSockets?.invalidate(req.room._id, fileId);
    return res.status(200).json({
        success: true,

        message: "File saved successfully.",

        data: {
            file,
        },
    });
};

// RENAME FILE

export const renameFile = async (req, res) => {
    const { fileId } = req.params;

    const { name, revision } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(fileId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid file ID.",
        });
    }

    if (!isValidFilename(name)) {
        return res.status(400).json({
            success: false,
            message: "Please provide a valid filename.",
        });
    }

    if (!isValidRevision(revision)) {
        return res.status(400).json({
            success: false,
            message: "A valid file revision is required.",
        });
    }

    const filter = {
        _id: fileId,

        roomId: req.room._id,
    };

    const entry = await File.findOne(filter).select("parentId kind");
    if (!entry) return handleFileConflict(res, filter);
    const file = await File.findOneAndUpdate(
        {
            ...filter,
            revision,
        },

        {
            $set: {
                name,

                nameKey: entryKey(entry.parentId, name),

                language: entry.kind === "folder" ? "folder" : getFileLanguage(name),

                updatedBy: req.user._id,
            },

            $inc: {
                revision: 1,
            },
        },

        {
            returnDocument: "after",
            runValidators: true,
        },
    ).select("-nameKey");

    if (!file) {
        return handleFileConflict(res, filter);
    }

    return res.status(200).json({
        success: true,

        message: "File renamed successfully.",

        data: {
            file,
        },
    });
};

// DELETE FILE

const deleteEntry = async (req, res) => {
    const { fileId } = req.params;

    const { revision } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(fileId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid file ID.",
        });
    }

    if (!isValidRevision(revision)) {
        return res.status(400).json({
            success: false,
            message: "A valid file revision is required.",
        });
    }

    const filter = {
        _id: fileId,

        roomId: req.room._id,
    };

    if (await File.exists({ parentId: fileId, roomId: req.room._id })) {
        return res
            .status(409)
            .json({ success: false, message: "Empty this folder before deleting it." });
    }
    const file = await File.findOneAndDelete({
        ...filter,

        revision,
    });

    if (!file) {
        return handleFileConflict(res, filter);
    }

    req.app.locals.workspaceSockets?.invalidate(req.room._id, fileId);
    return res.status(200).json({
        success: true,

        message: "File deleted successfully.",
    });
};
export const createFile = treeMutation(createEntry);
export const deleteFile = treeMutation(deleteEntry);
