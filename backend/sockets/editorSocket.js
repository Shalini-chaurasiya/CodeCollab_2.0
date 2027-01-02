import * as Y from "yjs";
import { randomUUID } from "node:crypto";
import {roomAccess} from "../services/roomAccess.js";
import Room from "../models/Room.js";
import { interval, capture, automatic, readFile } from "../services/versionService.js";
import File from "../models/File.js";
import { checkSession } from "../middleware/socketAuthMiddleware.js";

const channel = (id) => "workspace:" + id;
const validId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
const fail = (code) => ({ success: false, code });
const maxText = 65536;

// Serialize opens and edits per file. MongoDB revision checks also guard REST writes.
export default function editorSockets(io) {
    const tasks = new Map();
    // Keep editor activity on the document owner. Never include document bytes.
    const activity = new Map();
    function announce(socket, file, position = {}) {
        const previous = activity.get(socket.id);
        const item = {
            roomId: file.roomId,
            fileId: file.fileId,
            peer: socket.id,
            userId: socket.data.user.id,
            name: socket.data.user.name,
            head: 0,
            line: 1,
            ...position,
        };
        if (!file.fileId && !previous) return;
        if (previous && previous.roomId === item.roomId && previous.fileId === item.fileId &&
            previous.head === item.head && previous.line === item.line && previous.name === item.name) return;
        if (file.fileId) activity.set(socket.id, item);
        else activity.delete(socket.id);
        io.local.to(channel(item.roomId)).emit("editor:activity", item);
    }
    io.sockets.adapter.on("leave-room", (room, sid) => {
        const item = activity.get(sid);
        if (!item || channel(item.roomId) !== room) return;
        activity.delete(sid);
        const client = io.sockets.sockets.get(sid);
        if (client) delete client.data.editing;
        io.local.to(room).emit("editor:activity", { ...item, fileId: null });
    });
    function serialize(id, task) {
        const previous = tasks.get(id) || Promise.resolve();
        const current = previous.catch(() => {}).then(task);
        tasks.set(id, current);
        return current.finally(() => {
            if (tasks.get(id) === current) tasks.delete(id);
        });
    }

    const timers = new Map();
    function schedule(roomId, fileId) {
        if (timers.has(fileId)) return;
        const flush = () => {
            clearTimeout(timers.get(fileId)?.timer);
            timers.delete(fileId);
            return serialize(fileId, () => capture(roomId, fileId));
        };
        const timer = setTimeout(
            () => flush().catch(() => console.warn("History capture failed")),
            interval(),
        );
        timer.unref();
        timers.set(fileId, { timer, flush });
    }

    function register(socket) {
        let lastCursor = 0;
        let timer;
        socket.on("editor:activity", (data, ack) => {
            if (typeof ack !== "function") return;
            const id = socket.data.roomId;
            if (
                !id ||
                data?.roomId !== id ||
                !socket.rooms.has(channel(id)) ||
                socket.data.expiresAt <= Date.now()
            )
                return ack([]);
            ack([...activity.values()].filter((row) => row.roomId === id));
        });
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
            clearTimeout(timer);
            timer = null;
            delete socket.data.editing;
            announce(socket, { roomId: current.roomId, fileId: null });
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
            const line =
                Number.isInteger(payload.line) && payload.line > 0 && payload.line <= maxText + 1
                    ? payload.line
                    : null;
            // Coalesce cursor motion for users viewing other files.
            socket.data.position = { head, line };
            if (!timer)
                timer = setTimeout(() => {
                    timer = null;
                    if (socket.data.editing === state && socket.data.roomId === state.roomId)
                        announce(socket, state, socket.data.position);
                }, 160);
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
                        ...roomAccess(roomId,user,action === "update"),
                        status: "active",
                    });
                    if (!authorized || !active()) return fail("DENIED");
                    const file = await File.findOne({
                        _id: fileId,
                        roomId,
                        kind: { $ne: "folder" },
                    }).select("content revision +yState +yEpoch +historySeq");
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
                            announce(socket, socket.data.editing);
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
                        let baseline;
                        if (file.historySeq == null) {
                            const prior = await readFile(roomId, fileId);
                            if (prior && prior.revision === file.revision)
                                baseline = automatic(prior);
                        }
                        const result = await File.updateOne(
                            {
                                ...filter,
                                yEpoch: epoch,
                                ...(file.historySeq == null
                                    ? { historySeq: { $exists: false } }
                                    : {}),
                            },
                            {
                                $set: {
                                    content,
                                    yState: state,
                                    updatedBy: user,
                                    ...(baseline ? { versions: baseline } : {}),
                                },
                                $inc: {
                                    revision: 1,
                                    ...(file.historySeq == null ? { historySeq: 1 } : {}),
                                },
                            },
                        );
                        if (!result.matchedCount) return fail("CONFLICT");
                        schedule(roomId, fileId);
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
        for (const item of activity.values()) {
            if (item.roomId !== String(roomId) || item.fileId !== String(fileId)) continue;
            const socket = io.sockets.sockets.get(item.peer);
            if (socket) {
                delete socket.data.editing;
                announce(socket, { roomId: item.roomId, fileId: null });
            }
        }
        io.local.to(channel(roomId)).emit("editor:invalidate", {
            roomId: String(roomId),
            fileId: String(fileId),
        });
    }
    return {
        register,
        invalidate,
        drain: async () => {
            await Promise.allSettled([...tasks.values()]);
            await Promise.allSettled([...timers.values()].map((item) => item.flush()));
        },
    };
}
