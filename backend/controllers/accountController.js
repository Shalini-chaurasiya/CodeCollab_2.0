import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Project from "../models/Project.js";
import Notification, { Invitation, Preferences } from "../models/Notification.js";
import Execution from "../models/ExecutionHistory.js";
import { preferences, refresh, expiry, safe, notify } from "../services/notificationService.js";
import { activity } from "../services/activityService.js";
import generateToken from "../utils/generateToken.js";
import mail, { mailConfigured } from "../config/mail.js";
import {
    analytics,
    validatePreferences,
    validateProfile,
    picture,
    keys,
    privacyDefaults,
    mediaDefaults,
    code,
    requireAccount as check,
} from "../services/accountService.js";

const fields =
    "name avatar bio email provider createdAt googleId githubId sessionVersion +password +username +cover +profile +preferences";
const identity = (req) => ({
    _id: req.user._id,
    sessionVersion: req.accountSession.version || { $in: [0, null] },
});
async function account(req) {
    const user = await User.findOne(identity(req)).select(fields).lean();
    check(user, "Sign in again.", 401);
    return user;
}
function profile(user) {
    const { name, avatar, username, cover, bio, createdAt } = user;
    return { name, avatar, username, cover, bio, createdAt, ...user.profile };
}
async function self(req) {
    const user = await account(req);
    return {
        profile: profile(user),
        email: user.email,
        methods: { google: !!user.googleId, github: !!user.githubId, password: !!user.password },
        settings: {
            privacy: { ...privacyDefaults, ...user.preferences?.privacy },
            media: { ...mediaDefaults, ...user.preferences?.media },
            editor: user.preferences?.editor || {},
        },
        session: {
            signedIn: req.accountSession.authenticatedAt,
            expires: req.accountSession.expiresAt,
        },
    };
}
export async function getAccount(req, res) {
    res.json(await self(req));
}
export async function published(req, res) {
    const user = await User.findOne({
        username: req.params.username.toLowerCase(),
        "preferences.privacy.public": true,
    })
        .select("name avatar bio createdAt +profile +username +cover +preferences")
        .lean();
    check(user, "Profile is private or unavailable.", 404);
    const out = profile(user),
        privacy = { ...privacyDefaults, ...user.preferences.privacy };
    for (const [flag, fields] of Object.entries({
        showLinks: ["github", "linkedin", "portfolio"],
        showLocation: ["location"],
        showOrganization: ["organization"],
        showSkills: ["skills"],
    }))
        if (!privacy[flag]) for (const key of fields) delete out[key];
    res.json(out);
}
export async function update(req, res) {
    const fields = validateProfile(req.body);
    await User.updateOne(identity(req), { $set: fields });
    res.json(await self(req));
}
export async function getPreferences(req, res) {
    const user = await User.findOne(identity(req)).select("+preferences").lean();
    check(user, "Sign in again.", 401);
    res.json({
        editor: user.preferences?.editor || {},
        media: { ...mediaDefaults, ...user.preferences?.media },
    });
}
export async function settings(req, res) {
    const fields = validatePreferences(req.body);
    await User.updateOne(identity(req), { $set: fields });
    refresh(req.user._id);
    req.app.locals.workspaceSockets?.preferences(req.user._id);
    res.json(await self(req));
}
export async function image(req, res) {
    const { kind } = req.params;
    check(["avatar", "cover"].includes(kind));
    const value =
        req.method === "DELETE"
            ? ""
            : await picture(req.body, kind, req.get("content-type")?.split(";")[0]);
    await User.updateOne(identity(req), { $set: { [kind]: value } });
    res.json(await self(req));
}
export async function dashboard(req, res) {
    res.json(await analytics(req.user._id));
}
async function prove(req) {
    const user = await account(req);
    if (user.password) {
        const password = req.body.currentPassword;
        check(
            typeof password === "string" &&
                password.length > 0 &&
                Buffer.byteLength(password) <= 72 &&
                (await bcrypt.compare(password, user.password)),
            "Current password was not accepted.",
            403,
        );
    } else {
        check(
            (user.googleId || user.githubId) &&
                Date.now() - req.accountSession.authenticatedAt < 300000,
            "Sign in again with your provider within five minutes of this action.",
            403,
        );
    }
    return user;
}
async function rotate(req, res, changes, title) {
    const user = await User.findOneAndUpdate(
        identity(req),
        {
            ...changes,
            $inc: { sessionVersion: 1 },
            $unset: {
                resetPasswordToken: 1,
                resetPasswordExpires: 1,
                emailChange: 1,
                ...changes.$unset,
            },
        },
        { returnDocument: "after" },
    ).select("sessionVersion");
    check(user, "Session changed. Sign in again.", 401);
    generateToken(res, user, req.accountSession.authenticatedAt);
    await safe(
        Notification.create({
            recipient: user._id,
            type: "security",
            title,
            message: "Other sessions have been revoked.",
            key: code(),
            removeAt: expiry(),
        }),
    );
    req.app.locals.workspaceSockets?.revokeUser(user._id);
    res.json({ success: true });
}
export async function password(req, res) {
    keys(req.body, ["currentPassword", "password"]);
    const user = await prove(req);
    const p = req.body.password;
    check(
        typeof p === "string" && p.length >= 8 && Buffer.byteLength(p) <= 72,
        "Use at least 8 characters and at most 72 bytes.",
    );
    check(!user.password || p !== req.body.currentPassword, "Choose a different password.");
    await rotate(
        req,
        res,
        { $set: { password: await bcrypt.hash(p, 12), provider: "local" } },
        "Password changed",
    );
}
export async function revoke(req, res) {
    await rotate(req, res, {}, "Signed out other sessions");
}
export async function unlink(req, res) {
    keys(req.body, ["currentPassword", "provider"]);
    const user = await prove(req);
    const { provider } = req.body;
    check(
        ["github", "google"].includes(provider) && user[provider + "Id"],
        "Provider is not connected.",
    );
    check(user.password, "Set a password before disconnecting a provider.", 409);
    await rotate(
        req,
        res,
        { $unset: { [provider + "Id"]: 1 }, $set: { provider: "local" } },
        "Sign-in method disconnected",
    );
}
const digest = (s) => createHash("sha256").update(s).digest("hex");
export async function requestEmail(req, res) {
    keys(req.body, ["email", "currentPassword"]);
    const user = await prove(req);
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    check(
        email !== user.email &&
            email.length <= 254 &&
            /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email),
        "Enter a different valid email address.",
    );
    check(mailConfigured, "Email delivery is not configured.", 503);
    const value = code(),
        hash = digest(value);
    await User.updateOne(identity(req), {
        $set: { emailChange: { hash, email, expires: new Date(Date.now() + 600000) } },
    });
    try {
        await mail.sendMail({
            from: process.env.EMAIL_FROM,
            to: email,
            subject: "Verify your CodeCollab email",
            text:
                "Enter this verification code in CodeCollab within 10 minutes. Never share it.\n\n" +
                value,
        });
    } catch {
        await User.updateOne(
            { ...identity(req), "emailChange.hash": hash },
            { $unset: { emailChange: 1 } },
        );
        check(false, "Verification email could not be sent.", 503);
    }
    res.json({ success: true });
}
export async function confirmEmail(req, res) {
    keys(req.body, ["code", "currentPassword"]);
    await prove(req);
    check(
        typeof req.body.code === "string" && /^[a-f0-9]{36}$/.test(req.body.code),
        "Invalid code.",
    );
    const user = await User.findOneAndUpdate(
        {
            ...identity(req),
            "emailChange.hash": digest(req.body.code),
            "emailChange.expires": { $gt: new Date() },
        },
        { $unset: { emailChange: 1 } },
        { returnDocument: "before" },
    ).select("+emailChange");
    check(user, "Invalid or expired code.", 400);
    await rotate(req, res, { $set: { email: user.emailChange.email } }, "Email address updated");
}
export async function download(req, res) {
    const data = await self(req);
    data.notifications = await preferences(req.user._id);
    data.statistics = await analytics(req.user._id);
    delete data.statistics.recentProjects;
    data.projects = await Project.find({
        $or: [{ owner: req.user._id }, { members: req.user._id }],
    })
        .select("name createdAt language")
        .lean();
    data.rooms = await Room.find({ $or: [{ host: req.user._id }, { participants: req.user._id }] })
        .select("name createdAt language status")
        .lean();
    res.attachment("codecollab-account.json").json(data);
}
export async function ownership(req, res) {
    const id = req.user._id;
    const [projects, rooms] = await Promise.all([
        Project.find({ owner: id }).select("name members").populate("members", "name"),
        Room.find({ host: id }).select("name participants").populate("participants", "name"),
    ]);
    res.json([
        ...projects.map((p) => ({
            kind: "project",
            id: p._id,
            name: p.name,
            candidates: p.members,
        })),
        ...rooms.map((r) => ({
            kind: "room",
            id: r._id,
            name: r.name,
            candidates: r.participants.filter((u) => !id.equals(u._id)),
        })),
    ]);
}
export async function transfer(req, res) {
    keys(req.body, ["kind", "id", "target", "currentPassword", "confirm"]);
    const { _id: user } = await prove(req);
    const { kind, id, target, confirm } = req.body;
    check(
        confirm === "TRANSFER" &&
            ["project", "room"].includes(kind) &&
            [id, target].every((v) => typeof v === "string" && /^[0-9a-f]{24}$/.test(v)) &&
            !user.equals(target) &&
            (await User.exists({ _id: target })),
        "Confirm transfer to an existing collaborator.",
    );
    const entity =
        kind === "project"
            ? await Project.findOneAndUpdate(
                  { _id: id, owner: user, members: target },
                  { $set: { owner: target }, $pull: { members: target } },
              )
            : await Room.findOneAndUpdate(
                  { _id: id, host: user, participants: target, blocked: { $ne: target } },
                  { $set: { host: target }, $pull: { viewers: target, coHosts: target } },
              );
    check(entity, "Only an existing collaborator can take ownership.", 409);
    await activity(user, "Permission", "Transferred ownership", { [kind]: entity });
    await notify({
        sender: user,
        recipient: target,
        type: "security",
        title: "You now own this " + kind,
        message: entity.name,
        [kind]: id,
    });
    if (kind === "room") await req.app.locals.workspaceSockets?.refresh(id);
    res.json({ success: true });
}
export async function remove(req, res) {
    keys(req.body, ["currentPassword", "confirm"]);
    check(req.body.confirm === "DELETE MY ACCOUNT", "Type DELETE MY ACCOUNT to confirm.");
    const { _id: id } = await prove(req);
    check(
        !(await Project.exists({ owner: id })) && !(await Room.exists({ host: id })),
        "Transfer all owned projects and hosted rooms first.",
        409,
    );
    const removed = await User.findOneAndDelete(identity(req));
    check(removed, "Sign in again.", 401);
    req.app.locals.workspaceSockets?.revokeUser(id);
    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
    });
    await Promise.all([
        Project.updateMany({ members: id }, { $pull: { members: id } }),
        Room.updateMany(
            { $or: [{ participants: id }, { joinRequests: id }] },
            {
                $pull: {
                    participants: id,
                    coHosts: id,
                    viewers: id,
                    writers: id,
                    joinRequests: id,
                    writeRequests: id,
                },
            },
        ),
        Notification.deleteMany({ recipient: id }),
        Preferences.deleteOne({ _id: id }),
        Invitation.deleteMany({ $or: [{ recipient: id }, { sender: id }] }),
        Execution.deleteMany({ kind: "run", user: id, shared: false }),
    ]);
    res.json({ success: true });
}
