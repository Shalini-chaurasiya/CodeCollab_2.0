import {validSlide} from "../services/slideImage.js";
import {activity} from "../services/activityService.js";
import {notify,announce} from "../services/notificationService.js";
import {ownershipWrite} from "../middleware/ownership.js";
import { BOARD_PAGES } from "../config/board.js";
import express from "express";
import mongoose from "mongoose";
import { createHash, randomBytes } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import auth from "../middleware/authMiddleware.js";
import Room from "../models/Room.js";
import { providers, check, assist, text } from "../services/providers.js";
import {execute} from "../services/executionService.js";
import {guarded} from "../controllers/executionController.js";
import executionRoutes from "./executionRoutes.js";

const schema = new mongoose.Schema(
    {
        room: mongoose.Schema.Types.ObjectId,
        user: mongoose.Schema.Types.ObjectId,
        kind: String,
        data: mongoose.Schema.Types.Mixed,
        shared: Boolean,
    },
    { timestamps: true, optimisticConcurrency: true },
);
schema.index({ room: 1, kind: 1, createdAt: -1 });
const Record = mongoose.model("WorkspaceRecord", schema);
const router = express.Router({ mergeParams: true });
const limit = rateLimit({
    windowMs: 60000,
    limit: 12,
    keyGenerator: (req) => String(req.user._id),
});

