import { createHash, randomUUID } from "node:crypto";
import File from "../models/File.js";

const limit = (key, fallback, min, max) => {
    const value = Number(process.env[key]);
    return Number.isSafeInteger(value) && value >= min ? Math.min(value, max) : fallback;
};
export const interval = () => limit("HISTORY_INTERVAL_SECONDS", 30, 1, 86400) * 1000;
const hash = (text) => createHash("sha256").update(text).digest("hex");
export function requireVersion(ok, message, status = 400) {
    if (!ok) throw Object.assign(new Error(message), { historyStatus: status });
}
function measure(content) {
    requireVersion(
        typeof content === "string" && Buffer.byteLength(content) <= 65536,
        "Invalid snapshot size.",
    );
    return { hash: hash(content), size: Buffer.byteLength(content) };
}
export function entries(file) {
    const contents = new Map();
    return (file.versions || []).map((row, index) => {
        const content = row.content ?? contents.get(row.hash);
        const meta = measure(content);
        requireVersion(!row.hash || row.hash === meta.hash, "History integrity check failed.", 409);
        contents.set(meta.hash, content);
        return {
            type: "automatic",
            name: "Automatic save",
            ...row,
            ...meta,
            content,
            id: row.id || "legacy-" + row.revision + "-" + index,
        };
    });
}
export function snapshot(file, details = {}) {
    return {
        id: randomUUID(),
        at: new Date(),
        revision: file.revision,
        content: file.content,
        ...measure(file.content),
        type: "automatic",
        name: "Automatic save",
        ...details,
    };
}
export function pack(rows, restore = false) {
    const count = limit("HISTORY_MAX_VERSIONS", 50, 4, 120);
    const budget = limit("HISTORY_MAX_BYTES", 3145728, 131072, 8388608);
    const seen = new Set();
    let bytes = 0;
    const kept = [];
    for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        if (!seen.has(row.hash)) bytes += row.size;
        // Reserve two metadata slots and one full file for a protected restore.
        if (kept.length >= count - (restore ? 0 : 2) || bytes > budget - (restore ? 0 : 65536)) {
            requireVersion(
                !restore,
                "Restore would exceed history limits. Increase history capacity first.",
                409,
            );
            break;
        }
        seen.add(row.hash);
        kept.unshift(row);
    }
    seen.clear();
    return kept.map((row) => {
        const copy = { ...row };
        if (seen.has(row.hash)) delete copy.content;
        seen.add(row.hash);
        return copy;
    });
}
export function automatic(file) {
    const rows = entries(file);
    const row = snapshot(file);
    if (rows.at(-1)?.hash === row.hash) return null;
    return pack([...rows, row]);
}
export const historyFilter = (file) => ({
    _id: file._id,
    roomId: file.roomId,
    revision: file.revision,
    historySeq: file.historySeq ?? { $exists: false },
    kind: { $ne: "folder" },
});
export function readFile(roomId, fileId) {
    return File.findOne({ _id: fileId, roomId, kind: { $ne: "folder" } })
        .select("roomId name content revision +versions +historySeq")
        .lean();
}
export async function capture(roomId, fileId) {
    const file = await readFile(roomId, fileId);
    if (!file) return;
    const versions = automatic(file);
    if (!versions) return;
    const result = await File.updateOne(
        historyFilter(file),
        { $set: { versions }, $inc: { historySeq: 1 } },
        { timestamps: false },
    );
    return result.matchedCount;
}
