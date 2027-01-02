import lazyPanel from "./lazyPanel";
const Board = lazyPanel(() => import("./Board"));
import {Invitation} from "./BoardLive";
import useStudio from "./useStudio";
import "./studio.css";
import WorkspaceDialogs from "./WorkspaceDialogs";
import { review, downloadZip, dropped } from "../../services/workspaceArchive";
import "./explorer.css";
import useActivity from "../../hooks/useActivity";
import { Undo2, Redo2 } from "lucide-react";
import VideoCallContext from "../../context/VideoCallContext";
const VideoCallPanel = lazyPanel(() => import("../video/VideoCallPanel"));
import CallAudio from "../video/CallAudio";
import useWebRTC from "../../hooks/useWebRTC";
const ChatPanel = lazyPanel(() => import("../chat/ChatPanel"));
import useChat from "../../hooks/useChat";
import api from "../../services/api";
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
    FolderPlus,
    X,
    ChevronRight,
    PanelBottom,
    SaveAll,
    TriangleAlert,
} from "lucide-react";
import useWorkspaceFiles from "../../hooks/useWorkspaceFiles";
import { normalizeLanguage, getFileLanguage } from "../../utils/languageConfig";
import ShareRoomModal from "../rooms/ShareRoomModal";
const CodeEditor = lazyPanel(() => import("./CodeEditor"));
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
import "./activity.css";

const preferences = "codecollab.editor.v2";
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
    ["New folder", "folder"],
    ["Find in files", "Find in files"],
    ["Replace in files", "Replace in files"],
    ["Recent files", "Recent files"],
    ["Reopen closed tab", "reopen"],
    ["Recycle bin", "Recycle bin"],
    ["Download workspace ZIP", "zip"],
    ["Editor settings", "settings"],
];