const same = (a, b) => String(a) === String(b);
router.use(
    auth,
    rateLimit({ windowMs: 60000, limit: 240, keyGenerator: (req) => String(req.user._id) }),
);
router.use(async (req, res, next) => {
    const { roomId } = req.params;
    check(mongoose.isObjectIdOrHexString(roomId));
    const user = req.user._id;
    const room = await Room.findOne({ _id: roomId, blocked:{$ne:user}, $or: [{ host: user }, { participants: user }] });
    check(room, "Access denied", 403);
    const host = same(room.host, user);
    const manager = host || room.coHosts.includes(user);
    const viewer = room.viewers.includes(user);
    if (req.method !== "GET") {
        check(room.status === "active", "Room ended", 409);
        check(!viewer, "Read only", 403);
    }
    res.set("Cache-Control", "no-store");
    req.studio = {
        room,
        user,
        host,
        manager,
        viewer,
        send: (topic) => req.app.locals.workspaceSockets?.studio(roomId, topic),
        where: (kind) => ({ room: roomId, kind }),
        save: (kind, data, shared = false) =>
            Record.create({ room: roomId, user, kind, data, shared }),
    };
    next();
});
router.get("/", (req, res) => {
    const { room, host, manager, viewer } = req.studio;
    res.json({
        host,
        manager,
        viewer,
        locked: room.locked,
        boardPages: BOARD_PAGES,
        teaching: room.teaching,
        lessonPage: room.lessonPage,
        canWrite:
            manager || (!viewer && (!room.teaching || room.writers.includes(req.studio.user))),
        requested: room.writeRequests.includes(req.studio.user),
        requests: manager ? room.writeRequests : [],
        writers: manager ? room.writers : [],
        activity: room.activity,
        providers: providers(),
        blocked: host ? room.blocked : [],
        inviteUntil: host ? room.inviteUntil : null,
    });
});
router.post("/manage", rateLimit({windowMs:60000,limit:30,keyGenerator:req=>String(req.user._id)}), ownershipWrite(async (req, res) => {
    const { room, host, manager, send } = req.studio;
    const { action, target } = req.body;
    check(manager, "Manager only", 403);
    const filter = { _id: room._id, status: "active", host: room.host };
    if (!host) filter.coHosts = req.user._id;
    const update = {};
    let token;
    if (["lock", "unlock"].includes(action)) update.$set = { locked: action === "lock" };
    else if (action === "invite" || action === "revoke") {
        check(host, "Host only", 403);
        if (action === "invite") {
            token = randomBytes(16).toString("hex").toUpperCase();
            update.$set = {
                inviteHash: createHash("sha256").update(token).digest("hex"),
                inviteUntil: new Date(Date.now() + 900000),
            };
        } else update.$unset = { inviteHash: 1, inviteUntil: 1 };
    } else {
        check(mongoose.isObjectIdOrHexString(target) && !same(target, room.host));
        if (action === "unblock") {
            check(host, "Host only", 403);
            update.$pull = { blocked: target };
        } else {
            check(room.participants.includes(target), "Member unavailable", 404);
            filter.participants = target;
            check(
                host || (!room.coHosts.includes(target) && ["viewer", "editor"].includes(action)),
                "Host only",
                403,
            );
            if (!host) filter.$and = [{ coHosts: { $ne: target } }];
            check(["transfer", "viewer", "editor", "co-host", "remove"].includes(action));
            if (action === "transfer") update.$set = { host: target };
            update.$pull = {};
            if (action !== "viewer") update.$pull.viewers = target;
            if (action !== "co-host") update.$pull.coHosts = target;
            if (action === "viewer") update.$addToSet = { viewers: target };
            if (action === "co-host") update.$addToSet = { coHosts: target };
            if (action === "remove") {
                update.$pull.participants = target;
                update.$pull.joinRequests = target;
                update.$addToSet = { blocked: target };
            }
        }
    }
    update.$push = {
        activity: {
            $each: [
                {
                    actor: req.user.name,
                    action:
                        action +
                        (typeof target === "string" && /^[a-f0-9]{24}$/.test(target)
                            ? " " + target
                            : ""),
                    at: new Date(),
                },
            ],
            $slice: -100,
        },
    };
    const changed = await Room.updateOne(filter, update);
    check(changed.matchedCount, "Membership changed", 409);
    await req.app.locals.workspaceSockets?.refresh(room._id);
    if(!["invite","revoke"].includes(action)){
        await activity(req.user._id,"Permission","Room permission · "+action,{room});
        if(!["lock","unlock"].includes(action))await notify({sender:req.user._id,recipient:target,type:"security",room:room._id,title:"Room access changed · "+action,message:room.name});
    }
    send("members");
    res.json({ token });
}));
router.use("/runs",executionRoutes);
router.post("/assist", limit, async (req, res) => {
    const answer = await guarded(req, () => assist(req.body));
    res.json({ answer });
});
const slideSchema = new mongoose.Schema({
    room: mongoose.Schema.Types.ObjectId,
    page: Number,
    image: String,
});
slideSchema.index({ room: 1, page: 1 }, { unique: true });
const Slide = mongoose.model("BoardSlide", slideSchema);
function checkWrite({ room, user, manager }) {
    check(
        manager || !room.teaching || room.writers.includes(user),
        "Ask the teacher for writing access",
        403,
    );
}
router.post("/teaching", async (req, res) => {
    const { room, manager, user, send } = req.studio;
    const { action, target, page } = req.body;
    let update;
    if (action === "request") {
        check(room.teaching && !manager && !room.writers.includes(user));
        update = { $addToSet: { writeRequests: user } };
    } else {
        check(manager, "Teacher only", 403);
        if (action === "open" || action === "restrict")
            update = { $set: { teaching: action === "restrict", writers: [], writeRequests: [] } };
        else if (action === "present") {
            check(Number.isInteger(page) && page >= 1 && page <= BOARD_PAGES);
            update = { $set: { lessonPage: page } };
        } else {
            check(["allow", "deny"].includes(action) && mongoose.isObjectIdOrHexString(target));
            if (action === "allow") {
                check(
                    room.writeRequests.includes(target) &&
                        room.participants.includes(target) &&
                        !room.viewers.includes(target),
                );
                update = { $pull: { writeRequests: target }, $addToSet: { writers: target } };
            } else update = { $pull: { writers: target, writeRequests: target } };
        }
    }
    const result=await Room.updateOne({
        _id: room._id, status: "active", blocked:{$ne:user},
        ...(action==="request" ? {participants:user, teaching:true, viewers:{$ne:user}} :
            {$or:[{host:user},{coHosts:user,participants:user}]})
    }, update);
    check(result.matchedCount,"Room permissions changed",403);
    if(result.modifiedCount && ["open","restrict"].includes(action)){
        await activity(user,"Lecture",action==="restrict"?"Started lecture":"Opened collaborative editing",{room});
        if(action==="restrict"&&!room.teaching)await announce(room,user,"lecture","Live lecture started");
    }
    if(result.modifiedCount && ["allow","deny"].includes(action)&&room.participants.includes(target)){
        await activity(user,"Permission","Lecture writing access · "+action,{room});
        await notify({sender:user,recipient:target,type:"security",title:"Writing permission · "+action,message:room.name,room:room._id});
    }
    send("members");
    res.json({ success: true });
});
router
    .get("/slides", async (req, res) => {
        res.json(await Slide.distinct("page", { room: req.params.roomId }));
    })
    .route("/slides/:page")
    .get(async (req, res) => {
        const page = Number(req.params.page);
        check(Number.isInteger(page) && page >= 1 && page <= BOARD_PAGES);
        const slide = await Slide.findOne({ room: req.params.roomId, page }).lean();
        res.json({ image: slide?.image || "" });
    })
    .post(async (req, res) => {
        check(req.studio.manager, "Teacher only", 403);
        const page = Number(req.params.page),
            { image } = req.body;
        check(Number.isInteger(page) && page >= 1 && page <= BOARD_PAGES);
        const filter = { room: req.params.roomId, page };
        if (image === "") await Slide.deleteOne(filter);
        else {
            check(
                await validSlide(image),
                "Invalid or oversized slide",
            );
            await Slide.updateOne(filter, { $set: { image } }, { upsert: true });
        }
        req.studio.send("slides");
        res.json({ success: true });
    });
