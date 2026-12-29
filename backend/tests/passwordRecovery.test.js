import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";

test("password recovery through the auth routes", async (t) => {
    const dbName = "codecollab_test_" + randomUUID().replaceAll("-", "");
    Object.assign(process.env, {
        CLIENT_URL: "http://localhost:5173",
        SMTP_HOST: "mail.invalid", SMTP_PORT: "587",
        SMTP_USER: "", SMTP_PASS: "", EMAIL_FROM: "test@example.invalid",
        JWT_SECRET: randomUUID(), SESSION_SECRET: randomUUID(),
        GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test",
        GOOGLE_CALLBACK_URL: "http://localhost:5000/api/auth/google/callback",
        RESET_PASSWORD_EXPIRES_IN: "15"
    });
    const { default: app } = await import("../app.js");
    const { default: User } = await import("../models/User.js");
    const { default: mail } = await import("../config/mail.js");
    const outbox = [];
    mail.sendMail = async message => outbox.push(message);
    await mongoose.connect("mongodb://127.0.0.1:27017/" + dbName);
    t.after(async () => {
        try {
            if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
        } finally {
            await mongoose.disconnect();
        }
    });
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    t.after(() => server.close());
    const base = "http://127.0.0.1:" + server.address().port + "/api/auth/";
    const post = (path, data) => fetch(base + path, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    });
    const email = "test@example.invalid";
    const password = randomUUID();
    const registered = await post("register", { name: "Test User", email, password });
    assert.equal(registered.status, 201);
    const cookie = registered.headers.get("set-cookie").split(";")[0];
    const session = () => fetch(base + "me", { headers: { cookie } });
    assert.equal((await session()).status, 200);
    const forgot = address => post("forgot-password", { email: address });
    const unknown = await forgot("missing@example.invalid");
    assert.equal(outbox.length, 0);
    const request = await forgot(email.toUpperCase());
    assert.equal(request.status, 200);
    assert.deepEqual(await request.json(), await unknown.json());
    function latestLink() {
        const message = outbox.at(-1);
        assert.equal(message.to, email);
        const url = new URL(message.text.match(/http[^\s]+/)[0]);
        assert.equal(url.origin, process.env.CLIENT_URL);
        assert.match(url.pathname, /^\/reset-password\/[a-f0-9]{64}$/);
        assert.ok(message.html.includes(url.href));
        return url.pathname.slice(1);
    }
    const next = { password: randomUUID() };
    const expired = latestLink();
    await User.updateOne({ email }, { $set: { resetPasswordExpires: new Date(0) } });
    assert.equal((await post(expired, next)).status, 400);
    await forgot(email);
    const path = latestLink();
    assert.equal((await post(path, { password: "short" })).status, 400);
    assert.equal((await post(path, next)).status, 200);
    assert.equal((await post(path, next)).status, 400);
    assert.equal((await session()).status, 401);
    assert.equal((await post("login", { email, password })).status, 401);
    const login = await post("login", { email, ...next });
    assert.equal(login.status, 200);
    const fresh = login.headers.get("set-cookie").split(";")[0];
    assert.equal((await fetch(base + "me", { headers: { cookie: fresh } })).status, 200);
});

