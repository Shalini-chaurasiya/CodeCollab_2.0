import { useState, useEffect } from "react";
import ChatHeader from "./ChatHeader";
import MessageList from "./MessageList";
import MessageInput from "./MessageInput";
import TypingIndicator from "./TypingIndicator";
import "./chat.css";

export default function ChatPanel({ chat, host, editor, close, ended }) {
    const [draft, compose] = useState({});
    const [notice, notify] = useState("");
    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => notify(""), 2500);
        return () => clearTimeout(timer);
    }, [notice]);
    const reply = chat.messages.find((m) => m._id === draft.reply?._id) || draft.reply;
    return (
        <aside className="room-chat" aria-label="Room chat">
            <ChatHeader chat={chat} close={close} />
            <button className="chat-hint" onClick={()=>chat.filterPins(!chat.pins)}>{chat.pins?"Show conversation":"Pinned messages"}</button>
            <MessageList chat={chat} host={host} compose={compose} notify={notify} />
            {chat.error && (
                <button className="chat-hint" onClick={chat.reload}>
                    {chat.error} Retry
                </button>
            )}
            {notice && (
                <div role="status" className="chat-hint">
                    {notice}
                </div>
            )}
            <TypingIndicator typing={chat.typing} />
            {!chat.socket && (
                <div className="chat-hint">
                    {ended ? "Room ended · Read only" : "Waiting for connection…"}
                </div>
            )}
            {!ended && !chat.viewer && (
                <MessageInput
                    key={draft.edit?._id || "new"}
                    chat={chat}
                    editor={editor}
                    draft={{ ...draft, reply }}
                    compose={compose}
                    notify={notify}
                />
            )}
        </aside>
    );
}
