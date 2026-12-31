import Notification, { Preferences, Invitation } from "../models/Notification.js";
import Activity from "../models/Activity.js";
import Project from "../models/Project.js";
import Room from "../models/Room.js";
import { defaults, preferences, refresh } from "../services/notificationService.js";

export function ensure(ok, message = "Invalid request", status = 400) {
    if (!ok) throw Object.assign(new Error(message), { inboxStatus: status });
}
export const valid = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
export const active = () => ({ removeAt: { $gt: new Date() } });
export const member = (user) => ({
    blocked: { $ne: user },
    $or: [{ participants: user }, { host: user }],
});
export const owner = (user) => ({ $or: [{ owner: user }, { members: user }] });
export async function page(Model, where, req, populate) {
    const p = Number(req.query.page || 1);
    ensure(Number.isSafeInteger(p) && p > 0 && p <= 10000);
    const query = Model.find(where)
        .sort({ _id: -1 })
        .skip((p - 1) * 15)
        .limit(16)
        .select("-key -removeAt");
    if (populate) query.populate(populate, "name avatar");
    const rows = await query.lean();
    return { rows: rows.slice(0, 15), more: rows.length > 15 };
}
export async function inbox(req, res) {
    const recipient = req.user._id;
    const base = { recipient, ...active() };
    const where = { ...base };
    if (req.query.filter === "unread") where.read = false;
    if (req.query.filter === "invitations") where.invitation = { $exists: true };
    const [list, unread, settings] = await Promise.all([
        page(Notification, where, req, "sender"),
        Notification.countDocuments({ ...base, read: false }),
        preferences(recipient),
    ]);
    const [rooms, projects] = await Promise.all([
        Room.distinct("_id", {
            ...member(recipient),
            _id: { $in: list.rows.map((r) => r.room).filter(Boolean) },
        }),
        Project.distinct("_id", {
            ...owner(recipient),
            _id: { $in: list.rows.map((r) => r.project).filter(Boolean) },
        }),
    ]);
    for (const row of list.rows) {
        const allowedRoom = rooms.some((id) => id.equals(row.room)),
            allowedProject = projects.some((id) => id.equals(row.project));
        row.destination = row.invitation
            ? "/dashboard/invitations?invite=" + row.invitation
            : allowedRoom
              ? "/dashboard/rooms/" +
                row.room +
                (["video", "board", "lecture", "mention"].includes(row.type)
                    ? "/workspace?open=" + row.type
                    : "")
              : allowedProject
                ? "/dashboard/projects/" + row.project
                : null;
        if (!allowedRoom) delete row.room;
        if (!allowedProject) delete row.project;
    }
    res.json({ ...list, unread, settings });
}
export async function mutate(req, res) {
    const recipient = req.user._id;
    const { id } = req.params;
    const where = { recipient, ...active() };
    if (id !== "all") {
        ensure(valid(id));
        where._id = id;
    }
    if (req.method === "DELETE") {
        if (id === "all") where.read = true;
        const result = await Notification.deleteMany(where);
        ensure(id === "all" || result.deletedCount, "Notification unavailable", 404);
    } else {
        const result = await Notification.updateMany(where, { $set: { read: true } });
        ensure(id === "all" || result.matchedCount, "Notification unavailable", 404);
    }
    refresh(recipient);
    res.json({ success: true });
}
export async function settings(req, res) {
    const values = Object.entries(req.body || {});
    ensure(
        values.length &&
            values.every(([k, v]) => Object.hasOwn(defaults, k) && typeof v === "boolean"),
    );
    await Preferences.updateOne(
        { _id: req.user._id },
        { $set: Object.fromEntries(values) },
        { upsert: true },
    );
    refresh(req.user._id);
    res.json(await preferences(req.user._id));
}
export async function timeline(req, res) {
    const user = req.user._id;
    const [rooms, projects] = await Promise.all([
        Room.distinct("_id", member(user)),
        Project.distinct("_id", owner(user)),
    ]);
    const where = { ...active(), $or: [{ room: { $in: rooms } }, { project: { $in: projects } }] };
    const { scope, category, q } = req.query;
    if (scope === "personal") where.actor = user;
    if (scope === "shared") where.actor = { $ne: user };
    if (category) {
        ensure(["Project", "Room", "File", "History", "Lecture", "Permission"].includes(category));
        where.category = category;
    }
    if (q) {
        ensure(typeof q === "string" && q.length <= 80);
        const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        where.$and = [{ $or: [{ description: pattern }, { resourceName: pattern }] }];
    }
    const list = await page(Activity, where, req, "actor");
    for (const row of list.rows) row.personal = user.equals(row.actor?._id);
    res.json(list);
}
export async function invitations(req, res) {
    const id = req.user._id;
    const field = req.query.direction === "sent" ? "sender" : "recipient";
    const where = { [field]: id, ...active() };
    // A process interruption between a standalone membership update and its receipt
    // must never re-grant access. Reconcile only from current membership.
    const interrupted = await Invitation.find({
        ...where,
        status: "accepting",
        updatedAt: { $lt: new Date(Date.now() - 120000) },
    })
        .limit(15)
        .lean();
    for (const row of interrupted) {
        const joined =
            row.kind === "project"
                ? await Project.exists({ _id: row.resource, members: row.recipient })
                : row.kind === "room" &&
                  (await Room.exists({ _id: row.resource, participants: row.recipient }));
        await Invitation.updateOne(
            { _id: row._id, status: "accepting" },
            { $set: { status: joined ? "accepted" : "cancelled" } },
        );
    }
    await Invitation.updateMany(
        { ...where, status: "pending", expiresAt: { $lte: new Date() } },
        { $set: { status: "expired" } },
    );
    if (req.query.status) {
        ensure(
            ["pending", "accepted", "declined", "expired", "cancelled"].includes(req.query.status),
        );
        where.status = req.query.status;
    }
    if (req.query.invite) {
        ensure(valid(req.query.invite));
        where._id = req.query.invite;
    }
    res.json(await page(Invitation, where, req, "sender recipient"));
}
export async function choices(req, res) {
    const user = req.user._id;
    const [projects, rooms] = await Promise.all([
        Project.find({ owner: user }).select("name").limit(200),
        Room.find({ ...member(user), status: "active" })
            .select("host name coHosts videoEnabled")
            .limit(200),
    ]);
    res.json({
        projects,
        rooms: rooms.map((r) => ({
            _id: r._id,
            name: r.name,
            host: user.equals(r.host),
            manager: user.equals(r.host) || r.coHosts.includes(user),
            video: r.videoEnabled,
        })),
    });
}
