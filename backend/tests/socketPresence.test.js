import * as Y from "yjs";
import File from "../models/File.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Project from "../models/Project.js";
import generateToken from "../utils/generateToken.js";
import attachSockets from "../sockets/index.js";
import { connectRedis } from "../config/redis.js";

const { io } = createRequire(new URL("../../frontend/package.json", import.meta.url))(
    "socket.io-client",
);
function event(client, type, accept = () => true) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            client.off(type, handle);
            reject(new Error("Timeout waiting for " + type));
        }, 5000);
        function handle(data) {
            if (!accept(data)) return;
            clearTimeout(timer);
            client.off(type, handle);
            resolve(data);
        }
        client.on(type, handle);
    });
}
test("authenticated workspace presence", { timeout: 45000 }, async (t) => {
    const dbName = "codecollab_socket_test_" + randomUUID().replaceAll("-", "");
    const origin = "http://localhost:5173";
    Object.assign(process.env, {
        CLIENT_URL: origin,
        JWT_SECRET: randomUUID(),
        SESSION_SECRET: randomUUID(),
        GOOGLE_CLIENT_ID: "test",
        GOOGLE_CLIENT_SECRET: "test",
        GOOGLE_CALLBACK_URL: "http://localhost/callback",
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
    const server = createServer(app);
    const redis = process.env.REDIS_TEST_PORT && await connectRedis({
        NODE_ENV: "test",
        REDIS_ENABLED: "true",
        REDIS_URL: "redis://127.0.0.1:" + Number(process.env.REDIS_TEST_PORT),
        REDIS_PREFIX: randomUUID(),
    });
    app.locals.redis = redis;
    const sockets = attachSockets(server, app, redis);
    const clients = [];
    t.after(async () => {
        clients.forEach((c) => c.disconnect());
        await new Promise((resolve) => sockets.close(resolve));
        await redis?.close();
    });
    await redis?.waitForSubscriptions();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = "http://127.0.0.1:" + server.address().port;
    const health = await (await fetch(url + "/api/health")).json();
    assert.equal(health.redis, redis ? "ready" : "disabled");
    const [host, member, outsider] = await User.create(
        ["Host", "Member", "Pending"].map((name) => ({ name, email: name + "@example.invalid" })),
    );
    const project = await Project.create({
        name: "History project",
        language: "JavaScript",
        owner: host._id,
        members: [member._id],
    });
    const room = await Room.create({
        name: "Team",
        roomCode: "TEAM1234",
        projectId: project._id,
        language: "javascript",
        visibility: "restricted",
        host: host._id,
        participants: [host._id, member._id],
        joinRequests: [outsider._id],
    });
    const other = await Room.create({
        name: "Private",
        roomCode: "CODE1234",
        projectId: room.projectId,
        language: "javascript",
        host: host._id,
        participants: [host._id],
    });
    const roomId = String(room._id);
    const token = (user) => generateToken({ cookie() {} }, user);
    const sign = (id, expiresIn, version = 0) =>
        jwt.sign({ id, version }, process.env.JWT_SECRET, { expiresIn });
    const hostToken = token(host),
        memberToken = token(member);
    function client(value, source = origin, transport = "websocket") {
        const c = io(url, {
            forceNew: true,
            autoConnect: false,
            reconnection: false,
            transports: [transport],
            extraHeaders: { Origin: source, ...(value ? { Cookie: "token=" + value } : {}) },
        });
        clients.push(c);
        return c;
    }
    async function connect(value, transport) {
        const c = client(value, origin, transport);
        const ready = event(c, "connect");
        c.connect();
        await ready;
        return c;
    }
    const emit = (c, action, payload = { roomId }) =>
        c.timeout(3000).emitWithAck("room:" + action, payload);
    const join = (c, id = roomId) => emit(c, "join", { roomId: id });
    const rest = (path, method, value) =>
        fetch(url + "/api/" + path, { method, headers: { Cookie: "token=" + value } });
    await t.test("origin, absent, invalid, expired, revoked and unknown identities", async () => {
        for (const [value, source] of [
            [hostToken, "https://untrusted.invalid"],
            [null],
            ["invalid"],
            [sign(host._id, -1)],
            [sign(host._id, 60, 2)],
            [sign(new mongoose.Types.ObjectId(), 60)],
        ]) {
            const c = client(value, source);
            const blocked = event(c, "connect_error");
            c.connect();
            await blocked;
            c.disconnect();
        }
    });
    const a = await connect(hostToken, "polling");
    const b = await connect(memberToken);
    const second = await connect(memberToken);
    const pending = await connect(token(outsider));
    await t.test("private inbox invalidation reaches both tabs without a workspace join", async () => {
        let leaked = false;
        const leak = () => { leaked = true; };
        pending.on("inbox:changed", leak);
        const updated = [event(b,"inbox:changed"),event(second,"inbox:changed")];
        const response = await fetch(url+"/api/notifications/settings", {
            method:"PATCH",
            headers:{Cookie:"token="+memberToken,"Content-Type":"application/json"},
            body:JSON.stringify({badge:false}),
        });
        assert.equal(response.status,200);
        await Promise.all(updated);
        await new Promise(resolve=>setTimeout(resolve,80));
        pending.off("inbox:changed",leak);
        assert.equal(leaked,false);
        const prefs=await (await rest("notifications","GET",memberToken)).json();
        assert.equal(prefs.settings.badge,false);
    });
    await t.test("private and pending memberships rejected; no impersonation", async () => {
        assert.equal((await join(pending)).code, "DENIED");
        assert.equal((await join(b, String(other._id))).code, "DENIED");
        assert.equal((await join(b, "invalid")).code, "INVALID_ROOM");
        assert.equal(
            (await emit(b, "join", { roomId, userId: String(host._id) })).code,
            "INVALID_ROOM",
        );
        assert.equal((await emit(b, "join", null)).code, "INVALID_ROOM");
    });
    await t.test("join, idempotence, separate users and tabs", async () => {
        const joined = event(a, "room:joined");
        const first = await join(a);
        assert.equal(first.count, 1);
        assert.equal((await joined).hostId, String(host._id));
        assert.equal((await join(a)).count, 1);
        const update = event(a, "room:presence", (p) => p.count === 2);
        assert.equal((await join(b)).userId, String(member._id));
        const state = await update;
        assert.deepEqual(Object.keys(state.online[0]).sort(), ["avatar", "id", "name"]);
        assert.deepEqual(Object.keys(state.members[0]).sort(), ["avatar", "id", "name", "role"]);
        assert.equal((await join(second)).count, 2);
        const stillHere = event(a, "room:presence");
        second.disconnect();
        assert.equal((await stillHere).count, 2);
    });
    await t.test(
        "concurrent Yjs typing, cursor identity, persistence and stale writes",
        async () => {
            const file = await File.create({
                roomId,
                name: "demo.js",
                nameKey: "demo.js",
                content: "base",
                createdBy: host._id,
                updatedBy: host._id,
            });
            const fileId = String(file._id);
            const open = (c) => c.timeout(4000).emitWithAck("editor:open", { roomId, fileId });
            const write = (c, epoch, update) =>
                c.timeout(4000).emitWithAck("editor:update", { roomId, fileId, epoch, update });
            assert.equal((await open(pending)).success, false);
            const [first, second] = await Promise.all([open(a), open(b)]);
            assert.ok(first.success && second.success);
            assert.equal(first.epoch, second.epoch);
            const cursor = event(a, "editor:cursor", (p) => !p.clear);
            const activity = event(a, "editor:activity", row => row.peer === b.id && row.head === 2);
            b.emit("editor:cursor", { fileId, anchor: 0, head: 2, line: 1, userId: String(host._id) });
            const row = await activity;
            assert.equal(row.userId, String(member._id));
            assert.equal(row.fileId, fileId);
            assert.equal(row.line, 1);
            const snapshot = c => c.timeout(3000).emitWithAck("editor:activity", { roomId });
            assert.deepEqual(await snapshot(pending), []);
            assert.equal((await snapshot(a)).find(item => item.peer === b.id).head, 2);
            assert.equal((await cursor).userId, String(member._id));
            const docs = [new Y.Doc(), new Y.Doc()];
            const updates = docs.map((doc, index) => {
                Y.applyUpdate(doc, new Uint8Array(first.state));
                const text = doc.getText("code");
                assert.equal(text.toString(), "base");
                let delta;
                doc.once("update", (update) => {
                    delta = update;
                });
                text.insert(0, index ? "B" : "A");
                return delta;
            });
            await Room.updateOne({_id:roomId},{$set:{teaching:true,writers:[]}});
            try {
                assert.equal((await write(b,second.epoch,updates[1])).code,"DENIED");
                assert.equal((await rest("rooms/"+roomId+"/files","POST",memberToken)).status,403);
            } finally {
                await Room.updateOne({_id:roomId},{$set:{teaching:false}});
            }
            const ready=Promise.withResolvers(),release=Promise.withResolvers();
            const provider=createServer(async(req,res)=>{
                if(req.url==="/languages")return res.end(JSON.stringify([{id:175,name:"JavaScript (Node.js)"}]));
                if(req.method==="POST"){
                    let body="";for await(const chunk of req)body+=chunk;
                    ready.resolve(JSON.parse(body));
                    await release.promise;
                    return res.end(JSON.stringify({token:"collab-test"}));
                }
                res.end(JSON.stringify({status:{id:3,description:"Accepted"},stdout:Buffer.from("private fixture").toString("base64")}));
            });
            await new Promise(resolve=>provider.listen(0,"127.0.0.1",resolve));
            t.after(()=>{release.resolve();provider.closeAllConnections();provider.close()});
            process.env.JUDGE0_URL="http://127.0.0.1:"+provider.address().port;
            delete process.env.JUDGE0_TOKEN;
            delete process.env.JUDGE0_RAPIDAPI_KEY;
            const job=fetch(url+"/api/rooms/"+roomId+"/studio/runs",{
                method:"POST",headers:{Cookie:"token="+hostToken,"Content-Type":"application/json"},
                body:JSON.stringify({language:"javascript",name:"demo.js",source:"base",input:"private input"})
            });
            const captured=await Promise.race([ready.promise,job.then(()=>{throw Error("Submission did not wait for provider")})]);
            assert.equal(Buffer.from(captured.source_code,"base64").toString(),"base");
            const recv = [event(a, "editor:update"), event(b, "editor:update")];
            const results = await Promise.all([
                write(a, first.epoch, updates[0]),
                write(b, first.epoch, updates[1]),
            ]);
            assert.ok(results.every((r) => r.success));
            const messages = await Promise.all(recv);
            docs.forEach((doc, i) => Y.applyUpdate(doc, new Uint8Array(messages[i].update)));
            const content = docs[0].getText("code").toString();
            assert.match(content, /^(AB|BA)base$/);
            assert.equal(docs[1].getText("code").toString(), content);
            release.resolve();
            const finished=await job;assert.equal(finished.status,200);
            assert.equal((await finished.json()).data.output,"private fixture");
            const persisted = await File.findById(fileId);
            assert.equal(persisted.content, content);
            assert.equal(persisted.revision, 2);
            assert.equal(persisted.yState, undefined);
            assert.equal(persisted.versions, undefined);
            const versions = await File.findById(fileId).select("+versions");
            assert.equal(versions.versions.length, 1);
            assert.equal(versions.versions[0].content, "base");
            const reloaded = await open(b);
            const fresh = new Y.Doc();
            Y.applyUpdate(fresh, new Uint8Array(reloaded.state));
            assert.equal(fresh.getText("code").toString(), content);
            assert.equal((await write(b, first.epoch, updates[1])).revision, 2);
            assert.equal((await write(b, first.epoch, Buffer.from([255]))).success, false);
            const response = await fetch(url + "/api/rooms/" + roomId + "/files/" + fileId, {
                method: "PATCH",
                headers: { Cookie: "token=" + hostToken, "Content-Type": "application/json" },
                body: JSON.stringify({ revision: 2, content: "replacement" }),
            });
            assert.equal(response.status, 200);
            assert.equal((await write(b, first.epoch, updates[1])).code, "CONFLICT");
            const afterPatch=await open(b);
            const reset=event(b,"editor:invalidate");
            const restored=await fetch(url+"/api/rooms/"+roomId+"/files/"+fileId+"/versions/"+versions.versions[0].id+"/restore",{
                method:"POST",headers:{Cookie:"token="+hostToken,"Content-Type":"application/json"},
                body:JSON.stringify({revision:3})
            });
            assert.equal(restored.status,200);
            await reset;
            assert.equal((await write(b,afterPatch.epoch,updates[1])).code,"CONFLICT");
            for(const peer of [a,b]){
                const result=await open(peer);
                assert.notEqual(result.epoch,afterPatch.epoch);
                const doc=new Y.Doc();
                Y.applyUpdate(doc,new Uint8Array(result.state));
                assert.equal(doc.getText("code").toString(),"base");
                doc.destroy();
            }
            for (const doc of [...docs, fresh]) doc.destroy();
        },
    );
    await t.test("eight concurrent editor clients persist each delta exactly once", async () => {
        const file = await File.create({
            roomId, name: "burst.js", nameKey: "burst.js", content: "seed",
            createdBy: host._id, updatedBy: host._id,
        });
        const fileId = String(file._id);
        const peers = [];
        const expected = new Y.Doc();
        try {
            await Promise.all(Array.from({ length: 8 }, async (_, i) => {
                const peer = await connect(i % 2 ? hostToken : memberToken);
                peers.push(peer);
                assert.equal((await join(peer)).success, true);
            }));
            const opened = await Promise.all(peers.map(peer =>
                peer.timeout(5000).emitWithAck("editor:open", { roomId, fileId })));
            assert.ok(opened.every(r => r.success && r.epoch === opened[0].epoch));
            Y.applyUpdate(expected, new Uint8Array(opened[0].state));
            const writes = opened.map((r, i) => {
                const doc = new Y.Doc();
                try {
                    Y.applyUpdate(doc, new Uint8Array(r.state));
                    const vector = Y.encodeStateVector(doc);
                    doc.getText("code").insert(0, String(i));
                    const update = Y.encodeStateAsUpdate(doc, vector);
                    Y.applyUpdate(expected, update);
                    return { roomId, fileId, epoch: r.epoch, update };
                } finally {
                    doc.destroy();
                }
            });
            const send = (payload, i) => peers[i].timeout(8000).emitWithAck("editor:update", payload);
            const start = performance.now();
            const results = await Promise.all(writes.map(send));
            assert.ok(results.every(r => r.success));
            assert.deepEqual(results.map(r => r.revision).sort((x, y) => x - y), [1,2,3,4,5,6,7,8]);
            t.diagnostic("Eight durable update acknowledgements in " +
                Math.round(performance.now() - start) + " ms");
            const retries = await Promise.all(writes.map(send));
            assert.ok(retries.every(r => r.success && r.revision === 8));
            const saved = await File.findById(fileId).lean();
            assert.equal(saved.revision, 8);
            assert.equal(saved.content, expected.getText("code").toString());
        } finally {
            expected.destroy();
            peers.forEach(peer => peer.disconnect());
        }
    });
    await t.test("transport loss, reconnect, leave twice and room switch", async () => {
        const gone = event(a, "room:presence", (p) => p.count === 1);
        b.io.engine.close();
        await gone;
        const reconnected = event(b, "connect");
        b.connect();
        await reconnected;
        assert.equal((await join(b)).count, 2);
        const switched = event(b, "room:presence", (p) => p.count === 1);
        assert.equal((await join(a, String(other._id))).count, 1);
        await switched;
        assert.equal((await join(a)).count, 2);
        for (let i = 0; i < 2; i++) assert.equal((await emit(b, "leave")).success, true);
        assert.equal((await join(b)).count, 2);
    });
    const call = (c, action, body = {}) =>
        c.timeout(5000).emitWithAck("call:" + action, {roomId, ...body});
    const media = { camera:false, microphone:true, sharing:false };
    await t.test("mesh authentication, directed signals, tab limits and cleanup", async () => {
        const x = await connect(hostToken);
        const y = await connect(memberToken);
        await join(x);
        await join(y);
        const start = { ...media, mode:"voice", userId:String(outsider._id) };
        assert.equal((await call(pending,"start",start)).code,"DENIED");
        assert.equal((await call(y,"start",{...start,roomId:String(other._id)})).code,"DENIED");
        await Room.updateOne({_id:roomId},{$set:{videoEnabled:false}});
        assert.equal((await call(x,"start",start)).code,"DENIED");
        await Room.updateOne({_id:roomId},{$set:{videoEnabled:true}});
        const incoming = event(y,"call:incoming");
        const result = await call(x,"start",start);
        assert.equal(result.success,true);
        assert.equal((await incoming).call.participants[0].id,String(host._id));
        const callId = result.call.id;
        const declined = event(x,"call:declined");
        await call(y,"decline",{callId});
        assert.equal((await declined).name,member.name);
        const accepted = await call(y,"accept",{callId,...media});
        assert.ok(accepted.success);
        assert.equal((await call(b,"join",{callId,...media})).code,"DUPLICATE");
        assert.equal((await call(y,"end",{callId})).code,"DENIED");
        const ice = {candidate:"candidate:1 1 UDP 123 127.0.0.1 5000 typ host",sdpMid:"0"};
        const packet = {callId,to:accepted.peer,value:ice};
        assert.equal((await call(a,"ice",packet)).code,"DENIED");
        assert.equal((await call(x,"ice",{...packet,value:{}})).code,"INVALID");
        assert.equal((await call(x,"ice",{...packet,to:"missing"})).code,"PEER_LEFT");
        const received = event(y,"call:ice");
        await call(x,"ice",packet);
        assert.equal((await received).from,result.peer);
        const changed = event(x,"call:state",s => s.call?.participants.some(p => p.sharing));
        await call(y,"media",{callId,...media,sharing:true});
        await changed;
        const left = event(x,"call:state",s => s.call?.participants.length === 1);
        y.disconnect();
        await left;
        const ended = event(x,"call:state",s => !s.call);
        await call(x,"end",{callId});
        await ended;
        x.disconnect();
    });
    const messages = "rooms/" + roomId + "/messages";
    const chat = (c, action, payload) => c.timeout(4000).emitWithAck("chat:" + action, { roomId, ...payload });
    await t.test("chat isolation, delivery, retries, replies, ownership and read recovery", async () => {
        const x = await connect(hostToken);
        const y = await connect(memberToken);
        await join(x);
        await join(y);
        assert.equal((await rest(messages, "GET", token(outsider))).status, 403);
        const payload = { content: "hello [team]", clientId: randomUUID(), sender: member._id };
        assert.equal((await chat(pending, "send", payload)).success, false);
        assert.equal((await chat(x, "send", { ...payload, content: " ".repeat(30) })).success, false);
        assert.equal((await chat(x, "send", { ...payload, content: "x".repeat(2001) })).success, false);
        const typing = event(y, "chat:typing", p => p.active);
        await chat(x, "typing", {});
        assert.equal((await typing).userId, String(host._id));
        const stopped = event(y, "chat:typing", p => !p.active);
        const delivered = event(y, "chat:message");
        const sent = await chat(x, "send", payload);
        assert.equal(sent.success, true);
        const id = sent.message._id;
        assert.equal((await delivered)._id, id);
        assert.equal(sent.message.sender._id, String(host._id));
        await stopped;
        assert.equal((await chat(x, "send", payload)).message._id, id);
        const history = async (query = "") => (await rest(messages + query, "GET", memberToken)).json();
        assert.equal((await history()).messages.length, 1);
        assert.equal((await history()).unread, 1);
        assert.equal((await history("?q=%5Bteam%5D")).messages.length, 1);
        assert.equal((await chat(y,"reaction",{id,content:"👍"})).success,true);
        assert.equal((await chat(y,"pin",{id})).success,false);
        assert.equal((await chat(x,"pin",{id})).success,true);
        assert.equal((await history("?pinned=1")).messages[0].pinned,true);
        const read = event(b, "chat:read");
        await chat(y, "read", { id });
        assert.equal((await read).userId, String(member._id));
        assert.equal((await history()).unread, 0);
        for (const action of ["edit", "delete"])
            assert.equal((await chat(y, action, { id, content: "spoof" })).success, false);
        const http = (path, method, body, token) => fetch(url + "/api/" + messages + path, {
            method, headers: { Cookie: "token=" + token, "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        const retry = await (await http("", "POST", payload, hostToken)).json();
        assert.equal(retry.message._id, id);
        assert.equal((await http("/" + id, "PATCH", { content: "spoof" }, memberToken)).status, 403);
        assert.equal((await http("/read", "POST", { id }, memberToken)).status, 200);
        assert.equal((await http("", "POST", { ...payload, clientId: randomUUID(),
            replyTo: String(other._id) }, memberToken)).status, 400);
        const reply = await chat(y, "send", { clientId: randomUUID(), type: "code",
            language: "javascript", content: "const n = 1;", replyTo: id });
        assert.equal(reply.message.replyTo.content, payload.content);
        assert.equal((await history("?before=" + reply.message.sequence)).messages.length, 1);
        const edited = event(y, "chat:message_updated");
        await chat(x, "edit", { id, content: "updated" });
        assert.equal((await edited).content, "updated");
        const deleted = event(y, "chat:message_deleted");
        await chat(x, "delete", { id });
        assert.equal((await deleted).content, "");
        y.disconnect();
        await chat(x, "send", { clientId: randomUUID(), content: "missed" });
        const back = event(y, "connect");
        y.connect();
        await back;
        await join(y);
        const recovered = await history();
        assert.equal(recovered.messages[1].replyTo.deleted, true);
        assert.equal(recovered.messages.at(-1).content, "missed");
        assert.equal(recovered.unread, 1);
        x.disconnect();
        y.disconnect();
    });
    await t.test("expiration, revocation and logout remove presence", async () => {
        const short = await connect(sign(member._id, 2));
        const expired = event(short, "disconnect");
        await join(short);
        await expired;
        const otherSession = token(member);
        const loggedOut = event(b, "disconnect");
        const gone = event(a, "room:presence", (p) => p.count === 1);
        assert.equal((await rest("auth/logout", "POST", memberToken)).status, 200);
        await loggedOut;
        assert.equal((await rest("auth/me","GET",otherSession)).status,200);
        assert.equal((await rest("auth/me","GET",memberToken)).status,401);
        await gone;
        const invalid = event(pending, "disconnect");
        await User.updateOne({ _id: outsider._id }, { $inc: { sessionVersion: 1 } });
        pending.emit("room:join", { roomId });
        await invalid;
    });
    await t.test("flood protection drops abusive connections", async () => {
        const burst = await connect(hostToken);
        const stopped = event(burst, "disconnect");
        for (let i = 0; i < 30; i++) burst.emit("room:leave", { roomId });
        await stopped;
        assert.equal(a.connected, true);
    });
    await t.test("host approval, REST end event, eviction and rejection", async () => {
        const applicant = await connect(sign(outsider._id, 60, 1));
        const changed = event(a, "room:presence", (p) => p.members.length === 3);
        const approval = await rest(
            "rooms/" + roomId + "/requests/" + outsider._id + "/approve",
            "PATCH",
            hostToken,
        );
        assert.equal(approval.status, 200);
        assert.equal((await changed).count, 1);
        assert.equal((await join(applicant)).success, true);
        const active = await call(applicant,"start",{...media,mode:"video",camera:true});
        assert.ok(active.success);
        const stopped = event(applicant,"call:state",s => !s.call);
        const events = [stopped,event(a, "room:ended"), event(applicant, "room:ended")];
        assert.equal((await rest("rooms/" + roomId + "/end", "PATCH", hostToken)).status, 200);
        for (const notice of await Promise.all(events)) assert.equal(notice.roomId, roomId);
        assert.equal(sockets.sockets.adapter.rooms.has("workspace:" + roomId), false);
        assert.equal((await join(a)).code, "ENDED");
        const archive = await (await rest(messages, "GET", hostToken)).json();
        assert.equal(archive.messages.at(-1).content, "missed");
        assert.equal((await rest(messages, "POST", hostToken)).status, 409);
        assert.equal((await rest(messages + "/" + archive.messages.at(-1)._id, "DELETE", hostToken)).status, 409);
        assert.equal((await chat(a, "send", { content: "late", clientId: randomUUID() })).success, false);
    });
});
