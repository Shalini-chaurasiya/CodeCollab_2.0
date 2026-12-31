import { randomUUID } from "node:crypto";
import Notification, { Preferences } from "../models/Notification.js";
import User from "../models/User.js";

export const defaults = {
    project: true,
    room: true,
    mention: true,
    video: true,
    lecture: true,
    board: true,
    sound: false,
    badge: true,
};
export function expiry() {
    const days = Number(process.env.NOTIFICATION_RETENTION_DAYS);
    return new Date(
        Date.now() + 86400000 * (Number.isInteger(days) && days > 0 ? Math.min(days, 365) : 90),
    );
}
let transport;
export function connectInbox(io) {
    transport = io;
}
export function refresh(user) {
    transport?.to("inbox:" + user).emit("inbox:changed");
}
export function refreshActivity(users) {
    const channels = [...new Set(users.filter(Boolean).map((id) => "inbox:" + id))];
    if (channels.length) transport?.to(channels).emit("activity:changed");
}
export async function preferences(user) {
    const settings = await Preferences.findById(user).lean();
    return Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, settings?.[k] ?? v]));
}
export function safe(task) {
    return task.catch((e) => {
        if (e.code !== 11000) console.warn("Inbox event could not be recorded");
    });
}
export async function notify({
    sender,
    recipient,
    type,
    title,
    message,
    room,
    project,
    invitation,
    key = randomUUID(),
}) {
    if (!recipient || String(sender) === String(recipient)) return;
    return safe(
        (async () => {
            if (Object.hasOwn(defaults, type) && !(await preferences(recipient))[type]) return;
            await Notification.create({
                sender,
                recipient,
                type,
                title,
                message,
                room,
                project,
                invitation,
                key,
                removeAt: expiry(),
            });
            refresh(recipient);
            return String(recipient);
        })(),
    );
}
export function pulse(sender, room, type) {
    return [sender, room, type, Math.floor(Date.now() / 60000)].join(":");
}
export async function announce(room, sender, type, title) {
    const ids = new Set([room.host, ...room.participants].map(String));
    return Promise.all(
        [...ids]
            .filter((id) => !room.blocked?.some((x) => String(x) === id))
            .map((recipient) =>
                notify({
                    sender,
                    recipient,
                    type,
                    title,
                    message: room.name,
                    room: room._id,
                    key: pulse(sender, room._id, type),
                }),
            ),
    );
}
export async function mentions(room, sender, body, messageId) {
    if (!body.includes("@")) return;
    const users = await User.find({ _id: { $in: [room.host, ...room.participants] } })
        .select("name")
        .lean();
    const names = new Map();
    for (const user of users) {
        const name = user.name.toLowerCase();
        names.set(name, names.has(name) ? null : user._id);
    }
    const text = " " + body.toLowerCase().replace(/\s/g, " ") + " ";
    let sent = 0;
    for (const [name, recipient] of names) {
        if (!recipient) continue;
        const marker = " @" + name;
        const start = text.indexOf(marker);
        if (start === -1 || !/[\s.,!?;:]/.test(text[start + marker.length])) continue;
        await notify({
            sender,
            recipient,
            type: "mention",
            title: "You were mentioned",
            message: room.name,
            room: room._id,
            key: "mention:" + messageId,
        });
        if (++sent >= 5) break;
    }
}
