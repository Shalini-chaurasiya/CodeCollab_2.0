import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Project from "../models/Project.js";
import File from "../models/File.js";
import Execution from "../models/ExecutionHistory.js";
import Notification, { Invitation } from "../models/Notification.js";
import { activity } from "../services/activityService.js";
import generate from "../utils/generateToken.js";

test("account settings, analytics, session rotation, private profiles and ownership", async (t) => {
    const db = "cc_account_" + randomUUID().replaceAll("-", "");
    Object.assign(process.env, {
        JWT_SECRET: randomUUID(),
        SESSION_SECRET: randomUUID(),
        GOOGLE_CLIENT_ID: "test",
        GOOGLE_CLIENT_SECRET: "test",
        CLIENT_URL: "http://localhost:5173",
        SMTP_HOST: "example.invalid",
        SMTP_PORT: "587",
        SMTP_USER: "",
        SMTP_PASS: "",
        EMAIL_FROM: "test@example.invalid",
    });
    const app = (await import("../app.js")).default;
    const mail = (await import("../config/mail.js")).default;
    const out = [];
    mail.sendMail = async (msg) => out.push(msg);
    await mongoose.connect("mongodb://127.0.0.1:27017/" + db);
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(async () => {
        server.close();
        if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await User.init();
    const currentPassword = randomUUID();
    const [first, other, oauth] = await User.create([
        {
            name: "Amy",
            email: "a@example.invalid",
            password: await bcrypt.hash(currentPassword, 5),
        },
        { name: "Bert", email: "b@example.invalid" },
        { name: "Carla", email: "c@example.invalid", provider: "google", googleId: "test-private" },
    ]);
    const cookies = [first, other, oauth].map((u) => "token=" + generate({ cookie() {} }, u));
    cookies[3] = cookies[0];
    cookies[4] = "token=" + generate({ cookie() {} }, oauth, Date.now() - 600000);
    const base = "http://127.0.0.1:" + server.address().port + "/api/account";
    async function request(n, path = "", method = "GET", body, status = 200) {
        const image = Buffer.isBuffer(body);
        const res = await fetch(base + path, {
            method,
            headers: {
                cookie: cookies[n] || "",
                "Content-Type": image ? "image/png" : "application/json",
            },
            body: image ? body : JSON.stringify(body),
        });
        const data = await res.json();
        assert.equal(res.status, status, method + " " + path + " " + data.message);
        const cookie = res.headers.get("set-cookie");
        if (cookie) cookies[n] = cookie.split(";")[0];
        return data;
    }
    await request(-1, "/profile", "PATCH", { name: "hack" }, 401);
    await request(0, "/profile", "PATCH", { username: "amy", sessionVersion: 2 }, 400);
    await request(0, "/profile", "PATCH", { github: "https://github.com.example.org" }, 400);
    await request(0, "/profile", "PATCH", { portfolio: "javascript:bad" }, 400);
    const updated = await request(0, "/profile", "PATCH", {
        username: "Amy-dev",
        role: "Engineer",
        location: "Delhi",
        skills: ["C++", "Go"],
        bio: "Developer",
    });
    assert.equal(updated.profile.username, "amy-dev");
    assert.equal(updated.methods.password, true);
    await request(1, "/profile", "PATCH", { username: "AMY-dev" }, 409);
    await request(-1, "/public/amy-dev", "GET", undefined, 404);
    await request(0, "/preferences", "PATCH", { editor: { fontSize: 0 } }, 400);
    await request(0, "/preferences", "PATCH", {
        privacy: { public: true, invitations: false },
        editor: { fontSize: 18, formatOnSave: true },
        media: { camera: false },
    });
    const publicView = await request(-1, "/public/amy-dev");
    assert.equal(publicView.location, undefined);
    assert.equal(publicView.email, undefined);
    assert.equal(publicView.role, "Engineer");
    assert.equal((await request(0, "/preferences")).editor.fontSize, 18);
    assert.equal((await request(0)).settings.media.camera, false);
    await request(0, "/images/avatar", "PUT", Buffer.from("not an image"), 400);
    const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: "blue" } })
        .png()
        .toBuffer();
    assert.match(
        (await request(0, "/images/avatar", "PUT", png)).profile.avatar,
        /^data:image\/webp/,
    );
    assert.equal((await request(0, "/images/avatar", "DELETE")).profile.avatar, "");
    const project = await Project.create({ name: "Work", owner: first._id, members: [other._id] });
    await Project.create({ name: "Member", owner: other._id, members: [first._id] });
    const room = await Room.create({
        projectId: project._id,
        name: "Demo",
        roomCode: "DEMO1234",
        language: "javascript",
        host: first._id,
        participants: [first._id, other._id],
    });
    await File.create({
        roomId: room._id,
        name: "test.js",
        nameKey: "test.js",
        createdBy: first._id,
        updatedBy: first._id,
        versions: [
            { type: "manual", creator: first._id },
            { type: "manual", creator: first._id, restoredFrom: "other" },
        ],
    });
    await Execution.create({
        room: room._id,
        user: first._id,
        kind: "run",
        data: { output: "do not expose" },
    });
    await Notification.create({
        recipient: first._id,
        key: "sample",
        removeAt: new Date(Date.now() + 60000),
    });
    await Invitation.create({
        kind: "room",
        resource: room._id,
        recipient: first._id,
        expiresAt: new Date(Date.now() + 60000),
    });
    await activity(first._id, "Project", "Created", { project });
    const stats = await request(0, "/stats");
    for (const key of [
        "owned",
        "shared",
        "hosted",
        "active",
        "collaborators",
        "runs",
        "checkpoints",
        "pending",
        "unread",
    ])
        assert.equal(stats[key], 1, key);
    assert.equal(stats.joined, 0);
    assert.equal(stats.weekly.at(-1).count, 1);
    assert.equal((await request(1, "/stats")).runs, 0);
    assert.ok(!JSON.stringify(await request(0, "/export")).includes("do not expose"));
    await request(2, "/unlink", "POST", { provider: "google" }, 409);
    await request(4, "", "DELETE", { confirm: "DELETE MY ACCOUNT" }, 403);
    assert.ok(!JSON.stringify(await request(2)).includes("test-private"));
    await request(2, "/password", "POST", { password: currentPassword });
    await request(2, "/unlink", "POST", { currentPassword, provider: "google" });
    assert.equal((await request(2)).methods.google, false);
    await request(0, "/revoke", "POST", {});
    await request(3, "", "GET", undefined, 401);
    await request(
        0,
        "/password",
        "POST",
        { currentPassword: "wrong", password: randomUUID() },
        403,
    );
    const password = randomUUID();
    await request(0, "/password", "POST", { currentPassword, password });
    const proof = { currentPassword: password };
    await request(0, "/email", "POST", { ...proof, email: "fresh@example.invalid" });
    assert.equal((await request(0)).email, first.email);
    await request(0, "/email/confirm", "POST", { ...proof, code: out[0].text.split("\n").at(-1) });
    assert.equal((await request(0)).email, "fresh@example.invalid");
    await request(0, "", "DELETE", proof, 400);
    await request(0, "", "DELETE", { ...proof, confirm: "DELETE MY ACCOUNT" }, 409);
    for (const [kind, id] of [
        ["project", project._id],
        ["room", room._id],
    ])
        await request(0, "/transfer", "POST", {
            ...proof,
            kind,
            id,
            target: other._id,
            confirm: "TRANSFER",
        });
    await request(0, "", "DELETE", { ...proof, confirm: "DELETE MY ACCOUNT" });
    assert.equal(await User.exists({ _id: first._id }), null);
    assert.ok(await Project.exists({ _id: project._id, owner: other._id }));
    assert.ok(await Room.exists({ _id: room._id, host: other._id }));
    assert.ok(await File.exists({ roomId: room._id }));
});
