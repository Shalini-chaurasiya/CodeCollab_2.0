import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MessagesSquare } from "lucide-react";
import MessageBubble from "./MessageBubble";

export default function MessageList({ chat, ...props }) {
    const box = useRef(null);
    const near = useRef(true);
    const anchor = useRef(null);
    const [newer, showNewer] = useState(false);
    const { messages, pending, query, loading, mark } = chat;
    const latest = messages.at(-1);
    const byId = new Map(messages.map((m) => [m._id, m]));
    useLayoutEffect(() => {
        const el = box.current;
        if (!messages.length) near.current = true;
        if (anchor.current && !loading) {
            const { id, top } = anchor.current;
            const first = el.querySelector('[data-message="' + id + '"]');
            if (first) el.scrollTop += first.getBoundingClientRect().top - top;
            anchor.current = null;
        } else if (near.current && !anchor.current) el.scrollTop = el.scrollHeight;
    }, [messages, loading, pending]);
    useEffect(() => {
        function check() {
            if (near.current) mark(latest);
            else if (latest) showNewer(true);
        }
        const timer = setTimeout(check, 180);
        document.addEventListener("visibilitychange", check);
        return () => {
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", check);
        };
    }, [latest, mark]);
    function older() {
        const first = box.current.querySelector("[data-message]");
        if (first)
            anchor.current = { id: first.dataset.message, top: first.getBoundingClientRect().top };
        chat.older();
    }
    function scroll() {
        const el = box.current;
        near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
        if (near.current) {
            showNewer(false);
            mark(latest);
        }
        if (el.scrollTop < 20 && chat.before && !loading && !anchor.current) older();
    }
    return (
        <>
            <div className="chat-stream" ref={box} onScroll={scroll}>
                {loading ? (
                    <div className="chat-date">Loading…</div>
                ) : chat.before ? (
                    <button className="chat-date" onClick={older}>
                        Load earlier messages
                    </button>
                ) : null}
                {!messages.length && !loading && (
                    <div className="chat-empty">
                        <MessagesSquare size={28} />
                        {query ? "No matching messages" : "Start the conversation"}
                    </div>
                )}
                {messages.map((m, i) => {
                    const date = new Date(m.createdAt).toLocaleDateString();
                    return (
                        <div key={m._id} data-message={m._id}>
                            {(!i ||
                                date !==
                                    new Date(messages[i - 1].createdAt).toLocaleDateString()) && (
                                <div className="chat-date">{date}</div>
                            )}
                            <MessageBubble
                                {...props}
                                chat={chat}
                                message={m}
                                target={byId.get(m.replyTo?._id) || m.replyTo}
                            />
                        </div>
                    );
                })}
                {pending.map((p) => (
                    <div key={p.clientId} className="chat-bubble mine">
                        {p.content}
                        <div>
                            {p.failed ? (
                                <button onClick={() => chat.send(p)}>Failed · Retry</button>
                            ) : (
                                "Sending…"
                            )}
                        </div>
                    </div>
                ))}
            </div>
            {newer && (
                <button
                    className="chat-hint"
                    onClick={() => {
                        box.current.scrollTop = box.current.scrollHeight;
                        scroll();
                    }}
                >
                    New messages ↓
                </button>
            )}
        </>
    );
}
