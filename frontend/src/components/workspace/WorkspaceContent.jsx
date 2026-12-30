import ChatPanel from "../chat/ChatPanel";
import useChat from "../../hooks/useChat";
import useSocket from "../../hooks/useSocket";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Files,
    Search,
    SquareTerminal,
    Command,
    Settings2,
    FilePlus2,
    X,
    ChevronRight,
    PanelBottom,
    SaveAll,
    TriangleAlert,
} from "lucide-react";
import useWorkspaceFiles from "../../hooks/useWorkspaceFiles";
import { normalizeLanguage, getFileLanguage } from "../../utils/languageConfig";
import ShareRoomModal from "../rooms/ShareRoomModal";
import CodeEditor from "./CodeEditor";
import WorkspaceNavbar from "./WorkspaceNavbar";
import FileExplorer from "./FileExplorer";
import FileTabs from "./FileTabs";
import WorkspaceStatusBar from "./WorkspaceStatusBar";
import ParticipantsPanel from "./ParticipantsPanel";
import OutputPanel from "./OutputPanel";
import Settings from "./Settings";
import { Dialog, Tool, Picker, Resizer } from "./Tools";
import { languages, templates } from "./languages";
import "./workspace.css";

const preferences = "codecollab.editor.v1";
const commands = [
    ["Find", "actions.find"],
    ["Replace", "editor.action.startFindReplaceAction"],
    ["Go to line", "editor.action.gotoLine"],
    ["Symbol outline", "editor.action.quickOutline"],
    ["Duplicate line", "editor.action.copyLinesDownAction"],
    ["Move line up", "editor.action.moveLinesUpAction"],
    ["Move line down", "editor.action.moveLinesDownAction"],
    ["Toggle line comment", "editor.action.commentLine"],
    ["Format document", "editor.action.formatDocument"],
    ["Suggestions", "editor.action.triggerSuggest"],
    ["Insert starter template", "template"],
    ["Insert snippet", "snippet"],
    ["Split editor", "split"],
    ["Save all", "save"],
    ["New file", "new"],
    ["Editor settings", "settings"],
];

function readPrefs() {
    try {
        return { ...Settings.defaults, ...JSON.parse(localStorage.getItem(preferences)) };
    } catch {
        return Settings.defaults;
    }
}

