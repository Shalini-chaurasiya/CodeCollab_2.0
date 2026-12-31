import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Room from "../models/Room.js";
import Notification, { Invitation } from "../models/Notification.js";
import token from "../utils/generateToken.js";
import { change } from "../controllers/messageController.js";
import { notify } from "../services/notificationService.js";

test("recipient isolation, invitations, chat, permission changes and activity", async (t) => {
    Object.assign(process.env, {
        CLIENT_URL: "http://localhost:5173",
        JWT_SECRET: randomUUID(),
        SESSION_SECRET: randomUUID(),
        GOOGLE_CLIENT_ID: "test",
        GOOGLE_CLIENT_SECRET: "test",
    });
    const app = (await import("../app.js")).default;
    const db = "cc_notify_" + randomUUID().replaceAll("-", "");
    await mongoose.connect("mongodb://127.0.0.1:27017/" + db);
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(async () => {
        server.close();
        if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Promise.all([Notification.init(), Invitation.init()]);
    const users = await User.create(
        ["Ava", "Imani", "Max"].map((name) => ({ name, email: name + "@example.invalid" })),
    );
    const [host, member, other] = users;
    const cookies = users.map((user) => "token=" + token({ cookie() {} }, user));
    const base = "http://127.0.0.1:" + server.address().port + "/api";
    const url = "/notifications";
    async function request(who, path = "", method = "GET", body, status = 200) {
        const r = await fetch(base + (path.startsWith("!") ? path.slice(1) : url + path), {
            method,
            headers: { Cookie: cookies[who] || "", "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        const data = await r.json();
        assert.equal(r.status, status, path + " " + data.message);
        return data;
    }
    const project = await Project.create({ owner: host._id, name: "Team", language: "JavaScript" });
    const room = await Room.create({
        host: host._id,
        participants: [host._id],
        projectId: project._id,
        name: "Study",
        roomCode: "TEST1234",
        language: "javascript",
        visibility: "restricted",
    });
    const invite = (kind = "project", email = member.email, status = 201, who = 0) =>
        request(
            who,
            "/invitations",
            "POST",
            { kind, email, resource: kind === "project" ? project._id : room._id },
            status,
        );
    const decide = (who, id, action, status = 200) =>
        request(who, "/invitations/" + id, "POST", { action }, status);
    await request(-1, "", "GET", undefined, 401);
    await invite("project", member.email, 403, 2);
    const first = await invite();
    await invite("project", member.email, 409);
    const list = await request(1);
    assert.equal(list.unread, 1);
    assert.equal(list.rows[0].destination, "/dashboard/invitations?invite=" + first.id);
    const path = "/" + list.rows[0]._id;
    await request(2, path, "PATCH", {}, 404);
    await request(2, path, "DELETE", undefined, 404);
    await decide(2, first.id, "accept", 404);
    await Promise.all([decide(1, first.id, "accept"), decide(1, first.id, "accept")]);
    await decide(1, first.id, "accept");
    assert.equal((await Project.findById(project._id)).members.length, 1);
    assert.equal((await request(0, "/activity?scope=shared")).rows.length, 1);
    assert.equal((await request(1, "/activity?scope=personal&q=joined")).rows.length, 1);
    assert.equal((await request(2, "/activity")).rows.length, 0);
    await Project.updateOne({ _id: project._id }, { $pull: { members: member._id } });
    assert.equal((await request(1, "/activity")).rows.length, 0);
    await request(1, path, "PATCH", {});
    assert.equal((await request(1)).unread, 0);
    await request(1, "/all", "DELETE");
    assert.equal((await request(1)).rows.length, 0);
    const second = await invite("room");
    await decide(1, second.id, "decline");
    await decide(1, second.id, "accept", 409);
    const third = await invite("room");
    await Invitation.updateOne({ _id: third.id }, { expiresAt: new Date(0) });
    await decide(1, third.id, "accept", 409);
    assert.equal((await request(1, "/invitations?status=expired")).rows.length, 1);
    const fourth = await invite("room");
    await decide(0, fourth.id, "cancel");
    await decide(1, fourth.id, "accept", 409);
    const fifth = await invite("room");
    await decide(1, fifth.id, "accept");
    assert.ok(await Room.exists({ _id: room._id, participants: member._id }));
    await request(1, "/settings", "PATCH", { video: false, badge: false });
    await request(1, "/settings", "PATCH", { security: false }, 400);
    await invite("video");
    assert.equal(await Notification.countDocuments({ type: "video" }), 0);
    assert.equal((await request(1)).settings.badge, false);
    const input = { clientId: "hello", content: "@Imani secret text" };
    for (let i = 0; i < 2; i++)
        await change("send", String(room._id), String(host._id), input, () => {});
    assert.equal(await Notification.countDocuments({ type: "mention", recipient: member._id }), 1);
    assert.ok(!JSON.stringify(await request(1)).includes("secret text"));
    const record = {
        sender: host._id,
        recipient: member._id,
        title: "Access",
        type: "security",
        key: "once",
    };
    await Promise.all([notify(record), notify(record)]);
    assert.equal(await Notification.countDocuments({ key: "once" }), 1);
    await request(1, "/all", "PATCH", {});
    assert.equal((await request(1)).unread, 0);
    const roomRoute = "!/rooms/" + room._id;
    await request(2, "!/rooms/join", "POST", { roomCode: "TEST1234" }, 202);
    assert.ok((await request(0)).rows.some((r) => r.type === "request"));
    await request(0, roomRoute + "/requests/" + other._id + "/reject", "PATCH", {});
    assert.ok((await request(2)).rows.some((r) => r.title === "Join request rejected"));
    await request(0, roomRoute + "/studio/manage", "POST", {
        action: "viewer",
        target: String(member._id),
    });
    assert.ok(
        (await request(1)).rows.some((r) => r.type === "security" && r.title.includes("viewer")),
    );
    await request(0, roomRoute + "/studio/invite-board", "POST", {});
    await request(0, roomRoute + "/studio/teaching", "POST", { action: "restrict" });
    for (const type of ["board", "lecture"])
        assert.ok((await request(1)).rows.some((r) => r.type === type));
});
