import { useCallback, useEffect, useRef, useState } from "react";
import { history, submit, markArchive } from "../services/chatService";

function merge(list, additions) {
    const byId = new Map(list.map((m) => [m._id, m]));
    for (const item of additions) {
        if (!byId.has(item._id) || byId.get(item._id).version <= item.version)
            byId.set(item._id, item);
    }
    return Array.from(byId.values()).sort((a, b) => a.sequence - b.sequence);
}

export default function useChat(room, socket, user, open, ended = false) {
    const [pins,filterPins]=useState(false);
    const [messages, setMessages] = useState([]);
    const [pending, setPending] = useState([]);
    const [unread, setUnread] = useState(0);
    const [before, setBefore] = useState(null);
    const [query, search] = useState("");
    const [typing, setTyping] = useState({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [revision, refresh] = useState(0);
    const generation = useRef(0);
    const lastRead = useRef(0);
    const paging = useRef(false);
    const recount = useRef(0);
    const reload = useCallback(() => refresh((n) => n + 1), []);
    const count = useCallback(async () => {
        const token = ++recount.current;
        try {
            const data = await history(room, { count: 1 });
            if (token === recount.current) setUnread(data.unread);
        } catch {
            if (token === recount.current) setError("Unable to refresh unread messages.");
        }
    }, [room]);

    useEffect(() => {
        if (!room) return;
        const token = ++generation.current;
        lastRead.current = 0;
        paging.current = false;
        const timers = new Map();
        const active = () => generation.current === token;
        queueMicrotask(() => {
            if (!active()) return;
            setTyping({});
            setMessages([]);
            setBefore(null);
            setLoading(open);
            setError("");
            if (!open) count();
        });
        const load =
            open &&
            setTimeout(
                async () => {
                    try {
                        const data = await history(room, { q: query,pinned:pins?"1":undefined });
                        if (!active()) return;
                        setMessages((old) => merge(data.messages, old));
                        setUnread(data.unread);
                    setBefore(data.before);
                        setPending((old) =>
                            old.filter(
                                (p) =>
                                    !data.messages.some(
                                        (m) => m.sender?._id === user && m.clientId === p.clientId,
                                    ),
                            ),
                        );
                    } catch {
                        if (active()) setError("Could not load messages.");
                    } finally {
                        if (active()) setLoading(false);
                    }
                },
                query ? 250 : 0,
            );
        let countTimer;
        function scheduleCount() {
            if (countTimer) return;
            countTimer = setTimeout(() => {
                countTimer = null;
                count();
            }, 350);
        }
        function change(m) {
            if (m.roomId !== room) return;
            if (m.sender?._id === user)
                setPending((old) => old.filter((p) => p.clientId !== m.clientId));
            if (open && !query && !pins) setMessages((old) => merge(old, [m]));
            if (open && (query||pins)) reload();
            if (!m.edited || m.deleted) scheduleCount();
        }
        function read(data) {
            if (data.roomId === room && data.userId === user) scheduleCount();
        }
        function indicator(data) {
            if (data.roomId !== room || data.userId === user || !open) return;
            const clear = () => {
                timers.delete(data.peer);
                setTyping((old) => {
                    const next = { ...old };
                    delete next[data.peer];
                    return next;
                });
            };
            clearTimeout(timers.get(data.peer));
            if (!data.active) return clear();
            setTyping((old) => ({ ...old, [data.peer]: data }));
            timers.set(data.peer, setTimeout(clear, 4500));
        }
        const events = {
            message: change,
            message_updated: change,
            message_deleted: change,
            read,
            typing: indicator,
        };
        for (const [name, fn] of Object.entries(events)) socket?.on("chat:" + name, fn);
        window.addEventListener("focus", count);
        return () => {
            generation.current = token + 1;
            clearTimeout(load);
            clearTimeout(countTimer);
            timers.forEach(clearTimeout);
            for (const [name, fn] of Object.entries(events)) socket?.off("chat:" + name, fn);
            window.removeEventListener("focus", count);
        };
    }, [room, socket, user, open, query, revision, count, reload,pins]);

    async function older() {
        if (!before || paging.current) return;
        const token = generation.current;
        paging.current = true;
        setLoading(true);
        try {
            const data = await history(room, { before, q: query,pinned:pins?"1":undefined });
            if (token !== generation.current) return;
            setBefore(data.before);
            setMessages((old) => merge(data.messages, old));
        } catch {
            setError("Could not load earlier messages.");
        } finally {
            if (token === generation.current) {
                paging.current = false;
                setLoading(false);
            }
        }
    }
    const mark = useCallback(
        async (m) => {
            if (
                (!socket && !ended) ||
                !m ||
                pins || query ||
                document.hidden ||
                m.sequence <= lastRead.current
            )
                return;
            lastRead.current = m.sequence;
            try {
                if (ended) {
                    await markArchive(room, m._id);
                    count();
                } else await submit(socket, room, "read", { id: m._id });
            } catch {
                lastRead.current = 0;
                setError("Read status could not be saved.");
            }
        },
        [socket, room, query, count, ended,pins],
    );
    async function send(draft) {
        const item = { ...draft, clientId: draft.clientId || crypto.randomUUID(), failed: false };
        setPending((old) => [...old.filter((p) => p.clientId !== item.clientId), item]);
        try {
            const saved = await submit(socket, room, "send", item);
            setPending((old) => old.filter((p) => p.clientId !== item.clientId));
            if (!query && !pins) setMessages((old) => merge(old, [saved]));
        } catch {
            setPending((old) =>
                old.map((p) => (p.clientId === item.clientId ? { ...p, failed: true } : p)),
            );
        }
    }
    async function modify(action, id, content) {
        try {
            await submit(socket, room, action, { id, content });
            return true;
        } catch {
            setError("Message change failed. Check your connection.");
            return false;
        }
    }
    return {
        messages,pins,filterPins,
        pending,
        unread,
        before,
        query,
        search,
        typing,
        loading,
        error,
        reload,
        older,
        mark,
        send,
        modify,
        socket,
        room,
        user,
    };
}
