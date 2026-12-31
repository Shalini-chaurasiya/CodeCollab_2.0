import ExecutionHistory from "../models/ExecutionHistory.js";
import Room from "../models/Room.js";
import { check, text } from "../services/providerValidation.js";
import { execute, discover, validateJob } from "../services/executionService.js";

const active = new Set();
export async function guarded(req, task) {
    const key = String(req.studio.user);
    check(!active.has(key) && active.size < 8, "Runner busy", 429);
    active.add(key);
    try {
        return await task();
    } finally {
        active.delete(key);
    }
}

export async function catalog(req, res) {
    res.json(await discover());
}
export async function history(req, res) {
    const { room, user } = req.studio;
    const rows = await ExecutionHistory.find({
        room: room._id,
        kind: "run",
        $or: [{ user }, { shared: true }],
    })
        .sort({ createdAt: -1, _id: -1 })
        .limit(25)
        .lean();
    res.json(rows);
}
export async function submit(req, res) {
    check(req.body && typeof req.body === "object" && !Array.isArray(req.body));
    const { language, source, input = "", expected, name, shared = false } = req.body;
    check(typeof shared === "boolean", "Invalid sharing choice");
    text(name, 256);
    validateJob(req.body);
    const { room, user, send } = req.studio;
    const stop = new AbortController();
    const close = () => {
        if (!res.writableEnded) stop.abort();
    };
    res.once("close", close);
    try {
        const result = await guarded(req, () =>
            execute(language, source, input, expected, stop.signal),
        );
        if (stop.signal.aborted) return;
        check(
            await Room.exists({
                _id: room._id,
                status: "active",
                viewers: { $ne: user },
                $or: [{ host: user }, { participants: user }],
            }),
            "Room access changed",
            403,
        );
        if (stop.signal.aborted) return;
        const record = await ExecutionHistory.create({
            room: room._id,
            user,
            shared,
            data: { ...result, name, language, author: req.user.name },
        });
        if (shared) send("runs");
        res.json(record);
    } finally {
        res.off("close", close);
    }
}
