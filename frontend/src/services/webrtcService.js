// Each pair negotiates once with two send/receive transceivers. Only the
// lexicographically smaller peer offers, including during ICE recovery.
export function createPeer({ id, local, servers, signal, report, tracks }) {
    const pc = new RTCPeerConnection({ iceServers: servers });
    const initiator = local < id;
    const stream = new MediaStream();
    const candidates = [];
    let closed = false,
        attempts = 0,
        timer,
        chain = Promise.resolve();
    let currentStatus;
    const stats = setInterval(async () => {
        if (closed || pc.connectionState !== "connected") return;
        try {
            const data = await pc.getStats();
            data.forEach((pair) => {
                if (
                    !closed &&
                    pair.type === "candidate-pair" &&
                    pair.nominated &&
                    Number.isFinite(pair.currentRoundTripTime)
                )
                    report(id, {
                        stream,
                        status: currentStatus,
                        rtt: Math.round(pair.currentRoundTripTime * 1000),
                    });
            });
        } catch {
            /* Statistics may be unavailable during ICE restarts. */
        }
    }, 5000);
    function update(status) {
        currentStatus = status;
        if (!closed) report(id, { stream, status });
    }
    function enqueue(task) {
        chain = chain
            .then(() => !closed && task())
            .catch(() => {
                if (!closed) update("Connection failed");
            });
    }
    async function replace() {
        for (const t of pc.getTransceivers()) {
            const track = tracks()[t.receiver.track.kind] || null;
            if (t.sender.track !== track) await t.sender.replaceTrack(track);
        }
    }
    async function offer(restart) {
        if (restart && pc.signalingState === "have-local-offer") {
            // A timed-out offer may never have reached the peer.
            await pc.setLocalDescription({ type: "rollback" });
        }
        if (pc.signalingState !== "stable") return;
        await pc.setLocalDescription(await pc.createOffer({ iceRestart: restart }));
        if (!closed) await signal("offer", pc.localDescription.toJSON());
    }
    function timeout(ms) {
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (closed || pc.connectionState === "connected") return;
            if (++attempts > 2) {
                update("Connection failed");
                clearInterval(stats);
                pc.close();
                return;
            }
            update("Reconnecting");
            enqueue(() => (initiator ? offer(true) : signal("restart")));
            timeout(14000);
        }, ms);
    }
    pc.onconnectionstatechange = () => {
        if (closed) return;
        if (pc.connectionState === "connected") {
            clearTimeout(timer);
            attempts = 0;
            update("Connected");
        } else if (["failed", "disconnected"].includes(pc.connectionState)) {
            update("Reconnecting");
            timeout(pc.connectionState === "failed" ? 500 : 4500);
        }
    };
    pc.oniceconnectionstatechange = () => {
        if (!closed && pc.iceConnectionState === "failed") timeout(600);
    };
    pc.onicecandidate = ({ candidate }) => {
        if (!closed && candidate?.candidate) signal("ice", candidate.toJSON()).catch(() => {});
    };
    pc.ontrack = ({ track }) => {
        stream.addTrack(track);
        update(pc.connectionState === "connected" ? "Connected" : "Connecting");
    };
    if (initiator) {
        for (const kind of ["audio", "video"]) pc.addTransceiver(kind, { direction: "sendrecv" });
        enqueue(async () => {
            await replace();
            await offer(false);
        });
    }
    update("Connecting");
    timeout(18000);
    return {
        replace: () => enqueue(replace),
        receive(kind, value) {
            enqueue(async () => {
                if (kind === "restart") return offer(true);
                if (kind === "ice") {
                    const candidate = new RTCIceCandidate(value);
                    if (!pc.remoteDescription || pc.signalingState === "have-local-offer") {
                        if (candidates.length < 128) candidates.push(candidate);
                    } else await pc.addIceCandidate(candidate).catch(() => {});
                    return;
                }
                if (kind === "answer" && pc.signalingState !== "have-local-offer") return;
                await pc.setRemoteDescription(new RTCSessionDescription(value));
                for (const candidate of candidates.splice(0))
                    await pc.addIceCandidate(candidate).catch(() => {});
                if (kind === "offer") {
                    for (const t of pc.getTransceivers()) t.direction = "sendrecv";
                    await replace();
                    await pc.setLocalDescription(await pc.createAnswer());
                    if (!closed) await signal("answer", pc.localDescription.toJSON());
                }
            });
        },
        close() {
            closed = true;
            clearTimeout(timer);
            pc.ontrack =
                pc.onicecandidate =
                pc.onconnectionstatechange =
                pc.oniceconnectionstatechange =
                    null;
            clearInterval(stats);
            pc.close();
            stream.getTracks().forEach((t) => t.stop());
        },
    };
}

