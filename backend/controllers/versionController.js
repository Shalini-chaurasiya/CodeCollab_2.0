import {activity} from "../services/activityService.js";
import mongoose from "mongoose";
import * as Y from "yjs";
import { randomUUID } from "node:crypto";
import File from "../models/File.js";
import Project from "../models/Project.js";
import {
    entries,
    readFile,
    snapshot,
    pack,
    historyFilter,
    requireVersion as check,
} from "../services/versionService.js";

const send = (res, data) => res.json({ success: true, data });
const identify = (req) => ({
    type: "manual",
    creator: req.user._id,
    creatorName: req.user.name?.slice(0, 100),
});
export async function loadHistory(req, res, next) {
    const { room, user } = req;
    check(mongoose.isObjectIdOrHexString(req.params.fileId), "Invalid file.");
    const manager = room.host.equals(user._id) || room.coHosts.includes(user._id);
    const writable =
        room.status === "active" &&
        !room.viewers.includes(user._id) &&
        (manager || !room.teaching || room.writers.includes(user._id));
    check(!room.blocked.includes(user._id), "Access denied.", 403);
    // An invitation to a room does not grant access to its project's historical code.
    const project = await Project.exists({
        _id: room.projectId,
        $or: [{ owner: user._id }, { members: user._id }],
    });
    check(project, "Project membership is required to access history.", 403);
    if (req.method === "POST") check(writable, "Editing not allowed.", 403);
    const file = await readFile(room._id, req.params.fileId);
    check(file, "File unavailable.", 404);
    if (req.method === "POST")
        check(
            req.body?.revision === file.revision,
            "File changed. Refresh history and compare again.",
            409,
        );
    req.history = { file, rows: entries(file), writable, canRestore: writable && manager };
    res.set("Cache-Control", "no-store");
    next();
}
export function list(req, res) {
    const { file, rows, writable, canRestore } = req.history;
    const { q = "", type = "", page = "1" } = req.query;
    check(
        typeof q === "string" &&
            q.length <= 100 &&
            ["", "automatic", "manual"].includes(type) &&
            typeof page === "string" &&
            /^[1-9]\d?$/.test(page),
        "Invalid history filter.",
    );
    const matches = rows
        .reverse()
        .filter(
            (r) =>
                (!type || r.type === type) &&
                [r.name, r.description, r.creatorName, "r" + r.revision]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.trim().toLowerCase()),
        );
    const offset = (Number(page) - 1) * 10;
    send(res, {
        roomId: file.roomId,
        fileId: file._id,
        versions: matches.slice(offset, offset + 10),
        total: matches.length,
        content: file.content,
        revision: file.revision,
        writable,
        canRestore,
    });
}
async function commit(file, versions, changes = {}, restore = false) {
    const result = await File.updateOne(
        historyFilter(file),
        {
            $set: { versions: pack(versions, restore), ...changes },
            $inc: { historySeq: 1, ...(restore ? { revision: 1 } : {}) },
        },
        { timestamps: restore, runValidators: true },
    );
    check(result.matchedCount, "File or history changed. Refresh and retry.", 409);
}
export async function checkpoint(req, res) {
    const { file, rows } = req.history;
    const { name, description = "" } = req.body;
    check(
        typeof name === "string" &&
            name.trim() &&
            name.length <= 80 &&
            typeof description === "string" &&
            description.length <= 500,
        "Provide a name up to 80 characters and description up to 500.",
    );
    const row = snapshot(file, {
        ...identify(req),
        name: name.trim(),
        description: description.trim(),
    });
    const last = rows.at(-1);
    if (
        last?.hash === row.hash &&
        last.type === "manual" &&
        !last.restoredFrom &&
        String(last.creator) === String(row.creator) &&
        last.name === row.name &&
        last.description === row.description
    )
        return send(res, { id: last.id });
    await commit(file, [...rows, row]);
    await activity(req.user._id,"History","Created checkpoint · "+file.name,{room:req.room,key:"checkpoint:"+row.id});
    send(res, { id: row.id });
}
export async function restoreVersion(req, res) {
    const { file, rows, canRestore } = req.history;
    check(canRestore, "Only hosts and co-hosts can restore versions.", 403);
    const target = rows.find((r) => r.id === req.params.versionId);
    check(target, "Version no longer available.", 404);
    const before = snapshot(file, { name: "Before restore" });
    check(before.hash !== target.hash, "This version is already current.", 409);
    const content = target.content;
    const restored = snapshot(
        { ...file, content, revision: file.revision + 1 },
        {
            ...identify(req),
            name: ("Restored · " + target.name).slice(0, 80),
            restoredFrom: target.id,
        },
    );
    const doc = new Y.Doc();
    try {
        doc.getText("code").insert(0, content.replace(/\r\n?/g, "\n"));
        await commit(
            file,
            [...rows, before, restored],
            {
                content,
                yState: Buffer.from(Y.encodeStateAsUpdate(doc)),
                yEpoch: randomUUID(),
                updatedBy: req.user._id,
            },
            true,
        );
    } finally {
        doc.destroy();
    }
    const sockets = req.app.locals.workspaceSockets;
    sockets?.invalidate(file.roomId, file._id);
    sockets?.tree(file.roomId, { action: "Restored", name: file.name, ids: [String(file._id)] });
    await activity(req.user._id,"History","Restored version · "+file.name,{room:req.room,key:"restore:"+restored.id});
    send(res, { revision: restored.revision, id: restored.id });
}
