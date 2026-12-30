import mongoose from "mongoose";

import File, { checkpoint } from "../models/File.js";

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

    changed(req, "Created", file);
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

    const prior = await File.findOne({ ...filter, revision })
        .select("content revision")
        .lean();
    if (!prior) return handleFileConflict(res, filter);
    const file = await File.findOneAndUpdate(
        {
            ...filter,
            kind: { $ne: "folder" },
            revision,
        },

        {
            $push: checkpoint(prior),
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

    changed(req, "Saved", file);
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

const renameEntry = async (req, res) => {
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

    changed(req, "Renamed", file);
    return res.status(200).json({
        success: true,

        message: "File renamed successfully.",

        data: {
            file,
        },
    });
};

// Tree operations run in the same per-room queue as creation.
function changed(req, action, file, ids = [file._id]) {
    req.app.locals.workspaceSockets?.tree(req.room._id, {
        action,
        name: file.name,
        ids: ids.map(String),
    });
}
function reject(res, message, status = 409) {
    return res.status(status).json({ success: false, message });
}
function subtree(files, root) {
    const result = [root];
    const children = new Map();
    for (const file of files) {
        const key = String(file.parentId);
        if (!children.has(key)) children.set(key, []);
        children.get(key).push(file);
    }
    for (const node of result) result.push(...(children.get(String(node._id)) || []));
    return result;
}
async function transfer(req, res) {
    const { fileId } = req.params;
    const { parentId, revision, copy = false } = req.body || {};
    const roomId = req.room._id;
    if (
        !mongoose.isObjectIdOrHexString(fileId) ||
        !isValidRevision(revision) ||
        typeof copy !== "boolean" ||
        !(parentId === null || mongoose.isObjectIdOrHexString(parentId))
    )
        return reject(res, "Invalid destination or revision.", 400);
    const files = await File.find({ roomId }).select("name parentId kind revision language").lean();
    const source = files.find((f) => String(f._id) === fileId);
    if (!source || source.revision !== revision)
        return reject(res, "Source changed. Refresh and retry.");
    if (parentId && !files.some((f) => String(f._id) === parentId && f.kind === "folder"))
        return reject(res, "Folder unavailable.", 400);
    const nodes = subtree(files, source);
    if (nodes.some((f) => String(f._id) === parentId))
        return reject(res, "Cannot place a folder inside itself.");
    if (!copy) {
        const file = await File.findOneAndUpdate(
            { roomId, _id: fileId, revision },
            {
                $set: {
                    parentId,
                    nameKey: entryKey(parentId, source.name),
                    updatedBy: req.user._id,
                },
                $inc: { revision: 1 },
            },
            { returnDocument: "after" },
        ).select("-nameKey");
        if (!file) return reject(res, "File changed while moving.");
        changed(req, "Moved", file);
        return res.json({ success: true, data: { file } });
    }
    if (nodes.length > 500) return reject(res, "Copy at most 500 entries at once.", 413);
    let name = source.name;
    const dot = source.kind === "folder" ? -1 : name.lastIndexOf(".");
    const ext = dot > 0 ? name.slice(dot) : "";
    for (
        let i = 1;
        files.some(
            (f) =>
                String(f.parentId ?? null) === String(parentId) &&
                f.name.toLowerCase() === name.toLowerCase(),
        );
        i++
    ) {
        const suffix = "-copy" + (i === 1 ? "" : i) + ext;
        if (suffix.length >= 100) return reject(res, "Rename this file before copying.");
        name =
            source.name.slice(0, Math.min(source.name.length - ext.length, 100 - suffix.length)) +
            suffix;
    }
    const ids = new Map(nodes.map((n) => [String(n._id), new mongoose.Types.ObjectId()]));
    const originals = await File.find({ roomId, _id: { $in: nodes.map((n) => n._id) } })
        .select("content")
        .lean();
    const contents = new Map(originals.map((f) => [String(f._id), f.content]));
    const copies = nodes.map((node, i) => {
        const parent = i ? ids.get(String(node.parentId)) : parentId;
        const filename = i ? node.name : name;
        return {
            _id: ids.get(String(node._id)),
            roomId,
            parentId: parent,
            name: filename,
            nameKey: entryKey(parent, filename),
            kind: node.kind,
            language: node.language,
            content: contents.get(String(node._id)),
            createdBy: req.user._id,
            updatedBy: req.user._id,
        };
    });
    try {
        await File.insertMany(copies);
    } catch (error) {
        await File.deleteMany({ roomId, _id: { $in: copies.map((f) => f._id) } });
        throw error;
    }
    changed(
        req,
        "Copied",
        copies[0],
        copies.map((f) => f._id),
    );
    return res.status(201).json({
        success: true,
        data: {
            file: {
                ...(await File.findById(copies[0]._id).select("-nameKey").lean()),
                copied: copies.map((f) => String(f._id)),
            },
        },
    });
}

async function trash(req, res) {
    const { fileId } = req.params;
    const { revision, recursive } = req.body || {};
    const roomId = req.room._id;
    if (!mongoose.isObjectIdOrHexString(fileId) || !isValidRevision(revision))
        return reject(res, "Invalid file or revision.", 400);
    const files = await File.find({ roomId }).select("name parentId kind revision").lean();
    const root = files.find((f) => String(f._id) === fileId);
    if (!root) return reject(res, "Entry not found.", 404);
    const nodes = subtree(files, root);
    if (nodes.length > 1 && recursive !== true)
        return reject(res, "Confirm deletion of the entire folder.");
    if (req.body.expected !== undefined) {
        const expected = req.body.expected;
        if (
            !Array.isArray(expected) ||
            expected.length !== nodes.length ||
            nodes.some((node) => node.revision !== 0 || !expected.includes(String(node._id)))
        )
            return reject(res, "The copied folder has changed. Review it before deleting.");
    }
    const ids = nodes.map((f) => f._id);
    const mark = { trashRoot: root._id, deletedAt: new Date(), updatedBy: req.user._id };
    const removed = await File.updateOne(
        { roomId, _id: fileId, revision },
        {
            $set: { ...mark, nameKey: "trash:" + fileId },
            $inc: { revision: 1 },
        },
    );
    if (!removed.matchedCount) return reject(res, "File changed. Refresh and retry.");
    if (ids.length > 1)
        await File.updateMany(
            { roomId, _id: { $in: ids.slice(1) } },
            { $set: mark, $inc: { revision: 1 } },
        );
    changed(req, "Deleted", root, ids);
    for (const node of nodes)
        if (node.kind !== "folder") req.app.locals.workspaceSockets?.invalidate(roomId, node._id);
    return res.json({ success: true, data: { ids } });
}
export async function getTrash(req, res) {
    const files = await File.find({
        roomId: req.room._id,
        trashRoot: { $ne: null },
        $expr: { $eq: ["$_id", "$trashRoot"] },
    })
        .select("name kind deletedAt parentId revision")
        .sort({ deletedAt: -1 })
        .lean();
    res.json({ success: true, data: { files } });
}
async function restore(req, res) {
    const { fileId } = req.params;
    const roomId = req.room._id;
    if (!mongoose.isObjectIdOrHexString(fileId)) return reject(res, "Invalid entry.", 400);
    const filter = { roomId, trashRoot: fileId };
    const root = await File.findOne({ ...filter, _id: fileId });
    if (!root) return reject(res, "Entry no longer in trash.", 404);
    const parentId =
        root.parentId && (await File.exists({ roomId, _id: root.parentId, kind: "folder" }))
            ? root.parentId
            : null;
    const file = await File.findOneAndUpdate(
        { ...filter, _id: fileId },
        {
            $set: { nameKey: entryKey(parentId, root.name), parentId },
            $unset: { trashRoot: 1, deletedAt: 1 },
            $inc: { revision: 1 },
        },
        { returnDocument: "after" },
    ).select("-nameKey");
    await File.updateMany(filter, {
        $unset: { trashRoot: 1, deletedAt: 1 },
        $inc: { revision: 1 },
    });
    changed(req, "Restored", file);
    res.json({ success: true, data: { file } });
}
export async function getVersions(req, res) {
    if (!mongoose.isObjectIdOrHexString(req.params.fileId))
        return reject(res, "Invalid file.", 400);
    const file = await File.findOne({
        roomId: req.room._id,
        _id: req.params.fileId,
        kind: { $ne: "folder" },
    })
        .select("+versions")
        .lean();
    if (!file) return reject(res, "File unavailable.", 404);
    res.json({
        success: true,
        data: {
            versions: (file.versions || []).reverse(),
            content: file.content,
            revision: file.revision,
        },
    });
}
export const createFile = treeMutation(createEntry);
export const deleteFile = treeMutation(trash);
export const transferFile = treeMutation(transfer);
export const restoreFile = treeMutation(restore);
export const renameFile = treeMutation(renameEntry);