const errors = {
    NotAllowedError: "Permission denied or sharing cancelled. Check browser permissions.",
    NotFoundError: "Device unavailable. Check your devices or try voice only.",
    NotReadableError: "Device busy. Close other camera or microphone apps.",
    DUPLICATE: "You already joined in another tab.",
    FULL: "This call is full.",
    BUSY: "A call has already started. Join it instead.",
    ENDED: "This call ended.",
    DENIED: "Calling is unavailable for this room.",
};

export function callSession(socket, roomId, userId, render) {
    const peers = new Map();
    const handlers = new Map();
    let state = { call: null, local: null, media: {}, incoming: false, busy: false, error: "" };
    let audio,
        camera,
        screen,
        servers,
        disposed = false,
        generation = 0;
    let pending = [];
    function patch(next) {
        state = { ...state, ...next };
        if (!disposed) render(state);
    }
    function on(name, handler) {
        handlers.set(name, handler);
        socket.on("call:" + name, handler);
    }
    async function request(name, data = {}) {
        if (!socket.connected || disposed) throw new Error("Offline");
        const result = await socket
            .timeout(8000)
            .emitWithAck("call:" + name, { ...data, roomId, callId: state.call?.id });
        if (!result?.success) throw new Error(result?.code || "Unavailable");
        return result;
    }
    function stop(track) {
        if (!track) return;
        track.onended = null;
        track.stop();
    }
    let raised = false;
    let devices={};
    function constraints(kind) {
        const id = sessionStorage.getItem("cc." + kind) || devices[kind];
        return {
            ...(id ? { deviceId: { ideal: id } } : {}),
            ...(kind === "audioinput"
                ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
                : { backgroundBlur: { ideal: sessionStorage.getItem("cc.blur") === "true" } }),
        };
    }
    function clear(notify = true) {
        raised = false;
        generation++;
        if (notify && (state.local || state.busy) && socket.connected)
            socket.emit("call:leave", { roomId, callId: state.call?.id });
        for (const p of peers.values()) p.close();
        peers.clear();
        for (const t of [audio, camera, screen]) stop(t);
        audio = camera = screen = servers = undefined;
        pending = [];
        patch({ local: null, media: {}, incoming: false, busy: false });
    }
    function report(id, data) {
        patch({ media: { ...state.media, [id]: data } });
    }
    function tracks() {
        return { audio, video: screen || camera };
    }
    function flags() {
        return {
            microphone: !!audio?.enabled,
            camera: !!camera?.enabled,
            sharing: !!screen,
            raised,
        };
    }
    function preview() {
        const track = tracks().video;
        report(state.local, {
            stream: new MediaStream([track, audio].filter(Boolean)),
            status: "You",
        });
    }
    function reconcile() {
        if (!state.local) return;
        const roster = state.call?.participants || [];
        if (!roster.some((p) => p.peer === state.local)) return clear(false);
        for (const [id, p] of peers) {
            if (roster.some((m) => m.peer === id)) continue;
            p.close();
            peers.delete(id);
            const media = { ...state.media };
            delete media[id];
            patch({ media });
        }
        for (const member of roster) {
            const id = member.peer;
            if (id === state.local || peers.has(id)) continue;
            peers.set(
                id,
                createPeer({
                    id,
                    local: state.local,
                    servers,
                    report,
                    tracks,
                    signal: (kind, value) => request(kind, { to: id, value }),
                }),
            );
        }
    }
    function sync(data) {
        if (data.roomId !== roomId || disposed) return;
        if (state.call && state.call.id !== data.call?.id) clear(false);
        const changed = state.call?.participants.length !== data.call?.participants.length;
        patch({
            call: data.call,
            limit: data.limit,
            incoming:
                !!data.call &&
                state.incoming &&
                !data.call.participants.some((p) => p.id === userId),
            error: changed ? "" : state.error,
        });
        reconcile();
    }
    on("state", sync);
    on("incoming", (data) => {
        sync(data);
        if (data.roomId === roomId && !data.call.participants.some((p) => p.id === userId))
            patch({ incoming: true, error: "" });
    });
    on("declined", (data) => {
        if (data.callId === state.call?.id) patch({ error: data.name + " declined the call." });
    });
    function receive(kind, data) {
        if (data.roomId !== roomId || data.callId !== state.call?.id) return;
        if (!state.local && state.busy && pending.length < 128) pending.push([kind, data]);
        else if (data.to === state.local) peers.get(data.from)?.receive(kind, data.value);
    }
    for (const kind of ["offer", "answer", "ice", "restart"])
        on(kind, (data) => receive(kind, data));
    function failure(error) {
        patch({
            error:
                errors[error.name] ||
                errors[error.message] ||
                "Call unavailable. Check devices, HTTPS and connection.",
        });
    }
    async function join(mode, accept = false, defaults={}) {
        if (state.local || state.busy) return;
        const token = ++generation;
        const current = state.call;
        patch({ busy: true, error: "", incoming: false });
        try {
            devices=defaults;
            const useAudio=devices.microphone!==false;
            const useVideo=mode==="video"&&devices.camera!==false;
            const stream=useAudio||useVideo?await navigator.mediaDevices.getUserMedia({
                audio: useAudio&&constraints("audioinput"),
                video: useVideo&&constraints("videoinput"),
            }):new MediaStream();
            if (token !== generation || disposed) return stream.getTracks().forEach(stop);
            audio = stream.getAudioTracks()[0];
            camera = stream.getVideoTracks()[0];
            if ((useAudio&&!audio) || (useVideo&&!camera))
                throw new DOMException("Device unavailable", "NotFoundError");
            const result = await request(current ? (accept ? "accept" : "join") : "start", {
                mode,
                ...flags(),
            });
            if (token !== generation || disposed) {
                if (socket.connected) socket.emit("call:leave", { roomId, callId: result.call.id });
                return;
            }
            servers = result.iceServers;
            patch({ call: result.call, local: result.peer, busy: false, limit: result.limit });
            if(audio) audio.onended = () => {
                audio = null;
                publish();
            };
            if (camera)
                camera.onended = () => {
                    camera = null;
                    publish();
                };
            preview();
            reconcile();
            for (const pair of pending.splice(0)) receive(...pair);
        } catch (error) {
            if (token !== generation) return;
            clear();
            failure(error);
            request("sync")
                .then(sync)
                .catch(() => {});
        }
    }
    function publish() {
        if (!state.local) return;
        preview();
        for (const p of peers.values()) p.replace();
        request("media", flags()).catch((error) => {
            if (error.message === "DENIED" || error.message === "ENDED") clear();
            failure(error);
        });
    }
    async function toggle(kind) {
        if (!state.local || state.busy) return;
        const token = generation;
        patch({ busy: true, error: "" });
        try {
            if (kind === "hand") raised = !raised;
            else if (kind === "microphone" && audio) audio.enabled = !audio.enabled;
            else if (kind === "camera" && camera) {
                stop(camera);
                camera = null;
            } else if (kind === "share" && screen) {
                stop(screen);
                screen = null;
            } else {
                const stream =
                    kind === "share"
                        ? await navigator.mediaDevices.getDisplayMedia({
                              video: true,
                              audio: false,
                          })
                        : await navigator.mediaDevices.getUserMedia({
                              video: kind === "camera" && constraints("videoinput"),
                              audio: kind === "microphone" && constraints("audioinput"),
                          });
                if (token !== generation || disposed) return stream.getTracks().forEach(stop);
                const track = stream.getTracks()[0];
                if (kind === "share") screen = track;
                else if (kind === "camera") camera = track;
                else audio = track;
                track.onended = () => {
                    if (kind === "share") screen = null;
                    else if (kind === "camera") camera = null;
                    else audio = null;
                    publish();
                };
            }
            publish();
        } catch (error) {
            if (token === generation) failure(error);
        } finally {
            if (token === generation) patch({ busy: false });
        }
    }
    function disconnected() {
        clear(false);
        patch({ call: null });
    }
    const leave = () => clear();
    window.addEventListener("pagehide", leave);
    socket.on("disconnect", disconnected);
    request("sync")
        .then(sync)
        .catch(() => {});
    return {
        join,
        toggle,
        leave,
        decline() {
            patch({ incoming: false });
            request("decline").catch(failure);
        },
        end() {
            request("end").catch(failure);
        },
        dispose() {
            disposed = true;
            clear();
            for (const [name, handler] of handlers) socket.off("call:" + name, handler);
            socket.off("disconnect", disconnected);
            window.removeEventListener("pagehide", leave);
        },
    };
}
