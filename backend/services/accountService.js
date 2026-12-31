import sharp from "sharp";
import { randomBytes } from "node:crypto";
import Room from "../models/Room.js";
import Project from "../models/Project.js";
import File from "../models/File.js";
import Execution from "../models/ExecutionHistory.js";
import Activity from "../models/Activity.js";
import Notification, { Invitation } from "../models/Notification.js";

export function requireAccount(ok, message = "Invalid account information.", status = 400) {
    if (!ok) throw Object.assign(new Error(message), { accountStatus: status });
}
export function keys(body, allowed) {
    requireAccount(
        body &&
            typeof body === "object" &&
            !Array.isArray(body) &&
            Object.keys(body).length &&
            Object.keys(body).every((key) => allowed.includes(key)),
    );
}
export const editorOptions = {
    theme: ["vs-dark", "vs", "hc-black"],
    fontFamily: [
        "Consolas, monospace",
        "Cascadia Code, monospace",
        "Courier New, monospace",
        "monospace",
    ],
    fontSize: [12, 13, 14, 15, 16, 18, 20, 22, 24],
    lineHeight: [18, 20, 22, 24, 28, 32, 36],
    tabSize: [2, 4, 8],
    wordWrap: [true, false],
    minimap: [true, false],
    lineNumbers: [true, false],
    autoSave: [true, false],
    formatOnSave: [true, false],
    cursorStyle: ["line", "block", "underline"],
    cursorBlinking: ["blink", "smooth", "phase", "expand", "solid"],
    renderWhitespace: ["none", "boundary", "selection", "trailing", "all"],
};
export const privacyDefaults = {
    public: false,
    showLocation: false,
    showOrganization: true,
    showLinks: true,
    showSkills: true,
    invitations: true,
};
export const mediaDefaults = { microphone: true, camera: true, audioinput: "", videoinput: "" };
export function validatePreferences(body) {
    keys(body, ["editor", "privacy", "media"]);
    const fields = {};
    for (const [group, values] of Object.entries(body)) {
        const schema = { editor: editorOptions, privacy: privacyDefaults, media: mediaDefaults }[
            group
        ];
        keys(values, Object.keys(schema));
        for (const [key, v] of Object.entries(values)) {
            const rule = schema[key];
            requireAccount(
                Array.isArray(rule)
                    ? rule.includes(v)
                    : typeof rule === "boolean"
                      ? typeof v === "boolean"
                      : typeof v === "string" && /^[a-zA-Z0-9_+/=.:-]{0,256}$/.test(v),
                "Invalid preference for " + key,
            );
            fields["preferences." + group + "." + key] = v;
        }
    }
    return fields;
}
function clean(v, max) {
    requireAccount(
        typeof v === "string" &&
            v.trim().length <= max &&
            !Array.from(v).some((char) => /\p{Cc}/u.test(char) && !["\n", "\t"].includes(char)),
        "Invalid or oversized profile field.",
    );
    return v.trim();
}
export function validateProfile(body) {
    const limits = {
        name: 80,
        username: 30,
        bio: 500,
        role: 80,
        organization: 100,
        location: 100,
        github: 250,
        linkedin: 250,
        portfolio: 250,
    };
    keys(body, [...Object.keys(limits), "skills"]);
    const update = {};
    for (const [key, value] of Object.entries(body)) {
        if (key === "skills") {
            requireAccount(Array.isArray(value) && value.length <= 20, "Use up to 20 skills.");
            update["profile.skills"] = [...new Set(value.map((v) => clean(v, 35)).filter(Boolean))];
            continue;
        }
        let text = clean(value, limits[key]);
        if (key === "name")
            requireAccount(
                text.length >= 2 && !/[\n\r]/.test(text),
                "Use a name with 2 to 80 characters.",
            );
        if (key === "username") {
            text = text.toLowerCase();
            requireAccount(
                /^[a-z0-9][a-z0-9_-]{2,29}$/.test(text),
                "Usernames need 3–30 letters, digits, underscores or hyphens.",
            );
        }
        if (text && ["github", "linkedin", "portfolio"].includes(key)) {
            let url;
            try {
                url = new URL(text);
            } catch {
                requireAccount(false, "Enter a valid HTTPS URL.");
            }
            const host = { github: "github.com", linkedin: "linkedin.com" }[key];
            requireAccount(
                url.protocol === "https:" &&
                    !url.username &&
                    !url.password &&
                    !url.port &&
                    url.hostname.includes(".") &&
                    (!host || [host, "www." + host].includes(url.hostname)),
                "Use a valid HTTPS " + key + " URL.",
            );
        }
        update[["name", "username", "bio"].includes(key) ? key : "profile." + key] = text;
    }
    return update;
}
export async function picture(raw, kind, mime) {
    requireAccount(
        Buffer.isBuffer(raw) && raw.length <= 3 * 1024 * 1024,
        "Choose a PNG, JPEG or WebP up to 3 MiB.",
    );
    try {
        const image = sharp(raw, { limitInputPixels: 16000000, failOn: "warning" });
        const info = await image.metadata();
        requireAccount(
            ["jpeg", "webp", "png"].includes(info.format) &&
                mime === "image/" + info.format &&
                !(info.pages > 1),
        );
        const avatar = kind === "avatar";
        const data = await image
            .rotate()
            .resize(avatar ? 160 : 1200, avatar ? 160 : 300, { fit: "cover" })
            .webp({ quality: 78 })
            .toBuffer();
        requireAccount(data.length <= (avatar ? 32768 : 200000));
        return "data:image/webp;base64," + data.toString("base64");
    } catch {
        requireAccount(
            false,
            "Unsupported or oversized image. Choose a still JPEG, PNG or WebP up to 16 megapixels.",
        );
    }
}
export const code = () => randomBytes(18).toString("hex");
export async function analytics(id) {
    const rooms = { blocked: { $ne: id }, $or: [{ host: id }, { participants: id }] };
    const projects = { $or: [{ owner: id }, { members: id }] };
    const [rids, pids] = await Promise.all([
        Room.distinct("_id", rooms),
        Project.distinct("_id", projects),
    ]);
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    const days = Array.from({ length: 7 }, (_, i) => new Date(+end - (6 - i) * 86400000));
    const [
        owned,
        hosted,
        active,
        pending,
        unread,
        runs,
        saves,
        recentRooms,
        recentProjects,
        weekly,
        people,
    ] = await Promise.all([
        Project.countDocuments({ owner: id }),
        Room.countDocuments({ ...rooms, host: id }),
        Room.countDocuments({ ...rooms, status: "active" }),
        Invitation.countDocuments({
            recipient: id,
            status: "pending",
            expiresAt: { $gt: new Date() },
        }),
        Notification.countDocuments({ recipient: id, read: false, removeAt: { $gt: new Date() } }),
        Execution.countDocuments({ user: id, kind: "run" }),
        File.aggregate([
            { $match: { roomId: { $in: rids }, trashRoot: null, "versions.creator": id } },
            {
                $project: {
                    count: {
                        $size: {
                            $filter: {
                                input: "$versions",
                                as: "v",
                                cond: {
                                    $and: [
                                        { $eq: ["$$v.creator", id] },
                                        { $eq: ["$$v.type", "manual"] },
                                        { $not: ["$$v.restoredFrom"] },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
            { $group: { _id: null, total: { $sum: "$count" } } },
        ]),
        Room.find(rooms)
            .select("name status updatedAt language")
            .sort({ updatedAt: -1 })
            .limit(5)
            .lean(),
        Project.find(projects)
            .select("name description language members updatedAt")
            .sort({ updatedAt: -1 })
            .limit(6)
            .lean(),
        Activity.aggregate([
            {
                $match: {
                    actor: id,
                    createdAt: { $gte: days[0] },
                    removeAt: { $gt: new Date() },
                    $or: [{ project: { $in: pids } }, { room: { $in: rids } }],
                },
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 },
                },
            },
        ]),
        Project.aggregate([
            { $match: projects },
            { $project: { ids: { $setUnion: ["$members", ["$owner"]] } } },
            { $unwind: "$ids" },
            { $match: { ids: { $ne: id } } },
            { $group: { _id: "$ids" } },
            { $count: "total" },
        ]),
    ]);
    return {
        collaborators: people[0]?.total ?? 0,
        owned,
        shared: pids.length - owned,
        hosted,
        joined: rids.length - hosted,
        active,
        pending,
        unread,
        runs,
        checkpoints: saves[0]?.total || 0,
        recentRooms,
        recentProjects,
        weekly: days.map((d) => {
            const date = d.toISOString().slice(0, 10);
            return { date, count: weekly.find((r) => r._id === date)?.count ?? 0 };
        }),
    };
}
