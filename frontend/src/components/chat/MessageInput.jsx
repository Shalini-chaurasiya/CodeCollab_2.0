import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Code2, TextSelect, Send, X } from "lucide-react";
import { Tool } from "../workspace/Tools";

const languages = [
    "javascript",
    "typescript",
    "python",
    "java",
    "c",
    "cpp",
    "csharp",
    "go",
    "rust",
    "html",
    "css",
    "json",
    "sql",
    "shell",
    "plaintext",
];
export default function MessageInput({ chat, draft, compose, editor, notify }) {
    const { edit, reply } = draft;
    const [text, setText] = useState(edit?.content || "");
    const [code, setCode] = useState(edit?.type === "code");
    const [language, setLanguage] = useState(edit?.language || "javascript");
    const [saving, save] = useState(false);
    const area = useRef(null);
    const last = useRef(0);
    const { socket, room } = chat;
    const limit = code ? 16000 : 2000;
    const disabled = !text.trim() || text.length > limit || saving || !socket;
    useLayoutEffect(() => {
        const el = area.current;
        el.style.height = "auto";
        el.style.height = Math.min(el.scrollHeight + 2, 155) + "px";
    }, [text, code]);
    useEffect(
        () => () => {
            if (last.current && socket?.connected)
                socket.emit("chat:stop_typing", { roomId: room });
            last.current = 0;
        },
        [room, socket],
    );
    function selection() {
        const instance = editor.current;
        const model = instance?.getModel();
        const value = model?.getValueInRange(instance.getSelection());
        if (!value?.trim()) return notify("Select code in the editor first.");
        if (value.length > 16000) return notify("Select at most 16,000 characters.");
        if (text && !confirm("Replace your draft with selected code?")) return;
        setCode(true);
        setLanguage(model.getLanguageId());
        setText(value);
        area.current.focus();
    }
    async function send() {
        if (disabled) return;
        if (edit) {
            save(true);
            const ok = await chat.modify("edit", edit._id, text);
            save(false);
            if (!ok) return;
        } else {
            chat.send({
                content: text,
                type: code ? "code" : "text",
                language,
                replyTo: reply?._id,
            });
            if (chat.query) chat.search("");
        }
        last.current = 0;
        setText("");
        setCode(false);
        compose({});
    }
    function update(e) {
        setText(e.target.value);
        if (!socket?.connected) return;
        if (!e.target.value.trim() && last.current) {
            socket.emit("chat:stop_typing", { roomId: room });
            last.current = 0;
        } else if (e.target.value.trim() && Date.now() - last.current > 1800) {
            socket.volatile.emit("chat:typing", { roomId: room });
            last.current = Date.now();
        }
    }
    return (
        <div className="chat-composer">
            {(reply || edit) && (
                <div className="flex items-center justify-between">
                    <span className="truncate">
                        {edit
                            ? "Editing message"
                            : "Reply · " + (reply.deleted ? "Message deleted" : reply.content)}
                    </span>
                    <Tool label="Cancel" icon={X} onClick={() => compose({})} />
                </div>
            )}
            {code && (
                <select
                    aria-label="Snippet language"
                    value={language}
                    disabled={!!edit}
                    onChange={(e) => setLanguage(e.target.value)}
                >
                    {[...new Set([language, ...languages])].map((l) => (
                        <option key={l}>{l}</option>
                    ))}
                </select>
            )}
            <textarea
                ref={area}
                rows={1}
                disabled={saving}
                maxLength={limit}
                onChange={update}
                value={text}
                placeholder={code ? "Paste code…" : "Message the room…"}
                aria-label="Message"
                onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        send();
                    }
                }}
            />
            <div className="flex items-center gap-1">
                {!edit && (
                    <>
                        <Tool
                            label="Code snippet"
                            icon={Code2}
                            active={code}
                            onClick={() => setCode(!code)}
                        />
                        <Tool
                            label="Share editor selection"
                            icon={TextSelect}
                            onClick={selection}
                        />
                    </>
                )}
                <small className="ml-auto">
                    {text.length}/{limit}
                </small>
                <Tool
                    icon={Send}
                    label={edit ? "Save edit" : "Send message"}
                    active
                    disabled={disabled}
                    onClick={send}
                />
            </div>
        </div>
    );
}