function readPrefs() {
    try {
        const saved = localStorage.getItem(preferences);
        if (saved) return { ...Settings.defaults, ...JSON.parse(saved) };
        const previous = JSON.parse(localStorage.getItem("codecollab.editor.v1"));
        return {
            ...Settings.defaults,
            ...previous,
            theme: previous?.theme === "hc-black" ? "hc-black" : Settings.defaults.theme,
        };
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
    const [media,setMedia]=useState({camera:false,microphone:false});
    const queue=useRef(Promise.resolve());
    useEffect(()=>{
        let active=true;
        async function load(){
            try{
                const {data}=await api.get("/account/preferences");
                if(!active)return;
                configure(old=>({...old,...data.editor}));
                setMedia(data.media);
            }catch{if(active)notify("Account preferences unavailable. Using local editor settings.")}
        }
        load();
        connection.socket?.on("preferences:changed",load);
        connection.socket?.on("connect",load);
        return ()=>{active=false;connection.socket?.off("preferences:changed",load);connection.socket?.off("connect",load);};
    },[connection.socket]);
    function updateEditor(next){
        configure(next);
        try{localStorage.setItem(preferences,JSON.stringify(next))}catch{notify("Browser storage unavailable.")}
        const editor=Object.fromEntries(Object.keys(Settings.defaults).map(k=>[k,next[k]]));
        queue.current=queue.current.then(()=>api.patch("/account/preferences",{editor})).catch(()=>notify("Could not sync editor preferences."));
    }
    const binding = useRef(null);
    const setBinding = useCallback((session) => {
        binding.current = session;
    }, []);
    const shared = starterCode === undefined;
    const socket = presence?.status === "Connected" ? connection?.socket : null;
    const studio=useStudio(room._id,socket,presence?.userId,shared&&!locked);
    const role=presence?.members?.find(m=>m.id===presence?.userId)?.role||room.role;
    const viewer=role==="viewer";
    const writeRestricted = viewer || studio.info.canWrite === false;
    const runner=useRef(null);
    const [prefs,setPrefs]=useState(()=>{
        try{return JSON.parse(localStorage.getItem("cc.layout")||"{}");}catch{return {};}
    });
    const fs = useWorkspaceFiles(
        room._id,
        starterCode,
        settings.autoSave,
        locked || writeRestricted,
        shared,
        binding,
        socket,
    );
    const { active } = fs;
    const live = Boolean(shared && active && !active.local);
    const activity = useActivity(socket, room._id, fs, editor, presence?.online);
    const readOnly = writeRestricted || locked || (live && (!socket || !active.liveReady));
    const [explorer, setExplorer] = useState(() => prefs.explorer ?? window.innerWidth > 760);
    const [bottom, setBottom] = useState(() => prefs.bottom ?? window.innerHeight > 600);
    const [tab, setTab] = useState("Output");
    const destination = new URLSearchParams(window.location.search).get("open");
    const [panel, setPanel] = useState(
        destination === "mention" ? "Chat" :
        destination === "video" && room.videoEnabled !== false ? "Video" : ""
    );
    const ended = presence?.status === "Room ended";
    const chatState = useChat(
        shared && (!locked || ended) ? room._id : null,
        socket,
        presence?.userId,
        panel === "Chat",
        ended,
    );
    const chat={...chatState,members:presence?.members,viewer,manager:role==="host"||role==="co-host"};
    const [split, setSplit] = useState(!!prefs.split);
    const [full, setFull] = useState(false);
    const [left, setLeft] = useState(prefs.left||252);
    const [right, setRight] = useState(prefs.right||282);
    const [height, setHeight] = useState(prefs.height||275);
    useEffect(()=>{
        try{
            localStorage.setItem("cc.layout",JSON.stringify({...prefs,left,right,height,explorer,bottom,split}));
        }catch{ /* Storage is optional. */ }
    },[left,right,height,explorer,bottom,split,prefs]);
    const [position, setPosition] = useState({ lineNumber: 1, column: 1 });
    const [problems, diagnose] = useState([]);
    const [dialog, setDialog] = useState(["board","lecture"].includes(destination)?{name:"Board"}:null);
    const [notice, notify] = useState("");
    const lang = normalizeLanguage(room.language);
    const modal = (name, file) => setDialog({ name, file });
    const dismiss = () => setDialog(null);
    const [reveal, setReveal] = useState(null);
    const [jump, setJump] = useState(null);
    useEffect(() => {
        if (!jump || active?._id !== jump.id || (live && !active.liveReady)) return;
        const frame = requestAnimationFrame(() => {
            const instance = editor.current;
            if (instance?.getModel()) {
                const pos = instance.getModel().getPositionAt(jump.offset);
                instance.setPosition(pos);
                instance.revealPositionInCenter(pos);
                instance.focus();
            }
            setJump(null);
        });
        return () => cancelAnimationFrame(frame);
    }, [active, jump, live]);
    function revealFolder(folder) {
        setExplorer(true);
        fs.setParentId(folder?._id ?? null);
        setReveal({ id: folder?._id });
    }
    async function importFiles(input, parent) {
        try {
            if (locked || fs.preview || parent?.local)
                throw Error("Select a shared workspace folder to import.");
            const batch = await review(await input);
            modal("Review import", { ...batch, parent });
        } catch (err) {
            fs.setError(err.message);
        }
    }
    async function exportEntry(file) {
        try {
            if (!file || file.kind === "folder") await downloadZip(fs, file);
            else if (!fs.preview && !file.local && !file.livePending) {
                const latest = (await fs.api.list()).find((f) => f._id === file._id);
                if (!latest) throw Error("File no longer available.");
                fs.download(latest);
            } else if (file.source && file.content === undefined)
                fs.download({ ...file, content: await file.source.text() });
            else fs.download(file);
        } catch (err) {
            fs.setError(err.message);
        }
    }
    const trail = [];
    let ancestor = active?.parentId;
    while (ancestor) {
        const folder = fs.folders.find((f) => f._id === ancestor);
        if (!folder) break;
        trail.unshift(folder);
        ancestor = folder.parentId;
    }
    const show = (name) => {
        if (innerWidth < 900) setExplorer(false);
        setPanel(panel === name ? "" : name);
    };
    const calling = ["Voice", "Video", "Share"].includes(panel);
    const video = useWebRTC(
        shared && !locked && room.videoEnabled !== false ? socket : null,
        room._id,
        presence?.userId,
        setPanel,
        media,
    );
    const showPanel = (name) => {
        if (name === "Share" && video.me) {
            video.toggle("share");
            setPanel("Video");
        } else if (video.me && ["Voice", "Video"].includes(name)) {
            setPanel(calling ? "" : "Video");
        } else show(name);
    };
    const run = (mode="code") => {
        if(prefs.zen)setPrefs({...prefs,zen:false});
        runner.current?.start(mode);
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
            if (e.target.closest?.("dialog")) return;
            if (dialog) {
                if (e.key === "Escape" && dialog.name === "Invite") dismiss();
                return;
            }
            if (!e.ctrlKey && !e.metaKey) return;
            const key = e.key.toLowerCase();
            if(key==="enter"&&!readOnly&&!fs.preview&&active&&!active.local){
                e.preventDefault();e.stopPropagation();
                if(!e.repeat)run(e.shiftKey?"all":"code");
                return;
            }
            if(shared && e.altKey && key===(prefs.shortcut||"k")){
                e.preventDefault(); modal("Board");return;
            }
            if (e.shiftKey && ["f", "h", "t"].includes(key)) {
                e.preventDefault();
                e.stopPropagation();
                if (key === "t") fs.reopen();
                else modal(key === "f" ? "Find in files" : "Replace in files");
                return;
            }
            if (
                ["w", "tab"].includes(key) ||
                (e.altKey && ["arrowleft", "arrowright"].includes(key))
            ) {
                activity.follow(null);
                e.preventDefault();
                e.stopPropagation();
                if (key === "w") {
                    if (active) fs.close([active._id]);
                } else {
                    const candidates = fs.sorted.filter(
                        (f) => f._id !== active?._id && fs.tabs.includes(f._id),
                    );
                    const next =
                        e.shiftKey || key === "arrowleft" ? candidates.at(-1) : candidates[0];
                    if (next) select(next._id);
                }
                return;
            }
            if (!["s", "p"].includes(key)) return;
            e.preventDefault();
            e.stopPropagation();
            if (key === "s") saveEditor(e.shiftKey);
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
        if (locked && ["new", "folder", "snippet", "template"].includes(id)) return;
        if (["Find in files", "Replace in files", "Recent files", "Recycle bin"].includes(id))
            return modal(id);
        if (id === "reopen") return fs.reopen();
        if (id === "zip") return exportEntry(null);
        if (id === "new") return modal("New file");
        if (id === "folder") return modal("New folder");
        if (id === "save") return saveEditor(true);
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
    const latestFiles=useRef(fs);
    useEffect(()=>{latestFiles.current=fs},[fs]);
    async function saveEditor(all=false){
        const instance=editor.current;
        if(settings.formatOnSave&&!readOnly&&instance){
            const action=instance.getAction("editor.action.formatDocument");
            if(action?.isSupported()){
                try{await action.run()}catch{notify("Formatter unavailable. Saving without formatting.")}
                await new Promise(resolve=>requestAnimationFrame(resolve));
                if(editor.current!==instance||latestFiles.current.active?._id!==active?._id)return;
            }
        }
        latestFiles.current.save(all);
    }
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
        <div
            ref={root}
            className={prefs.zen ? "cc-ide zen" : "cc-ide"}
            onPointerDownCapture={(e) => {
                if (activity.following && e.target.closest(".editors,.tablist,.explorer"))
                    activity.follow(null);
            }}
            onKeyDownCapture={(e) => {
                if (activity.following && e.target.closest(".editors")) activity.follow(null);
            }}
        >
            <VideoCallContext.Provider value={video}>
                <CallAudio minimized={!calling} restore={() => setPanel("Video")} />
                {prefs.zen&&<button className="zen-exit" onClick={()=>setPrefs({...prefs,zen:false})}>Exit focus mode</button>}
                <WorkspaceNavbar
                    sharing={video.me?.sharing}
                    inCall={!!video.me}
                    unread={chat.unread}
                    presence={presence}
                    room={room}
                    fs={fs}
                    onBack={back}
                    fullscreen={full}
                    onToggleFullscreen={toggle}
                    panel={panel}
                    show={showPanel}
                    modal={modal}
                    saveEditor={saveEditor}
                    run={()=>run()} runDisabled={readOnly||!active||!!active?.local}
                />
                {locked && (
                    <div className="strip alert" role="status">
                        <TriangleAlert size={16} /> {presence.status}. Read-only workspace. Open any
                        draft to copy or download it.
                        {active && (
                            <button onClick={() => fs.download(active)}>Download file</button>
                        )}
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
                {activity.following && (
                    <div className="strip follow-strip">
                        <strong>
                            {activity.target && activity.file
                                ? "Following " +
                                  activity.target.name +
                                  " · " +
                                  activity.file.name +
                                  (activity.target.line ? " · Ln " + activity.target.line : "")
                                : "Waiting for a shared file"}
                        </strong>
                        <button onClick={() => activity.follow(null)}>Stop following (Esc)</button>
                    </div>
                )}
                <Invitation studio={studio} visible={!!title} open={()=>modal("Board")}/>
                {fs.toast && (
                    <div className="file-toast" role="status">
                        {fs.toast}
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
                            icon={FolderPlus}
                            label="Create folder"
                            disabled={locked || fs.busy}
                            onClick={() => modal("New folder")}
                        />
                        <Tool
                            icon={Search}
                            label="Quick open (Ctrl+P)"
                            onClick={() => modal("Quick open")}
                        />
                        <Tool
                            icon={Search}
                            label="Find in files (Ctrl+Shift+F)"
                            onClick={() => modal("Find in files")}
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
                            onClick={() => saveEditor(true)}
                        />
                        <Tool
                            icon={SquareTerminal}
                            label="Input and output"
                            active={bottom}
                            onClick={() => setBottom(!bottom)}
                        />
                        <Tool
                            icon={Settings2}
                            label="Preferences"
                            onClick={() => modal("Settings")}
                        />
                    </nav>
                    {explorer && (
                        <div className="side left" style={{ width: left }}>
                            <FileExplorer
                                importFiles={importFiles}
                                exportEntry={exportEntry}
                                reveal={reveal}
                                activity={activity}
                                user={presence?.userId}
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
                    <main
                        onDragOver={(e) => {
                            if (e.dataTransfer.types.includes("Files")) e.preventDefault();
                        }}
                        onDrop={(e) => {
                            if (e.dataTransfer.files.length) {
                                e.preventDefault();
                                importFiles(
                                    dropped(e.dataTransfer),
                                    fs.folders.find((f) => f._id === fs.parentId),
                                );
                            }
                        }}
                    >
                        <FileTabs
                            activity={activity}
                            user={presence?.userId}
                            fs={fs}
                            modal={modal}
                            split={split}
                            toggle={() => setSplit(!split)}
                        />
                        <div className="crumbs">
                            {live && (
                                <>
                                    <Tool
                                        label="Undo my edit"
                                        icon={Undo2}
                                        disabled={readOnly || !active.canUndo}
                                        onClick={() => binding.current?.undo(false)}
                                    />
                                    <Tool
                                        label="Redo my edit"
                                        icon={Redo2}
                                        disabled={readOnly || !active.canRedo}
                                        onClick={() => binding.current?.undo(true)}
                                    />
                                </>
                            )}
                            <button onClick={() => revealFolder(null)}>Workspace</button>
                            {trail.map((f) => (
                                <button
                                    className="crumb-folder"
                                    key={f._id}
                                    onClick={() => revealFolder(f)}
                                >
                                    <ChevronRight size={13} />
                                    {f.name}
                                </button>
                            ))}
                            {active && (
                                <>
                                    <ChevronRight size={13} />
                                    {active.name}
                                </>
                            )}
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
                                    <button
                                        disabled={locked || fs.busy}
                                        onClick={() => modal("New folder")}
                                    >
                                        New folder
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
                                studio={studio} active={active} runner={runner} editor={editor} key={room._id}
                                disabled={readOnly||!active||!!active?.local||fs.preview}
                                problems={active ? problems : []}
                            />
                        </div>
                    </main>
                    {panel &&
                        (!locked || panel === "Participants" || (ended && panel === "Chat")) && (
                            <div className="side right" style={{ width: right }}>
                                <Resizer
                                    label="Collaboration width"
                                    reverse
                                    value={right}
                                    set={setRight}
                                    min={230}
                                    max={480}
                                />
                                {calling ? (
                                    <VideoCallPanel panel={panel} close={() => setPanel("")} />
                                ) : panel === "Chat" ? (
                                    <ChatPanel
                                        chat={chat}
                                        editor={editor}
                                        ended={ended}
                                        host={room.host?._id || room.host}
                                        close={() => setPanel("")}
                                    />
                                ) : (
                                    <ParticipantsPanel
                                        activity={activity}
                                        files={fs.files}
                                        presence={presence}
                                        key={panel}
                                        room={room}
                                        panel={panel}
                                        close={() => setPanel("")}
                                        preview={fs.preview}
                                    />
                                )}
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
                {title === "Invite" && (
                    <ShareRoomModal roomCode={room.roomCode} onClose={dismiss} />
                )}
                {title && title !== "Invite" && (
                    <Dialog key={title} title={title} close={dismiss}>
                        {title==="Board" && <Board close={dismiss} studio={studio} editor={editor} members={presence?.members||[]} />}
                        {title === "Settings" && (
                            <Settings
                                settings={settings}
                                set={updateEditor}
                            />
                        )}
                        <WorkspaceDialogs
                            title={title}
                            fs={fs}
                            dialog={dialog}
                            target={target}
                            close={dismiss}
                            select={(id, offset) => {
                                activity.follow(null);
                                select(id);
                                setJump({ id, offset });
                            }}
                        />
                        {title === "Undo file operation" && fs.undoStep && (
                            <div className="stack">
                                <p>Undo the last file operation on {fs.undoStep.file.name}?</p>
                                <button
                                    onClick={() => {
                                        dismiss();
                                        fs.undoTree();
                                    }}
                                >
                                    Undo
                                </button>
                            </div>
                        )}
                        {["Quick open", "Recent files"].includes(title) && (
                            <Picker
                                items={fs.sorted
                                    .filter(
                                        (f) =>
                                            title !== "Recent files" || fs.recent.includes(f._id),
                                    )
                                    .map((f) => [fs.path(f), f._id])}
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
                                    [
                                        "Loop · C / C++ / Java",
                                        "for (int i = 0; i < n; i++) {\n    \n}",
                                    ],
                                    ["Loop · Rust", "for item in items {\n    \n}"],
                                    ["Loop · Go", "for i := 0; i < n; i++ {\n    \n}"],
                                ]}
                                choose={insert}
                            />
                        )}
                        {title === "Tab actions" && (
                            <div className="stack">
                                <button
                                    disabled={!target}
                                    onClick={() => {
                                        fs.close(
                                            fs.tabs.filter(
                                                (id) => id !== target._id && !fs.pins.includes(id),
                                            ),
                                        );
                                        dismiss();
                                    }}
                                >
                                    Close other tabs
                                </button>
                                <button
                                    onClick={() => {
                                        fs.close(fs.tabs.filter((id) => !fs.pins.includes(id)));
                                        dismiss();
                                    }}
                                >
                                    Close unpinned tabs
                                </button>
                                {target && (
                                    <button
                                        onClick={() => {
                                            fs.togglePin(target._id);
                                            dismiss();
                                        }}
                                    >
                                        {fs.pins.includes(target._id) ? "Unpin tab" : "Pin tab"}
                                    </button>
                                )}
                                <button
                                    onClick={() => {
                                        fs.reopen();
                                        dismiss();
                                    }}
                                >
                                    Reopen closed tab
                                </button>
                                <button onClick={() => modal("Recent files")}>Recent files</button>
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
            </VideoCallContext.Provider>
        </div>
    );
}