router.get("/board", async (req, res) => {
    res.json(
        await Record.find(req.studio.where("board"))
            .sort({ createdAt: 1, _id: 1 })
            .limit(500)
            .lean(),
    );
});
function decoration(body) {
    const { angle = 0, layer = 0, locked = false, style = {}, scale = 1 } = body;
    check(
        Number.isFinite(angle) &&
            Math.abs(angle) <= 360 &&
            Number.isSafeInteger(layer) &&
            Math.abs(layer) < 10000000,
    );
    check(typeof locked === "boolean" && Number.isFinite(scale) && scale >= 0.25 && scale <= 5);
    check(style && typeof style === "object");
    const { font = "system-ui", align = "left", size } = style;
    check(
        ["system-ui", "serif", "monospace", "cursive"].includes(font) &&
            ["left", "center", "right"].includes(align),
    );
    const format = { font, align };
    // Previously saved marks can have a null size when using the default font.
    if (size != null) {
        check(Number.isInteger(size) && size >= 10 && size <= 96);
        format.size = size;
    }
    for (const key of ["bold", "italic", "underline", "strike", "bullets"])
        format[key] = style[key] === true;
    return { angle, layer, locked, scale, style: format };
}
router.post("/invite-board", limit, async (req, res) => {
    checkWrite(req.studio);
    const recipients=await announce(req.studio.room,req.user._id,"board","Whiteboard invitation");
    req.app.locals.workspaceSockets?.boardInvite(req.params.roomId,req.user.name,new Set(recipients.filter(Boolean)));
    res.json({ success: true });
});
router.get("/poll", async (req, res) => {
    const { where, user, manager } = req.studio;
    const poll = await Record.findOne(where("poll")).sort({ createdAt: -1, _id: -1 }).lean();
    if (!poll) return res.json(null);
    const { question, choices, answer, closed } = poll.data || {};
    check(
        typeof question === "string" &&
            Array.isArray(choices) &&
            choices.every((c) => typeof c === "string"),
        "Saved poll is invalid. Start a new poll.",
        422,
    );
    const votes = poll.data.votes || {};
    res.json({
        id: poll._id,
        question,
        choices,
        closed,
        answer: closed || manager ? answer : undefined,
        choice: votes[user],
        counts:
            manager || closed
                ? choices.map((_, i) => Object.values(votes).filter((v) => v === i).length)
                : undefined,
    });
});
router.post("/poll", async (req, res) => {
    const { where, user, manager, save, send } = req.studio;
    const { action, id, question, choices, answer, index } = req.body;
    if (action === "create") {
        check(manager, "Teacher only", 403);
        check(Array.isArray(choices) && choices.length >= 2 && choices.length <= 6);
        check(Number.isInteger(answer) && answer >= -1 && answer < choices.length);
        await save(
            "poll",
            {
                question: text(question, 300),
                choices: choices.map((c) => text(c, 100)),
                answer,
                closed: false,
                votes: {},
            },
            true,
        );
    } else {
        check(mongoose.isObjectIdOrHexString(id));
        const filter = { ...where("poll"), _id: id, "data.closed": false };
        let update;
        if (action === "close") {
            check(manager, "Teacher only", 403);
            update = { "data.closed": true };
        } else {
            check(action === "vote" && Number.isInteger(index) && index >= 0 && index < 6);
            filter["data.choices." + index] = { $exists: true };
            filter["data.votes." + user] = { $exists: false };
            update = { ["data.votes." + user]: index };
        }
        check(
            (await Record.updateOne(filter, { $set: update })).matchedCount,
            "Poll closed or already answered",
            409,
        );
    }
    send("poll");
    res.json({ success: true });
});
router.post("/copy-page", limit, async (req, res) => {
    const { manager, where, send, user } = req.studio;
    check(manager, "Teacher only", 403);
    const { from, to } = req.body;
    check(
        [from, to].every((n) => Number.isInteger(n) && n >= 1 && n <= BOARD_PAGES) && from !== to,
    );
    const room = req.params.roomId;
    const rows = await Record.find(where("board")).lean();
    const source = rows.filter((r) => (r.data.page ?? 1) === from);
    check(
        !rows.some((r) => (r.data.page ?? 1) === to) && !(await Slide.exists({ room, page: to })),
        "Choose an empty page",
        409,
    );
    check(rows.length + source.length <= 500, "Board full", 409);
    const slide = await Slide.findOne({ room, page: from }).lean();
    if (slide) await Slide.create({ room, page: to, image: slide.image });
    if (source.length)
        await Record.insertMany(
            source
                .sort((a, b) => a.createdAt - b.createdAt)
                .map((r) => ({
                    room,
                    user,
                    kind: "board",
                    shared: true,
                    data: { ...r.data, page: to },
                })),
        );
    send("slides");
    send("board");
    res.json({ success: true });
});

