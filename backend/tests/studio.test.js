import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import mongoose from "mongoose";
import User from "../models/User.js";
import Room from "../models/Room.js";
import generateToken from "../utils/generateToken.js";

test("studio permissions, short links, isolated board, notes and execution", async (t) => {
    Object.assign(process.env, {
        CLIENT_URL: "http://localhost:5173",
        SESSION_SECRET: randomUUID(),
        JWT_SECRET: randomUUID(),
        GOOGLE_CLIENT_ID: "test",
        GOOGLE_CLIENT_SECRET: "test",
        GOOGLE_CALLBACK_URL: "http://localhost/callback",
    });
    delete process.env.JUDGE0_URL;
    delete process.env.JUDGE0_TOKEN;
    delete process.env.JUDGE0_RAPIDAPI_KEY;
    delete process.env.OPENAI_API_KEY;
    const db = "cc_studio_" + randomUUID().replaceAll("-", "");
    await mongoose.connect("mongodb://127.0.0.1:27017/" + db);
    const app = (await import("../app.js")).default;
    const srv = app.listen(0, "127.0.0.1");
    const runner = createServer(async (req, res) => {
        let body = "";
        for await (const part of req) body += part;
        res.setHeader("Content-Type", "application/json");
        if (req.url === "/languages")
            return res.end(JSON.stringify([{ id: 154, name: "C++ (GCC 13)" }]));
        if (req.method === "POST") {
            const job = JSON.parse(body);
            assert.equal(job.enable_network, false);
            assert.equal(job.language_id, 154);
            assert.equal(job.cpu_time_limit, 3);
            return res.end(JSON.stringify({ token: "test-job" }));
        }
        res.end(
            JSON.stringify({
                status: { id: 3, description: "Accepted" },
                stdout: Buffer.from("5\n").toString("base64"),
                time: "0.01",
                memory: 123,
            }),
        );
    });
    t.after(async () => {
        srv.close();
        runner.close();
        if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    const people = await User.create(
        ["Host", "Member", "Other", "Guest"].map((name) => ({
            name,
            email: name + "@example.invalid",
        })),
    );
    const ids = people.map((u) => String(u._id));
    const cookies = people.map((u) => "token=" + generateToken({ cookie() {} }, u));
    const room = await Room.create({
        name: "Demo",
        host: ids[0],
        projectId: new mongoose.Types.ObjectId(),
        language: "cpp",
        participants: ids.slice(0, 3),
        roomCode: "TEST5678",
        visibility: "private",
    });
    const url = "http://127.0.0.1:" + srv.address().port + "/api/rooms/";
    async function api(i, path, data, status = 200, method) {
        const response = await fetch(
            url +
                (path === "join"
                    ? "join"
                    : room._id + "/" + (path === "files" ? "files" : "studio" + path)),
            {
                method: method || (data ? "POST" : "GET"),
                headers: { Cookie: cookies[i], "Content-Type": "application/json" },
                body: data ? JSON.stringify(data) : undefined,
            },
        );
        const result = await response.json();
        assert.equal(response.status, status, path + " " + result.message);
        return result;
    }
    await api(3, "", null, 403);
    await api(1, "/manage", { action: "lock" }, 403);
    await api(0, "/manage", { action: "viewer", target: ids[1] });
    await api(1, "files", { name: "blocked.cpp" }, 403);
    await api(1, "/board", {}, 403);
    await api(0, "/manage", { action: "editor", target: ids[1] });
    await api(1, "/board", {
        type: "draw",
        color: "#123abc",
        points: [
            [1, 1],
            [3, 3],
        ],
    });
    assert.equal((await api(0, "/board")).length, 1);
    const mark = {
        type: "highlight",
        color: "#ffee00",
        points: [
            [10, 20],
            [50, 70],
        ],
        width: 6,
        page: 2,
    };
    await api(1, "/board", { ...mark, width: 99 }, 400);
    await api(1, "/board", { ...mark, page: 51 }, 400);
    assert.equal((await api(1, "/board", mark)).data.page, 2);
    const clearPage = (i) =>
        fetch(url + room._id + "/studio/board/all?page=2", {
            method: "DELETE",
            headers: { Cookie: cookies[i] },
        });
    assert.equal((await clearPage(1)).status, 403);
    assert.equal((await clearPage(0)).status, 200);
    assert.equal((await api(0, "/board")).length, 1);
    const typed = { ...mark, type: "text", page: 50, label: "Lecture notes\n" + "π".repeat(140) };
    const quiz = { action: "create", question: "2+2?", choices: ["3", "4"], answer: 1 };
    await api(1, "/poll", quiz, 403);
    await api(0, "/poll", quiz);
    const poll = await api(1, "/poll");
    assert.equal(poll.answer, undefined);
    const vote = { action: "vote", index: 1, id: poll.id };
    await api(1, "/poll", vote);
    await api(1, "/poll", vote, 409);
    await api(0, "/poll", { action: "close", id: poll.id });
    assert.deepEqual((await api(1, "/poll")).counts, [0, 1]);
    const locked = await api(1, "/board", {
        ...typed,
        page: 4,
        style: { bold: true },
        angle: 45,
        locked: true,
    });
    assert.equal(locked.data.style.bold, true);
    await api(1, "/board/" + locked._id, { ...locked.data, version: 0 }, 409, "PATCH");
    await api(1, "/copy-page", { from: 4, to: 5 }, 403);
    await api(0, "/copy-page", { from: 4, to: 5 });
    await api(0, "/copy-page", { from: 4, to: 5 }, 409);
    const block = await api(1, "/board", typed);
    assert.equal(block.data.label, typed.label);
    const patch = (i, version, status, scale = 2) =>
        api(
            i,
            "/board/" + block._id,
            {
                ...typed,
                label: "Edited",
                points: [
                    [20, 20],
                    [20, 20],
                ],
                scale,
                version,
            },
            status,
            "PATCH",
        );
    await patch(2, 0, 403);
    await patch(1, 0, 400, 30);
    const moved = await patch(1, 0, 200);
    assert.equal(moved.data.label, "Edited");
    assert.equal(moved.data.scale, 2);
    await patch(0, 0, 409);
    const resized = await patch(0, 1, 200);
    const again = await api(
        1,
        "/board/" + block._id,
        { ...resized.data, style: { ...resized.data.style, size: null }, version: 2 },
        200,
        "PATCH",
    );
    assert.equal(again.data.style.size, undefined);
    await api(1, "/board/" + block._id, { ...again.data, version: 3, scale: 1.5 }, 200, "PATCH");
    assert.equal((await api(0, "")).boardPages, 50);
    await api(0, "/teaching", { action: "present", page: 50 });
    assert.equal((await api(1, "")).lessonPage, 50);
    await api(1, "/board", { ...typed, label: "a".repeat(2049) }, 400);
    assert.deepEqual(await api(0, "/slides"), []);
    await api(1, "/teaching", { action: "restrict" }, 403);
    await api(0, "/teaching", { action: "restrict" });
    await api(1, "/board", mark, 403);
    await api(1, "/board", typed, 403);
    await patch(1, 2, 403);
    await api(1, "/teaching", { action: "request" });
    assert.ok((await api(0, "")).requests.includes(ids[1]));
    await api(0, "/teaching", { action: "allow", target: ids[1] });
    await api(1, "/board", { ...mark, type: "angle" });
    await api(0, "/teaching", { action: "deny", target: ids[1] });
    await api(1, "/board", mark, 403);
    await api(1, "/board", typed, 403);
    await api(0, "/teaching", { action: "present", page: 3 });
    assert.equal((await api(1, "")).lessonPage, 3);
    await api(1, "/slides/1", { image: "" }, 403);
    await api(0, "/slides/1", { image: "javascript:bad" }, 400);
    await api(0, "/teaching", { action: "open" });
    const invite = await api(0, "/manage", { action: "invite" });
    await api(0, "/manage", { action: "lock" });
    await api(3, "join", { roomCode: invite.token }, 403);
    await api(0, "/manage", { action: "unlock" });
    await api(3, "join", { roomCode: invite.token });
    await api(0, "/manage", { action: "remove", target: ids[3] });
    await api(3, "join", { roomCode: invite.token }, 403);
    const interview = await api(0, "/interviews", {
        candidate: ids[1],
        minutes: 10,
        question: "Sum",
        difficulty: "Easy",
        cases: [{ input: "2 3", expected: "5" }],
    });
    await api(0, "/interviews/" + interview._id + "/notes", { notes: "private" });
    const visible = await api(1, "/interviews");
    assert.ok(!("notes" in visible[0].data) && !("cases" in visible[0].data));
    assert.equal((await api(2, "/interviews")).length, 0);
    const job = {
        language: "cpp",
        source: "int main(){}",
        name: "main.cpp",
        input: "",
        expected: "5",
    };
    const runURL = url + room._id + "/studio/runs";
    assert.equal((await fetch(runURL)).status, 401);
    assert.equal(
        (
            await fetch(runURL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(job),
            })
        ).status,
        401,
    );
    const malformed = await fetch(runURL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookies[1] },
        body: '{"source":"discard-me"',
    });
    assert.equal(malformed.status, 400);
    assert.ok(!(await malformed.text()).includes("discard-me"));
    await api(3, "/runs", job, 403);
    await api(1, "/runs", job, 503);
    await api(1, "/assist", { task: "Explain", source: "demo" }, 503);
    runner.listen(0, "127.0.0.1");
    await once(runner, "listening");
    process.env.JUDGE0_URL = "http://127.0.0.1:" + runner.address().port;
    assert.equal((await api(1, "/runs", job)).data.passed, true);
    assert.equal((await api(2, "/runs")).length, 0);
    await api(1, "/runs", { ...job, shared: true });
    const sharedRuns = await api(2, "/runs");
    assert.equal(sharedRuns.length, 1);
    assert.ok(sharedRuns[0].shared);
    assert.ok(!("input" in sharedRuns[0].data) && !("source" in sharedRuns[0].data));
    await api(1, "/runs", { ...job, shared: "yes" }, 400);
    await api(0, "/manage", { action: "viewer", target: ids[2] });
    await api(2, "/runs", job, 403);
    await api(0, "/manage", { action: "editor", target: ids[2] });
    for (let i = 0; i < 12; i++) await api(2, "/runs", { ...job, language: "bad" }, 400);
    await api(2, "/runs", job, 429);
    assert.equal((await api(1, "/interviews/" + interview._id + "/submit", job)).passed, 1);
    await api(0, "/manage", { action: "transfer", target: ids[2] });
    await api(0, "/manage", { action: "lock" }, 403);
});
