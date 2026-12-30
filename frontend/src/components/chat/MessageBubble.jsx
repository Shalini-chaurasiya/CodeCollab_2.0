import { Copy, Reply, Pencil, Trash2 } from "lucide-react";
import { Tool } from "../workspace/Tools";
import CodeSnippetMessage from "./CodeSnippetMessage";

export default function MessageBubble({ message: m, chat, host, target, compose, notify }) {
    const mine = m.sender?._id === chat.user;
    const name = m.sender?.name || "Former member";
    async function copy() {
        try {
            await navigator.clipboard.writeText(m.content);
            notify("Copied");
        } catch {
            notify("Clipboard unavailable");
        }
    }
    return (
        <article className={"chat-bubble" + (mine ? " mine" : "")}>
            <div className="chat-meta">
                <span className="chat-avatar">{name.slice(0, 1).toUpperCase()}</span>
                <strong>{name}</strong>
                {host && m.sender?._id === host && <small>Host</small>}
                <time title={new Date(m.createdAt).toLocaleString()}>
                    {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                    })}
                </time>
            </div>
            {m.deleted ? (
                <em>Message deleted</em>
            ) : (
                <>
                    {target && (
                        <blockquote>
                            {target.deleted ? "Message deleted" : target.content.slice(0, 120)}
                        </blockquote>
                    )}
                    {m.type === "code" ? (
                        <CodeSnippetMessage {...m} copy={copy} />
                    ) : (
                        <div className="whitespace-pre-wrap">{m.content}</div>
                    )}
                    <div className="chat-actions">
                        <small>{m.edited ? "Edited" : mine ? "Sent" : ""}</small>
                        {m.type !== "code" && (
                            <Tool icon={Copy} label="Copy message" onClick={copy} />
                        )}
                        {chat.socket && (
                            <>
                                <Tool
                                    icon={Reply}
                                    label="Reply"
                                    onClick={() => compose({ reply: m })}
                                />
                                {mine && (
                                    <>
                                        <Tool
                                            icon={Pencil}
                                            label="Edit message"
                                            onClick={() => compose({ edit: m })}
                                        />
                                        <Tool
                                            icon={Trash2}
                                            label="Delete message"
                                            onClick={() => {
                                                if (confirm("Delete this message?"))
                                                    chat.modify("delete", m._id);
                                            }}
                                        />
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </>
            )}
        </article>
    );
}
