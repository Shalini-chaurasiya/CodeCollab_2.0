import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Code2, TextSelect, Send, Smile, X } from "lucide-react";
import { Tool } from "../workspace/Tools";

const emojiGroups = {
    Faces: "😀 😄 😂 🤣 😊 😍 😎 🤓 🥳 🤔 😅 😬 🙃 😮 😢 😭 😴 🤯",
    Gestures: "👋 👍 👎 👏 🙌 🙏 🤝 💪 👌 ✌️ 🤞 🫶 👀 ❤️ 💜 💙 💚 💯",
    Coding: "🚀 🔥 ✅ ❌ 🐛 💻 🧑‍💻 🛠️ 🔧 💡 ⚡ 🧪 🔍 📝 📌 🎉 ⭐ ☕",
};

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
    const [picker, showPicker] = useState(false);
    const mention=!code && text.match(/(?:^|\s)@([^\s@]*)$/);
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
    function insertEmoji(emoji, time) {
        const el = area.current;
        const length = text.length - (el.selectionEnd - el.selectionStart) + emoji.length;
        showPicker(false);
        el.focus();
        if (length > limit) return notify("No space left for this emoji.");
        el.setRangeText(emoji, el.selectionStart, el.selectionEnd, "end");
        update(el.value, time);
    }
    function update(value, time) {
        setText(value);
        if (!socket?.connected) return;
        if (!value.trim() && last.current) {
            socket.emit("chat:stop_typing", { roomId: room });
            last.current = 0;
        } else if (value.trim() && (!last.current || time - last.current > 1800)) {
            socket.volatile.emit("chat:typing", { roomId: room });
            last.current = time;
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
            {mention && <div className="flex flex-wrap gap-2">
                {chat.members?.filter(m=>m.name.toLowerCase().startsWith(mention[1].toLowerCase())).slice(0,5).map(m=>
                    <button type="button" key={m.id} onClick={()=>{setText(text.slice(0,text.lastIndexOf("@"))+"@"+m.name+" ");area.current.focus();}}>@{m.name}</button>)}
            </div>}
            <textarea
                ref={area}
                rows={1}
                disabled={saving}
                maxLength={limit}
                onChange={(e) => update(e.target.value, e.timeStamp)}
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
                {!code && (
                    <div
                        onBlur={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget)) showPicker(false);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Escape" && picker) {
                                showPicker(false);
                                area.current.focus();
                            }
                        }}
                    >
                        <Tool
                            icon={Smile}
                            label="Insert emoji"
                            aria-expanded={picker}
                            active={picker}
                            disabled={saving}
                            onClick={(e) => {
                                e.currentTarget.focus();
                                showPicker(!picker);
                            }}
                        />
                        {picker && (
                            <div className="chat-emojis" role="group" aria-label="Emojis">
                                {Object.entries(emojiGroups).map(([name, emojis]) => (
                                    <div key={name}>
                                        <small>{name}</small>
                                        <div className="grid grid-cols-6">
                                            {emojis.split(" ").map((emoji) => (
                                                <button
                                                    key={emoji}
                                                    type="button"
                                                    onMouseDown={(e) => e.preventDefault()}
                                                    onClick={(e) => insertEmoji(emoji, e.timeStamp)}
                                                >
                                                    {emoji}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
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
