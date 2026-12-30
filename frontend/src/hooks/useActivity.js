import { useEffect, useRef, useState } from "react";

export default function useActivity(socket, roomId, fs, editor, participants) {
    const [rows, setRows] = useState([]);
    const [timeline, setTimeline] = useState([]);
    const [following, follow] = useState(null);
    const sources = useRef(null);
    const roster = useRef(null);
    useEffect(() => {
        roster.current = participants;
    }, [participants]);
    const requested = useRef(new Set());
    useEffect(() => {
        if (!socket) return;
        requested.current.clear();
        const byPeer = new Map();
        const leaving = new Map();
        let online = new Map((roster.current || []).map(user => [user.id,user.name]));
        let active = true;
        const log = (text) => {
            const at = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            setTimeline((old) => [{ at, text }, ...old].slice(0, 30));
        };
        function presence(snapshot) {
            if (snapshot.roomId !== roomId) return;
            const next = new Map(snapshot.online.map((user) => [user.id, user.name]));
            if (online) {
                for (const [id, name] of next) if (!online.has(id)) log(name + " joined");
                for (const [id, name] of online) if (!next.has(id)) log(name + " left");
            }
            online = next;
        }
        function update(item) {
            if (item.roomId !== roomId) return;
            const prev = byPeer.get(item.peer);
            clearTimeout(leaving.get(item.peer));
            leaving.delete(item.peer);
            if (item.fileId) byPeer.set(item.peer, item);
            else {
                byPeer.delete(item.peer);
                // A file switch emits close before the next open is acknowledged.
                leaving.set(
                    item.peer,
                    setTimeout(() => {
                        leaving.delete(item.peer);
                        follow((current) => (current === item.peer ? null : current));
                    }, 5000),
                );
            }
            if (prev?.fileId !== item.fileId) {
                const file = sources.current?.find((f) => f._id === (item.fileId || prev?.fileId));
                if (file) log(item.name + (item.fileId ? " opened " : " closed ") + file.name);
            }
            setRows([...byPeer.values()]);
        }
        socket.on("room:presence", presence);
        socket.on("editor:activity", update);
        socket.timeout(5000).emit("editor:activity", { roomId }, (error, snapshot) => {
            if (!active || error || !Array.isArray(snapshot)) return;
            byPeer.clear();
            for (const item of snapshot) byPeer.set(item.peer, item);
            setRows([...byPeer.values()]);
            log("Connected to room");
        });
        return () => {
            active = false;
            socket.off("room:presence", presence);
            leaving.forEach(clearTimeout);
            socket.off("editor:activity", update);
            setRows([]);
            follow(null);
        };
    }, [socket, roomId]);
    useEffect(() => {
        sources.current = fs.files;
    }, [fs.files]);
    useEffect(() => {
        if (!socket || fs.busy || fs.locked) return;
        const missing = rows
            .map((row) => row.fileId)
            .filter(
                (id) => !requested.current.has(id) && !fs.files.some((file) => file._id === id),
            );
        if (!missing.length) return;
        for (const id of missing) requested.current.add(id);
        fs.discoverFiles().catch(() => {
            // Avoid retry storms on every cursor update. Manual refresh still works.
            fs.setError("Could not load new shared files. Try Refresh.");
        });
    }, [rows, socket, fs]);
    const target = rows.find((row) => row.peer === following);
    const file = fs.files.find((f) => f._id === target?.fileId && !f.local);
    const { active, open } = fs;
    useEffect(() => {
        if (!target || !file || !socket || fs.locked) return;
        if (active?._id !== file._id) {
            open(file._id);
            return;
        }
        if (!active.liveReady) return;
        const instance = editor.current;
        const model = instance?.getModel();
        if (model)
            instance.revealPositionInCenterIfOutsideViewport(model.getPositionAt(target.head));
    }, [active, target, file, socket, fs.locked, open, editor]);
    useEffect(() => {
        if (!following) return;
        function cancel(e) {
            if (e.key === "Escape") follow(null);
        }
        window.addEventListener("keydown", cancel);
        return () => window.removeEventListener("keydown", cancel);
    }, [following]);
    return { rows, timeline, follow, following, target, file };
}
