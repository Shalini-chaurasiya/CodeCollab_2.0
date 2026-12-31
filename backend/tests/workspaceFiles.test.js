import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Project from "../models/Project.js";
import File from "../models/File.js";
import generateToken from "../utils/generateToken.js";

test("workspace files require membership, active room and current revision", async (t) => {
    const dbName = "codecollab_files_test_" + randomUUID().replaceAll("-", "");
    Object.assign(process.env, {
        GOOGLE_CLIENT_ID: "test",
        GOOGLE_CLIENT_SECRET: "test",
        SESSION_SECRET: randomUUID(),
        JWT_SECRET: randomUUID(),
        CLIENT_URL: "http://localhost:5173",
    });
    const { default: app } = await import("../app.js");
    await mongoose.connect("mongodb://127.0.0.1:27017/" + dbName);
    t.after(async () => {
        try {
            if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
        } finally {
            await mongoose.disconnect();
        }
    });
    await File.init();
    const users = await User.create(
        ["host", "member", "outsider"].map((name) => ({ name, email: name + "@example.invalid" })),
    );
    const [host, member] = users;
    const project = await Project.create({
        name: "History project",
        language: "JavaScript",
        owner: host._id,
        members: [member._id],
    });
    const room = await Room.create({
        host: host._id,
        participants: [host._id, member._id],
        name: "Test",
        roomCode: "TEST1234",
        language: "javascript",
        projectId: project._id,
    });
    const cookies = users.map((u) => "token=" + generateToken({ cookie() {} }, u));
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => server.close());
    const base = "http://127.0.0.1:" + server.address().port + "/api/rooms/" + room._id + "/files";
    async function request(who, method, path, status, data) {
        const response = await fetch(base + path, {
            method,
            headers: { cookie: cookies[who] || "", "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        const body = await response.json();
        assert.equal(response.status, status, method + " " + path + " " + body.message);
        return body.data;
    }
    await request(-1, "GET", "", 401);
    await request(2, "GET", "", 404);
    const roomResult = await fetch(base.slice(0, -6), { headers: { cookie: cookies[1] } });
    const details = (await roomResult.json()).room;
    assert.equal(details.members.length, 2);
    assert.ok(details.members.every((m) => m.name && !m.email));
    assert.equal(details.roomCode, undefined);
    const { file } = await request(0, "POST", "", 201, { name: "main.js", content: "one" });
    const path = "/" + file._id;
    assert.equal((await request(1, "GET", "", 200)).files.length, 1);
    assert.equal((await request(1, "GET", path, 200)).file.content, "one");
    await request(1, "PATCH", path, 200, { content: "two", revision: 0 });
    await request(0, "PATCH", path, 409, { content: "lost", revision: 0 });
    const renamed = await request(0, "PATCH", path + "/rename", 200, {
        name: "main.ts",
        revision: 1,
    });
    assert.equal(renamed.file.content, "two");
    await request(1, "DELETE", path, 409, { revision: 1 });
    await request(1, "DELETE", path, 200, { revision: 2 });
    const { file: folder } = await request(0, "POST", "", 201, { name: "src", kind: "folder" });
    const { file: child } = await request(1, "POST", "", 201, {
        name: "src",
        parentId: folder._id,
    });
    await request(1, "POST", "", 409, { name: "SRC", parentId: folder._id });
    await request(1, "POST", "", 400, { name: "invalid", parentId: child._id });
    await request(0, "DELETE", "/" + folder._id, 409, { revision: 0 });
    await request(1, "DELETE", "/" + child._id, 200, { revision: 0 });
    await request(0, "DELETE", "/" + folder._id, 200, { revision: 0 });
    const trash = await request(1, "GET", "/trash", 200);
    assert.ok(trash.files.some((row) => row._id === file._id));
    await request(1, "POST", path + "/restore", 200, {});
    const versions = await request(0, "GET", path + "/versions", 200);
    assert.equal(versions.versions[0].content, "one");
    const { file: dir } = await request(0, "POST", "", 201, { kind: "folder", name: "lib" });
    const { file: nested } = await request(0, "POST", "", 201, {
        kind: "folder",
        name: "nested",
        parentId: dir._id,
    });
    await request(0, "POST", "/" + dir._id + "/transfer", 409, {
        revision: 0,
        parentId: nested._id,
    });
    await request(2, "GET", path + "/versions", 404);
    await request(1, "POST", path + "/transfer", 200, {
        revision: versions.revision,
        parentId: nested._id,
    });
    const copy = await request(1, "POST", "/" + dir._id + "/transfer", 201, {
        revision: 0,
        copy: true,
        parentId: null,
    });
    assert.equal(copy.file.name, "lib-copy");
    assert.equal(copy.file.copied.length, 3);
    await request(1, "DELETE", "/" + copy.file._id, 409, {
        revision: 0,
        recursive: true,
        expected: [copy.file._id],
    });
    await request(1, "DELETE", "/" + copy.file._id, 200, {
        revision: 0,
        recursive: true,
        expected: copy.file.copied,
    });
    await request(0, "DELETE", "/" + dir._id, 200, { revision: 0, recursive: true });
    await request(1, "GET", path, 404);
    await request(1, "POST", "/" + dir._id + "/restore", 200, {});
    assert.equal((await request(1, "GET", path, 200)).file.content, "two");
    const history = path + "/versions";
    await Project.updateOne({ _id: project._id }, { $pull: { members: member._id } });
    await request(1, "GET", history, 403);
    await request(1, "POST", history, 403, { name: "Forbidden" });
    await Project.updateOne({ _id: project._id }, { $addToSet: { members: member._id } });
    const current = await request(0, "GET", history, 200);
    const body = {
        revision: current.revision,
        name: "Milestone",
        description: "Reviewed together",
    };
    const saved = await request(1, "POST", history, 200, body);
    assert.equal((await request(1, "POST", history, 200, body)).id, saved.id);
    const manual = await request(0, "GET", history + "?type=manual&q=reviewed", 200);
    assert.equal(manual.total, 1);
    assert.equal(manual.versions[0].creator, String(member._id));
    assert.equal(manual.versions[0].size, 3);
    assert.equal(manual.versions[0].hash.length, 64);
    await request(1, "POST", history, 400, { ...body, name: " " });
    await request(2, "POST", history, 404, body);
    await request(-1, "GET", history, 401);
    await request(0, "GET", history + "?page=-1", 400);
    const original = current.versions[0];
    const restorePath = history + "/" + original.id + "/restore";
    await request(1, "POST", restorePath, 403, body);
    await Room.updateOne({ _id: room._id }, { $addToSet: { viewers: member._id } });
    await request(1, "POST", history, 403, body);
    await request(0, "PATCH", path, 200, { content: "concurrent", revision: body.revision });
    await request(0, "POST", restorePath, 409, body);
    await request(0, "POST", restorePath, 200, { revision: body.revision + 1 });
    await mongoose.disconnect();
    await mongoose.connect("mongodb://127.0.0.1:27017/" + dbName);
    const restored = await request(0, "GET", history, 200);
    assert.equal(restored.content, "one");
    assert.equal(restored.versions[0].restoredFrom, original.id);
    assert.equal(restored.versions[1].content, "concurrent");
    assert.ok(restored.versions.some((row) => row.id === saved.id));
    assert.equal(restored.versions[1].creator, undefined);
    const conflict = await request(0, "POST", "", 201, { name: "temp.js", content: "deleted" });
    const trashPath = "/" + conflict.file._id;
    await request(0, "DELETE", trashPath, 200, { revision: 0 });
    await request(0, "GET", trashPath + "/versions", 404);
    const replacement = await request(0, "POST", "", 201, { name: "temp.js", content: "keep" });
    await request(0, "POST", trashPath + "/restore", 409, {});
    assert.equal((await request(0, "GET", "/" + replacement.file._id, 200)).file.content, "keep");
    // Two prior host restore attempts leave ten writes in this window.
    for (let i = 0; i < 10; i++) {
        await request(0, "POST", history, 200, {
            name: "Review " + i,
            revision: restored.revision,
        });
    }
    const firstPage = await request(0, "GET", history, 200);
    const secondPage = await request(0, "GET", history + "?page=2", 200);
    assert.equal(firstPage.versions.length, 10);
    const all = [...firstPage.versions, ...secondPage.versions];
    assert.equal(new Set(all.map((row) => row.id)).size, firstPage.total);
    assert.equal(all.find((row) => row.id === original.id).content, "one");
    const limited = await fetch(base + history, {
        method: "POST",
        headers: { cookie: cookies[0], "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Excess", revision: restored.revision }),
    });
    assert.equal(limited.status, 429);
    await Room.updateOne({ _id: room._id }, { status: "ended" });
    await request(0, "POST", history, 403, body);
    await request(0, "POST", "", 403, { name: "new.js" });
});