router.post("/board", async (req, res) => {
    checkWrite(req.studio);
    const { where, save, send } = req.studio;
    const { type, points, color, label = "", width = 3, page = 1 } = req.body;
    check(Number.isInteger(page) && page >= 1 && page <= BOARD_PAGES);
    check(Number.isInteger(width) && width >= 1 && width <= 16);
    check(
        [
            "draw",
            "box",
            "ellipse",
            "arrow",
            "note",
            "text",
            "line",
            "highlight",
            "erase",
            "ruler",
            "angle",
            "compass",
        ].includes(type) && /^#[a-fA-F0-9]{6}$/.test(color),
    );
    check(
        Array.isArray(points) &&
            points.length >= 2 &&
            points.length <= 1000 &&
            points.every(
                (p) =>
                    Array.isArray(p) &&
                    p.length === 2 &&
                    p.every((v) => Number.isFinite(v) && v >= 0 && v <= 1200),
            ),
    );
    check((await Record.countDocuments(where("board"))) < 500, "Board full", 409);
    const row = await save(
        "board",
        {
            type,
            points,
            ...decoration(req.body),
            color,
            width,
            page,
            label: text(label, type === "text" ? 2048 : 180, true),
            name: req.user.name,
        },
        true,
    );
    send("board");
    res.json(row);
});
router.patch("/board/:id", async (req, res) => {
    checkWrite(req.studio);
    const { where, user, manager, send } = req.studio;
    check(mongoose.isObjectIdOrHexString(req.params.id));
    const { version, points, width, color, label, scale = 1 } = req.body;
    const filter = { ...where("board"), _id: req.params.id };
    const row = await Record.findOne(filter).lean();
    check(row, "Object no longer exists", 404);
    check(
        manager || same(row.user, user),
        "Only the author or a teacher can edit this object",
        403,
    );
    check(Number.isInteger(version) && version >= 0);
    check(
        Array.isArray(points) &&
            points.length === row.data.points.length &&
            points.every(
                (p) =>
                    Array.isArray(p) &&
                    p.length === 2 &&
                    p.every((n, i) => Number.isFinite(n) && n >= 0 && n <= (i ? 720 : 1200)),
            ),
    );
    check(
        Number.isInteger(width) &&
            width >= 1 &&
            width <= 16 &&
            typeof color === "string" &&
            /^#[a-fA-F0-9]{6}$/.test(color),
    );
    check(Number.isFinite(scale) && scale >= 0.25 && scale <= 5);
    const data = { ...row.data, ...decoration(req.body), points, width, color, scale };
    if (row.data.locked) {
        check(req.body.locked === false, "Unlock first", 409);
        Object.assign(data, row.data, { locked: false });
    }
    if (!row.data.locked && data.type === "text") data.label = text(label, 2048);
    const changed = await Record.findOneAndUpdate(
        { ...filter, __v: version },
        { $set: { data }, $inc: { __v: 1 } },
        { returnDocument: "after" },
    );
    check(changed, "Another collaborator changed this object. Select it again.", 409);
    send("board");
    res.json(changed);
});
router.delete("/board/:id", async (req, res) => {
    checkWrite(req.studio);
    const { where, user, manager, send } = req.studio;
    const filter = where("board");
    if (req.params.id === "all") {
        check(manager, "Manager only", 403);
        const page = Number(req.query.page || 1);
        check(Number.isInteger(page) && page >= 1 && page <= BOARD_PAGES);
        if (page === 1) filter.$or = [{ "data.page": 1 }, { "data.page": { $exists: false } }];
        else filter["data.page"] = page;
    } else {
        check(mongoose.isObjectIdOrHexString(req.params.id));
        filter._id = req.params.id;
        filter["data.locked"] = { $ne: true };
        if (!manager) filter.user = user;
    }
    const removed = await Record.deleteMany(filter);
    if (req.params.id !== "all")
        check(removed.deletedCount, "Object is locked or unavailable", 409);
    send("board");
    res.json({ success: true });
});
router.get("/interviews", async (req, res) => {
    const { where, user } = req.studio;
    const rows = await Record.find({
        ...where("interview"),
        $or: [{ user }, { "data.candidate": String(user) }],
    })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();
    for (const row of rows)
        if (!same(row.user, user)) {
            delete row.data.notes;
            delete row.data.cases;
        }
    res.json(rows);
});
router.post("/interviews", async (req, res) => {
    const { room, manager, save, send } = req.studio;
    const { candidate, question, difficulty, minutes, cases } = req.body;
    check(manager, "Manager only", 403);
    check(
        mongoose.isObjectIdOrHexString(candidate) &&
            room.participants.includes(candidate) &&
            !same(candidate, req.user._id) &&
            !room.viewers.includes(candidate),
    );
    check(
        ["Easy", "Medium", "Hard"].includes(difficulty) &&
            Number.isInteger(minutes) &&
            minutes > 0 &&
            minutes <= 120,
    );
    check(Array.isArray(cases) && cases.length >= 1 && cases.length <= 5);
    const row = await save("interview", {
        candidate: String(candidate),
        question: text(question, 4000),
        difficulty,
        minutes,
        deadline: Date.now() + minutes * 60000,
        notes: "",
        attempts: 0,
        cases: cases.map((c) => ({
            input: text(c.input, 4096, true),
            expected: text(c.expected, 4096, true),
        })),
    });
    send("interviews");
    res.json(row);
});
router.post("/interviews/:id/notes", async (req, res) => {
    const { where, user } = req.studio;
    const note = text(req.body.notes, 8000, true);
    const changed = await Record.updateOne(
        { ...where("interview"), _id: req.params.id, user },
        { $set: { "data.notes": note } },
    );
    check(changed.matchedCount, "Interviewer only", 403);
    res.json({ success: true });
});
router.post("/interviews/:id/submit", limit, async (req, res) => {
    const { where, user, send } = req.studio;
    const { language, source } = req.body;
    const row = await Record.findOne({
        ...where("interview"),
        _id: req.params.id,
        "data.candidate": String(user),
    });
    check(row, "Candidate only", 403);
    check(row.data.deadline > Date.now(), "Interview ended", 409);
    const report = await guarded(req, async () => {
        const results = [];
        for (const c of row.data.cases) {
            const r = await execute(language, source, c.input, c.expected);
            results.push({ passed: r.passed, status: r.status, time: r.time, memory: r.memory });
        }
        return {
            language,
            results,
            passed: results.filter((r) => r.passed).length,
            submittedAt: Date.now(),
        };
    });
    await Record.updateOne(
        { _id: row._id },
        { $set: { "data.report": report }, $inc: { "data.attempts": 1 } },
    );
    send("interviews");
    res.json(report);
});
router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    res.status(err.publicStatus || (err.name === "CastError" ? 400 : 502)).json({
        message: err.publicStatus
            ? err.message
            : "Workspace operation failed. Check configuration or retry.",
    });
});
export default router;
