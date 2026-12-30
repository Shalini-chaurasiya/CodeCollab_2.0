import * as Y from "yjs";
import { randomUUID } from "node:crypto";
import Room from "../models/Room.js";
import File from "../models/File.js";
import { checkSession } from "../middleware/socketAuthMiddleware.js";

const channel = (id) => "workspace:" + id;
const validId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
const fail = (code) => ({ success: false, code });
const maxText = 65536;

// Serialize opens and edits per file. MongoDB revision checks also guard REST writes.
export default function editorSockets(io) {
    const tasks = new Map();
    function serialize(id, task) {
        const previous = tasks.get(id) || Promise.resolve();
        const current = previous.catch(() => {}).then(task);
        tasks.set(id, current);
        return current.finally(() => {
            if (tasks.get(id) === current) tasks.delete(id);
        });
    }

    function register(socket) {
        let lastCursor = 0;
        // Only deliver live traffic to authorized peers viewing this document.
        function peers(file, event, data) {
            for (const id of io.sockets.adapter.rooms.get(channel(file.roomId)) || []) {
                const peer = io.sockets.sockets.get(id);
                const editing = peer?.data.editing;
                if (
                    peer &&
                    peer !== socket &&
                    editing?.fileId === file.fileId &&
                    editing.roomId === file.roomId &&
                    editing.epoch === file.epoch
                ) {
                    peer.emit(event, data);
                }
            }
        }
        function clear() {
            const current = socket.data.editing;
            if (!current) return;
            delete socket.data.editing;
            peers(current, "editor:cursor", { ...current, peer: socket.id, clear: true });
        }
        socket.on("disconnecting", clear);
        socket.on("editor:close", (payload) => {
            if (payload?.fileId === socket.data.editing?.fileId) clear();
        });

        socket.on("editor:cursor", (payload) => {
            const state = socket.data.editing;
            if (
                !state ||
                socket.data.roomId !== state.roomId ||
                Date.now() >= socket.data.expiresAt ||
                payload?.fileId !== state.fileId ||
                Date.now() - lastCursor < 45
            )
                return;
            const { anchor, head } = payload;
            if (![anchor, head].every((n) => Number.isInteger(n) && n >= 0 && n <= maxText)) return;
            lastCursor = Date.now();
            const { id, name } = socket.data.user;
            peers(state, "editor:cursor", {
                ...state,
                peer: socket.id,
                userId: id,
                name,
                anchor,
                head,
            });
        });

        for (const action of ["open", "update"]) {
            socket.on("editor:" + action, (payload, ack) => {
                if (typeof ack !== "function") return;
                const { roomId, fileId, epoch, update } = payload || {};
                if (!validId(roomId) || !validId(fileId) || socket.data.roomId !== roomId)
                    return ack(fail("DENIED"));
                if (
                    action === "update" &&
                    (!Buffer.isBuffer(update) ||
                        !update.length ||
                        update.length > 131072 ||
                        typeof epoch !== "string" ||
                        epoch.length !== 36)
                )
                    return ack(fail("INVALID"));
                serialize(fileId, async () => {
                    const active = () =>
                        socket.connected &&
                        socket.data.roomId === roomId &&
                        socket.data.expiresAt > Date.now();
                    if (!active() || !(await checkSession(socket))) return fail("DENIED");
                    const user = socket.data.user.id;
                    const authorized = await Room.exists({
                        _id: roomId,
                        status: "active",
                        $or: [{ host: user }, { participants: user }],
                    });
                    if (!authorized || !active()) return fail("DENIED");
                    const file = await File.findOne({
                        _id: fileId,
                        roomId,
                        kind: { $ne: "folder" },
                    }).select("content revision +yState +yEpoch");
                    if (!file || !active()) return fail("MISSING");
                    const doc = new Y.Doc();
                    try {
                        const text = doc.getText("code");
                        if (file.yState) Y.applyUpdate(doc, new Uint8Array(file.yState));
                        else text.insert(0, file.content.replace(/\r\n?/g, "\n"));
                        const filter = { _id: fileId, roomId, revision: file.revision };
                        if (action === "open") {
                            const state = Buffer.from(Y.encodeStateAsUpdate(doc));
                            const key = file.yEpoch || randomUUID();
                            if (!file.yState) {
                                const created = await File.updateOne(
                                    { ...filter, yState: { $exists: false } },
                                    { $set: { yState: state, yEpoch: key } },
                                );
                                if (!created.matchedCount) return fail("CONFLICT");
                            }
                            if (!active()) return fail("DENIED");
                            clear();
                            socket.data.editing = { roomId, fileId, epoch: key };
                            return { success: true, state, epoch: key, revision: file.revision };
                        }
                        if (epoch !== file.yEpoch) return fail("CONFLICT");
                        let delta;
                        doc.on("update", (change) => {
                            delta = change;
                        });
                        try {
                            Y.applyUpdate(doc, update);
                        } catch {
                            return fail("INVALID");
                        }
                        if (
                            doc.store.pendingStructs ||
                            doc.store.pendingDs ||
                            doc.share.size !== 1 ||
                            text
                                .toDelta()
                                .some((op) => typeof op.insert !== "string" || op.attributes)
                        )
                            return fail("INVALID");
                        if (!delta) return { success: true, revision: file.revision };
                        const content = text.toString();
                        const state = Buffer.from(Y.encodeStateAsUpdate(doc));
                        if (Buffer.byteLength(content) > maxText || state.length > 2048000)
                            return fail("LIMIT");
                        if (!active()) return fail("DENIED");
                        const result = await File.updateOne(
                            { ...filter, yEpoch: epoch },
                            {
                                $set: { content, yState: state, updatedBy: user },
                                $inc: { revision: 1 },
                            },
                        );
                        if (!result.matchedCount) return fail("CONFLICT");
                        const revision = file.revision + 1;
                        peers({ roomId, fileId, epoch }, "editor:update", {
                            roomId,
                            fileId,
                            epoch,
                            revision,
                            update: Buffer.from(delta),
                        });
                        return { success: true, revision };
                    } finally {
                        doc.destroy();
                    }
                })
                    .then(ack)
                    .catch(() => ack(fail("UNAVAILABLE")));
            });
        }
    }

    function invalidate(roomId, fileId) {
        io.local.to(channel(roomId)).emit("editor:invalidate", {
            roomId: String(roomId),
            fileId: String(fileId),
        });
    }
    return { register, invalidate, drain: () => Promise.allSettled([...tasks.values()]) };
}