export default function WorkspaceContent({ room, starterCode, onExit, presence }) {
    const navigate = useNavigate();
    const root = useRef(null);
    const editor = useRef(null);
    const [settings, configure] = useState(readPrefs);
    const locked = Boolean(presence?.locked);
    const connection = useSocket();
    const binding = useRef(null);
    const setBinding = useCallback((session) => {
        binding.current = session;
    }, []);
    const shared = starterCode === undefined;
    const fs = useWorkspaceFiles(room._id, starterCode, settings.autoSave, locked, shared, binding);
    const { active } = fs;
    const live = Boolean(shared && active && !active.local);
    const socket = presence?.status === "Connected" ? connection?.socket : null;
    const readOnly = locked || (live && (!socket || !active.liveReady));
    const [explorer, setExplorer] = useState(() => window.innerWidth > 760);
    const [bottom, setBottom] = useState(() => window.innerHeight > 600);
    const [tab, setTab] = useState("Standard Input");
    const [panel, setPanel] = useState("");
    const ended = presence?.status === "Room ended";
    const chat = useChat(shared && (!locked || ended) ? room._id : null, socket, presence?.userId, panel === "Chat", ended);
    const [split, setSplit] = useState(false);
    const [full, setFull] = useState(false);
    const [left, setLeft] = useState(252);
    const [right, setRight] = useState(282);
    const [height, setHeight] = useState(200);
    const [position, setPosition] = useState({ lineNumber: 1, column: 1 });
    const [problems, diagnose] = useState([]);
    const [dialog, setDialog] = useState(null);
    const [notice, notify] = useState("");
    const lang = normalizeLanguage(room.language);
    const modal = (name, file, startChild) => setDialog({ name, file, startChild });
    const dismiss = () => setDialog(null);
    const show = (name) => {
        if (innerWidth < 900) setExplorer(false);
        setPanel(panel === name ? "" : name);
    };
    const run = () => {
        setBottom(true);
        setTab("Output");
    };
    const select = (id) => {
        fs.open(id);
        if (innerWidth <= 760) setExplorer(false);
    };
    const back = () => {
        if (
            (fs.dirty.length || fs.busy || fs.preview) &&
            !confirm("Leave workspace? Unsaved changes will be lost.")
        )
            return;
        if (onExit) onExit();
        else navigate("/dashboard/rooms/" + room._id);
    };

    useEffect(() => {
        const sync = () => setFull(document.fullscreenElement === root.current);
        document.addEventListener("fullscreenchange", sync);
        return () => document.removeEventListener("fullscreenchange", sync);
    }, []);
    async function toggle() {
        try {
            if (full) await document.exitFullscreen();
            else await root.current.requestFullscreen();
        } catch {
            notify("Browser fullscreen unavailable. The workspace already fills this tab.");
        }
    }
    useEffect(() => {
        const keys = (e) => {
            if (dialog) {
                if (e.key === "Escape" && dialog.name === "Invite") dismiss();
                return;
            }
            if (!e.ctrlKey && !e.metaKey) return;
            const key = e.key.toLowerCase();
            if (!["s", "p"].includes(key)) return;
            e.preventDefault();
            e.stopPropagation();
            if (key === "s") fs.save(e.shiftKey);
            else modal(e.shiftKey ? "Commands" : "Quick open");
        };
        window.addEventListener("keydown", keys, true);
        return () => window.removeEventListener("keydown", keys, true);
    });
    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => notify(""), 4500);
        return () => clearTimeout(timer);
    }, [notice]);

    function action(id) {
        dismiss();
        if (locked && ["new", "snippet", "template"].includes(id)) return;
        if (id === "new") return modal("New file");
        if (id === "save") return fs.save(true);
        if (id === "settings") return modal("Settings");
        if (id === "split") return setSplit(!split);
        const instance = editor.current;
        if (!instance || !active) return notify("Open a file first.");
        if (id === "snippet") return modal("Snippets");
        requestAnimationFrame(() => {
            instance.focus();
            if (id === "template") return insert(templates[active.language]);
            const cmd = instance.getAction(id);
            if (!cmd?.isSupported())
                return notify("This action is unavailable for the current language.");
            cmd.run().catch(() => notify("Editor action unavailable."));
        });
    }

    function insert(text) {
        const instance = editor.current;
        if (!instance || readOnly) return;
        dismiss();
        instance.focus();
        instance.pushUndoStop();
        instance.executeEdits("snippet", [{ range: instance.getSelection(), text }]);
        instance.pushUndoStop();
    }

    const target = fs.entries.find((f) => f._id === dialog?.file?._id);
    const title =
        locked && !["Quick open", "Tab actions", "Settings", "Commands"].includes(dialog?.name)
            ? null
            : dialog?.name;
    const props = {
        roomId: room._id,
        file: active,
        readOnly: readOnly || fs.deleting === active?._id,
        binding,
        setBinding,
        live,
        socket,
        problem: fs.setError,
        syncPatch: (patch) => fs.replace(active._id, patch),
        settings,
        focusRef: editor,
        change: (content) => fs.replace(active._id, { content }),
        position: setPosition,
        diagnose,
    };
    return (
        <div ref={root} className="cc-ide">
            <WorkspaceNavbar
                unread={chat.unread}
                presence={presence}
                room={room}
                fs={fs}
                onBack={back}
                fullscreen={full}
                onToggleFullscreen={toggle}
                panel={panel}
                show={show}
                modal={modal}
                run={run}
            />
            {locked && (
                <div className="strip alert" role="status">
                    <TriangleAlert size={16} /> {presence.status}. Read-only workspace. Open any
                    draft to copy or download it.
                    {active && <button onClick={() => fs.download(active)}>Download file</button>}
                </div>
            )}
            {live && !locked && active.liveError && (
                <div className="strip alert">
                    Sync paused. Download this draft before refreshing.
                    <button onClick={() => fs.download(active)}>Download draft</button>
                </div>
            )}
            {(notice || fs.error) && (
                <div className="strip alert" role="alert">
                    <TriangleAlert size={16} />
                    {fs.error || notice}
                    <Tool
                        label="Dismiss"
                        icon={X}
                        onClick={() => {
                            fs.setError("");
                            notify("");
                        }}
                    />
                </div>
            )}
            <div className="desk">
                <nav className="rail" aria-label="Workspace tools">
                    <Tool
                        icon={Files}
                        label="Explorer"
                        active={explorer}
                        onClick={() => {
                            setExplorer(!explorer);
                            if (innerWidth < 900) setPanel("");
                        }}
                    />
                    <Tool
                        icon={FilePlus2}
                        label="Create file"
                        disabled={locked || fs.busy}
                        onClick={() => modal("New file")}
                    />
                    <Tool
                        icon={Search}
                        label="Quick open (Ctrl+P)"
                        onClick={() => modal("Quick open")}
                    />
                    <Tool
                        icon={Command}
                        label="Commands (Ctrl+Shift+P)"
                        onClick={() => modal("Commands")}
                    />
                    <Tool
                        icon={SaveAll}
                        label="Save all"
                        disabled={locked || fs.busy || !fs.dirty.length}
                        onClick={() => fs.save(true)}
                    />
                    <Tool
                        icon={SquareTerminal}
                        label="Input and output"
                        active={bottom}
                        onClick={() => setBottom(!bottom)}
                    />
                    <Tool icon={Settings2} label="Preferences" onClick={() => modal("Settings")} />
                </nav>
                {explorer && (
                    <div className="side left" style={{ width: left }}>
                        <FileExplorer
                            fs={fs}
                            modal={modal}
                            hide={() => setExplorer(false)}
                            select={select}
                        />
                        <Resizer
                            label="Explorer width"
                            value={left}
                            set={setLeft}
                            min={160}
                            max={430}
                        />
                    </div>
                )}
                <main>
                    <FileTabs fs={fs} modal={modal} split={split} toggle={() => setSplit(!split)} />
                    <div className="crumbs">
                        Workspace <ChevronRight size={13} />
                        {active && fs.path(active)}
                        {active && (
                            <select
                                aria-label="Editor language"
                                value={active.language}
                                onChange={(e) =>
                                    fs.replace(active._id, { language: e.target.value })
                                }
                            >
                                {Object.entries(languages).map(([key, l]) => (
                                    <option value={key} key={key}>
                                        {l.label}
                                    </option>
                                ))}
                            </select>
                        )}
                        <Tool
                            label="Toggle bottom panel"
                            icon={PanelBottom}
                            onClick={() => setBottom(!bottom)}
                        />
                    </div>
                    <div className="editors">
                        {active ? (
                            <>
                                <CodeEditor {...props} primary />
                                {split && <CodeEditor {...props} primary={false} />}
                            </>
                        ) : (
                            <div className="empty">
                                <Files size={32} />
                                <strong>
                                    {fs.busy ? "Loading files…" : "Open a file to start"}
                                </strong>
                                <button
                                    disabled={locked || fs.busy}
                                    onClick={() => modal("New file")}
                                >
                                    New file
                                </button>
                                <button onClick={() => modal("Quick open")}>
                                    Quick open · Ctrl P
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="bottom" hidden={!bottom} style={{ height }}>
                        <Resizer
                            label="Panel height"
                            vertical
                            reverse
                            value={height}
                            set={setHeight}
                            min={140}
                            max={650}
                        />
                        <OutputPanel
                            tab={tab}
                            setTab={setTab}
                            hide={() => setBottom(false)}
                            run={run}
                            problems={active ? problems : []}
                        />
                    </div>
                </main>
                {panel && (!locked || panel === "Participants" || (ended && panel === "Chat")) && (
                    <div className="side right" style={{ width: right }}>
                        <Resizer
                            label="Collaboration width"
                            reverse
                            value={right}
                            set={setRight}
                            min={230}
                            max={480}
                        />
                        {panel === "Chat" ? (
                            <ChatPanel chat={chat} editor={editor} ended={ended}
                                host={room.host?._id || room.host} close={() => setPanel("")}/>
                        ) : <ParticipantsPanel
                            presence={presence}
                            key={panel}
                            room={room}
                            panel={panel}
                            close={() => setPanel("")}
                            preview={fs.preview}
                        />}
                    </div>
                )}
            </div>
            <WorkspaceStatusBar
                presence={presence}
                room={room}
                fs={fs}
                settings={settings}
                position={position}
            />
            {title === "Invite" && <ShareRoomModal roomCode={room.roomCode} onClose={dismiss} />}
            {title && title !== "Invite" && (
                <Dialog key={title} title={title} close={dismiss}>
                    {title === "Settings" && (
                        <Settings
                            settings={settings}
                            set={(next) => {
                                configure(next);
                                try {
                                    localStorage.setItem(preferences, JSON.stringify(next));
                                } catch {
                                    notify("Preferences apply to this tab only.");
                                }
                            }}
                        />
                    )}
                    {title === "Quick open" && (
                        <Picker
                            items={fs.files.map((f) => [fs.path(f), f._id])}
                            choose={(id) => {
                                select(id);
                                dismiss();
                            }}
                        />
                    )}
                    {title === "Commands" && <Picker items={commands} choose={action} />}
                    {title === "Snippets" && (
                        <Picker
                            items={[
                                ["Print · JavaScript", "console.log();"],
                                ["Print · Python", "print()"],
                                ["Loop · JavaScript", "for (const item of items) {\n    \n}"],
                                ["Loop · Python", "for item in items:\n    pass"],
                                ["Loop · C / C++ / Java", "for (int i = 0; i < n; i++) {\n    \n}"],
                                ["Loop · Rust", "for item in items {\n    \n}"],
                                ["Loop · Go", "for i := 0; i < n; i++ {\n    \n}"],
                            ]}
                            choose={insert}
                        />
                    )}
                    {title === "File actions" && target && (
                        <div className="stack">
                            {(target.kind === "folder"
                                ? ["New file", "New folder", "Rename", "Delete"]
                                : ["Rename", "Duplicate", "Delete"]
                            ).map((a) => (
                                <button
                                    disabled={locked || fs.busy}
                                    key={a}
                                    onClick={() => {
                                        if (a === "New file" || a === "New folder") {
                                            dismiss();
                                            dialog.startChild(target, a);
                                        } else if (a === "Delete") {
                                            dismiss();
                                            fs.remove(target);
                                        } else modal(a, target);
                                    }}
                                >
                                    {a.startsWith("New ")
                                        ? a + " in " + target.name
                                        : a + " " + target.name}
                                </button>
                            ))}
                        </div>
                    )}
                    {title === "Tab actions" && (
                        <div className="stack">
                            <button
                                disabled={!target}
                                onClick={() => {
                                    fs.close(fs.tabs.filter((id) => id !== target._id));
                                    dismiss();
                                }}
                            >
                                Close other tabs
                            </button>
                            <button
                                onClick={() => {
                                    fs.close(fs.tabs);
                                    dismiss();
                                }}
                            >
                                Close all tabs
                            </button>
                            <p>Unsaved drafts stay in the explorer.</p>
                        </div>
                    )}
                    {["New folder", "New file", "Duplicate", "Rename"].includes(title) && (
                        <form
                            className="stack"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const data = new FormData(e.currentTarget);
                                const name = data.get("filename").trim();
                                const content =
                                    title === "New folder"
                                        ? ""
                                        : (target?.content ??
                                          (data.has("starter")
                                              ? templates[getFileLanguage(name)]
                                              : ""));
                                fs.nameAction(title, target, name, content);
                                setExplorer(true);
                                dismiss();
                            }}
                        >
                            {!target && (
                                <label>
                                    Create in
                                    <select
                                        value={fs.parentId ?? ""}
                                        onChange={(e) => fs.setParentId(e.target.value || null)}
                                    >
                                        <option value="">Workspace root</option>
                                        {fs.folders.map((f) => (
                                            <option key={f._id} value={f._id}>
                                                {f.local ? "Local copy / " : ""}
                                                {fs.path(f)}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            <input
                                name="filename"
                                aria-label={title === "New folder" ? "Folder name" : "Filename"}
                                autoFocus
                                required
                                maxLength={100}
                                defaultValue={
                                    target
                                        ? title === "Duplicate"
                                            ? "copy-" + target.name
                                            : target.name
                                        : title === "New folder"
                                          ? "new-folder"
                                          : languages[lang].filename
                                }
                            />
                            {!target && title === "New file" && (
                                <label>
                                    Use starter template
                                    <input type="checkbox" name="starter" defaultChecked />
                                </label>
                            )}
                            <button className="primary" disabled={locked || fs.busy}>
                                {title}
                            </button>
                        </form>
                    )}
                </Dialog>
            )}
        </div>
    );
}
