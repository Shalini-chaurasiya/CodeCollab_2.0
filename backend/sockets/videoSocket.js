import { randomUUID } from "node:crypto";
import Room from "../models/Room.js";
import { checkSession } from "../middleware/socketAuthMiddleware.js";
import { callLimit, iceServers } from "../config/webrtc.js";

function requireCall(condition, code = "INVALID") {
    if (!condition) throw Object.assign(new Error("Call request rejected"), { callCode: code });
}
function status(data) {
    const { camera, microphone, sharing } = data;
    requireCall([camera, microphone, sharing].every((v) => typeof v === "boolean"));
    return { camera, microphone, sharing, ...(data.raised===true?{raised:true}:{}) };
}
const signals = ["offer", "answer", "ice", "restart"];
function signal(kind, value) {
    if (kind === "restart") return null;
    if (kind === "ice") {
        const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = value || {};
        requireCall(typeof candidate === "string" && /^candidate:[^\r\n]{1,2048}$/.test(candidate));
        requireCall(sdpMid == null || (typeof sdpMid === "string" && sdpMid.length < 64));
        requireCall(
            sdpMLineIndex == null ||
                (Number.isInteger(sdpMLineIndex) && sdpMLineIndex >= 0 && sdpMLineIndex < 16),
        );
        requireCall(sdpMid != null || sdpMLineIndex != null);
        requireCall(
            usernameFragment == null ||
                (typeof usernameFragment === "string" && usernameFragment.length <= 256),
        );
        return { candidate, sdpMid, sdpMLineIndex, usernameFragment };
    }
    const { type, sdp } = value || {};
    requireCall(
        type === kind &&
            typeof sdp === "string" &&
            sdp.length <= 65536 &&
            /^v=0\r?\n/.test(sdp) &&
            /^m=audio /m.test(sdp) &&
            /^m=video /m.test(sdp) &&
            !/^m=application /m.test(sdp),
    );
    return { type, sdp };
}

