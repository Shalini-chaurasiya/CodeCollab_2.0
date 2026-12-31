import Project from "../models/Project.js";
import Room from "../models/Room.js";
import User from "../models/User.js";
import { Invitation } from "../models/Notification.js";
import { notify, expiry, refresh } from "../services/notificationService.js";
import { activity } from "../services/activityService.js";
import { ensure, member, valid } from "./notificationController.js";

const kinds = ["room", "project", "video", "board", "lecture"];
function permission(kind, resource, sender, recipient) {
    if (kind === "project") return { _id: resource, owner: sender };
    const filter = { _id: resource, status: "active", blocked: { $nin: [sender, recipient] } };
    if (kind === "room") return { ...filter, host: sender, locked: { $ne: true } };
    filter.$and = [{ $or: member(recipient).$or }, { $or: member(sender).$or }];
    filter.viewers = { $ne: sender };
    if (kind === "lecture") filter.$or = [{ host: sender }, { coHosts: sender }];
    if (kind === "video") filter.videoEnabled = true;
    return filter;
}
export async function invite(req, res) {
    const { email, resource, kind } = req.body || {};
    const sender = req.user._id;
    ensure(
        kinds.includes(kind) && valid(resource) && typeof email === "string" && email.length <= 254,
    );
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("_id +preferences");
    ensure(user && !sender.equals(user._id), "Choose another registered user.");
    ensure(user.preferences?.privacy?.invitations !== false,"This user does not accept invitations.",403);
    const recipient = user._id;
    const filter = permission(kind, resource, sender, recipient);
    const entity = await (kind === "project" ? Project : Room).findOne(filter);
    ensure(entity, "Invitation unavailable for this resource or recipient.", 403);
    if (kind === "project") ensure(!entity.members.includes(recipient), "Already a member.", 409);
    if (kind === "room")
        ensure(!entity.participants.includes(recipient), "Already a participant.", 409);
    const key = { recipient, kind, resource };
    ensure(
        !(await Invitation.exists({ ...key, status: "accepting" })),
        "Invitation being processed.",
        409,
    );
    await Invitation.updateMany(
        { ...key, status: "pending", expiresAt: { $lte: new Date() } },
        { $set: { status: "expired" } },
    );
    const expiresAt = new Date(
        Date.now() + (["room", "project"].includes(kind) ? 7 * 86400000 : 3600000),
    );
    const invite = await Invitation.create({
        ...key,
        sender,
        label: entity.name,
        expiresAt: new Date(Math.min(+expiresAt, +expiry())),
        removeAt: expiry(),
    });
    await notify({
        sender,
        recipient,
        type: kind,
        title: "New " + kind + " invitation",
        message: entity.name,
        invitation: invite._id,
        key: "invite:" + invite._id,
    });
    refresh(sender);
    refresh(recipient);
    res.status(201).json({ id: invite._id });
}
// Serialize duplicate clicks on the collaboration primary. The conditional MongoDB
// claim also guards against cancellation or expiration from a competing request.
const decisions = new Map();
export async function decide(req, res) {
    const { id } = req.params;
    ensure(valid(id));
    const previous = decisions.get(id) || Promise.resolve();
    const pending = previous.catch(() => {}).then(() => applyDecision(req, res));
    decisions.set(id, pending);
    try {
        await pending;
    } finally {
        if (decisions.get(id) === pending) decisions.delete(id);
    }
}
async function applyDecision(req, res) {
    const user = req.user._id;
    const { id } = req.params;
    const { action } = req.body || {};
    ensure(valid(id) && ["accept", "decline", "cancel"].includes(action));
    const where = { _id: id, [action === "cancel" ? "sender" : "recipient"]: user };
    const row = await Invitation.findOne(where);
    ensure(row, "Invitation unavailable.", 404);
    const { sender, recipient, resource, kind } = row;
    if (action === "accept" && row.status === "accepted") return res.json({ status: "accepted" });
    const status = { accept: "accepted", decline: "declined", cancel: "cancelled" }[action];
    const claim = await Invitation.updateOne(
        { ...where, status: "pending", expiresAt: { $gt: new Date() } },
        { $set: { status: action === "accept" ? "accepting" : status } },
    );
    if (!claim.modifiedCount) {
        if (action === "accept" && (await Invitation.exists({ ...where, status: "accepted" })))
            return res.json({ status });
        ensure(false, "Invitation expired or already processed.", 409);
    }
    if (action === "accept") {
        const filter = permission(kind, resource, sender, recipient);
        const project = kind === "project";
        const result = project
            ? await Project.updateOne(filter, { $addToSet: { members: recipient } })
            : kind === "room"
              ? await Room.updateOne(filter, {
                    $addToSet: { participants: recipient },
                    $pull: { joinRequests: recipient },
                })
              : await Room.exists(filter);
        const allowed = result?.matchedCount ?? !!result;
        await Invitation.updateOne(
            { _id: id, status: "accepting" },
            { $set: { status: allowed ? "accepted" : "cancelled" } },
        );
        if (!allowed) {
            refresh(sender);
            refresh(recipient);
            ensure(false, "Access changed. Invitation cancelled.", 409);
        }
        if (kind === "room") req.app.locals.workspaceSockets?.refresh(resource);
        if (result.modifiedCount)
            await activity(
                recipient,
                project ? "Project" : "Room",
                project ? "Joined shared project" : "Joined room by invitation",
                {
                    [project ? "project" : "room"]: { _id: resource, name: row.label },
                    key: "joined:" + id,
                },
            );
    }
    const other = action === "cancel" ? recipient : sender;
    await notify({
        sender: user,
        recipient: other,
        type: "membership",
        title: kind + " invitation " + status,
        message: row.label,
        key: "decision:" + id,
        ...(kind === "project" ? { project: resource } : { room: resource }),
    });
    refresh(sender);
    refresh(recipient);
    res.json({ status });
}