export default function videoSockets(io) {
    // Calls are pinned to the same primary as the workspace. No SDP in Redis.
    const calls = new Map();
    const channel = (id) => "workspace:" + id;
    function snapshot(roomId) {
        const call = calls.get(roomId);
        return {
            roomId,
            limit: callLimit(),
            call: call
                ? {
                      id: call.id,
                      started: call.started,
                      mode: call.mode,
                      host: call.host,
                      participants: Array.from(call.people.values(), (p) => ({
                          peer: p.peer,
                          ...p.user,
                          ...p.media,
                      })),
                  }
                : null,
        };
    }
    function broadcast(id, event = "state") {
        const data = snapshot(id);
        const call = calls.get(id);
        for (const sid of io.sockets.adapter.rooms.get(channel(id)) || []) {
            const target = io.sockets.sockets.get(sid);
            if (!target || target.data.roomId !== id || target.data.expiresAt <= Date.now())
                continue;
            if (call && !call.allowed.has(target.data.user.id)) continue;
            target.emit("call:" + event, data);
        }
    }
    function leave(id, sid) {
        const call = calls.get(id);
        if (!call?.people.delete(sid)) return;
        if (!call.people.size) calls.delete(id);
        broadcast(id);
    }
    function end(id) {
        if (calls.delete(id)) broadcast(id);
    }
    io.sockets.adapter.on("leave-room", (name, sid) => {
        if (name.startsWith("workspace:")) leave(name.slice(10), sid);
    });
    async function access(id) {
        const room = await Room.findById(id).select("status host participants videoEnabled blocked").lean();
        if (!room || room.status !== "active" || room.videoEnabled === false) {
            end(id);
            return null;
        }
        const allowed = new Set([room.host, ...room.participants].map(String));
        for (const id of room.blocked || []) allowed.delete(String(id));
        const call = calls.get(id);
        if (call) {
            call.allowed = allowed;
            for (const [sid, p] of call.people) {
                if (!allowed.has(p.user.id)) {
                    io.sockets.sockets.get(sid)?.emit("call:state", { roomId: id, call: null });
                    leave(id, sid);
                }
            }
        }
        return { host: String(room.host), allowed };
    }
    const sweep = setInterval(() => {
        for (const id of calls.keys()) access(id).catch(() => end(id));
    }, 15000);
    sweep.unref();
    io.httpServer.once("close", () => clearInterval(sweep));

    function register(socket) {
        let queue = Promise.resolve();
        async function handle(action, data) {
            const id = data?.roomId;
            const joined = () =>
                socket.connected &&
                typeof id === "string" &&
                /^[a-f0-9]{24}$/.test(id) &&
                socket.data.roomId === id &&
                socket.rooms.has(channel(id));
            requireCall(joined(), "DENIED");
            if (action === "leave") {
                if (calls.get(id)?.id === data.callId) leave(id, socket.id);
                return {};
            }
            if (!(await checkSession(socket))) {
                socket.disconnect(true);
                return {};
            }
            const room = await access(id);
            const user = socket.data.user;
            requireCall(joined() && room?.allowed.has(user.id), "DENIED");
            let call = calls.get(id);
            if (action === "sync") return snapshot(id);
            const starting = action === "start";
            if (starting) {
                requireCall(!call, "BUSY");
                requireCall(["voice", "video"].includes(data.mode));
                call = {
                    ...room,
                    id: randomUUID(),
                    started: Date.now(),
                    mode: data.mode,
                    people: new Map(),
                    declined: new Set(),
                };
            } else requireCall(call && call.id === data.callId, "ENDED");
            const me = call.people.get(socket.id);
            if (["start", "accept", "join"].includes(action)) {
                requireCall(
                    ![...call.people.values()].some((p) => p.user.id === user.id),
                    "DUPLICATE",
                );
                requireCall(call.people.size < callLimit(), "FULL");
                const media = status(data);
                requireCall(
                    !media.sharing && (!starting || data.mode !== "voice" || !media.camera),
                );
                const peer = randomUUID();
                call.people.set(socket.id, { user, peer, media });
                calls.set(id, call);
                broadcast(id, starting ? "incoming" : "state");
                return { ...snapshot(id), peer, iceServers: iceServers() };
            }
            if (action === "decline") {
                requireCall(!me && ![...call.people.values()].some((p) => p.user.id === user.id));
                if (call.declined.has(user.id)) return {};
                call.declined.add(user.id);
                for (const sid of call.people.keys())
                    io.sockets.sockets
                        .get(sid)
                        ?.emit("call:declined", { roomId: id, callId: call.id, name: user.name });
                return {};
            }
            if (action === "end") {
                requireCall(room.host === user.id, "DENIED");
                end(id);
                return {};
            }
            requireCall(me, "DENIED");
            if (action === "media") {
                me.media = status(data);
                broadcast(id);
                return {};
            }
            const pair = [...call.people].find(([, p]) => p.peer === data.to);
            requireCall(pair && pair[0] !== socket.id, "PEER_LEFT");
            const target = io.sockets.sockets.get(pair[0]);
            requireCall(
                target?.connected &&
                    target.data.roomId === id &&
                    target.rooms.has(channel(id)) &&
                    target.data.expiresAt > Date.now() &&
                    room.allowed.has(target.data.user.id),
                "PEER_LEFT",
            );
            // Stable offer ownership avoids glare even during simultaneous ICE restarts.
            const offerer = me.peer < pair[1].peer;
            if (action !== "ice") requireCall(offerer === (action === "offer"));
            target.emit("call:" + action, {
                roomId: id,
                callId: call.id,
                from: me.peer,
                to: pair[1].peer,
                value: signal(action, data.value),
            });
            return {};
        }
        for (const action of [
            "sync",
            "start",
            "accept",
            "decline",
            "join",
            "leave",
            "end",
            "media",
            ...signals,
        ]) {
            socket.on("call:" + action, (payload, callback) => {
                const ack = typeof callback === "function" ? callback : () => {};
                queue = queue
                    .then(() => handle(action, payload))
                    .then((result) => ack({ success: true, ...result }))
                    .catch((error) =>
                        ack({ success: false, code: error.callCode || "UNAVAILABLE" }),
                    );
            });
        }
    }
    return { register, end };
}
