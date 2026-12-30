import { dropped } from "../../services/workspaceArchive";
import {
    Upload,
    FolderInput,
    Archive,
    ChevronsDownUp,
    History,
    Undo2,
    ClipboardPaste,
} from "lucide-react";
import { useEffectEvent, useEffect, useState, useRef } from "react";
import {
    Check,
    ChevronDown,
    ChevronRight,
    Folder,
    FolderOpen,
    FolderPlus,
    Trash2,
    FilePlus2,
    RefreshCw,
    Ellipsis,
    X,
    FileCode2,
    FileText,
    Braces,
    Hash,
} from "lucide-react";
import FileAvatars from "./FileAvatars";
import { Tool } from "./Tools";
import { languages } from "./languages";

export function FileIcon({ file }) {
    const Icon =
        { json: Braces, css: Hash, markdown: FileText, plaintext: FileText }[file.language] ||
        FileCode2;
    const color = {
        javascript: "#facc15",
        typescript: "#60a5fa",
        python: "#4ade80",
        html: "#fb923c",
        css: "#38bdf8",
        java: "#f87171",
        rust: "#fdba74",
        go: "#22d3ee",
        cpp: "#818cf8",
        c: "#a5b4fc",
        markdown: "#94a3b8",
        json: "#fde047",
    }[file.language];
    return (
        <span title={languages[file.language]?.label} style={{ color: color || "#cbd5e1" }}>
            <Icon size={15} />
        </span>
    );
}

function focusName(node) {
    if (node) node.scrollIntoView({ block: "nearest" });
}

export default function FileExplorer({
    importFiles,
    exportEntry,
    reveal,
    activity,
    user,
    fs,
    modal,
    hide,
    select,
}) {
    const [query, search] = useState("");
    const [collapsed, setCollapsed] = useState(new Set());
    const picker = useRef(null);
    const [draft, setDraft] = useState(null);

    function startChild(folder, action) {
        const parent = folder?._id ?? null;
        fs.setParentId(parent);
        search("");
        setCollapsed((previous) => {
            const next = new Set(previous);
            let item = folder;
            while (item) {
                next.delete(item._id);
                item = fs.folders.find((f) => f._id === item.parentId);
            }
            return next;
        });
        setDraft({ parent, action, key: crypto.randomUUID() });
    }

    function creation(folder, depth) {
        const parent = folder?._id ?? null;
        if (fs.locked || draft?.parent !== parent) return null;
        return (
            <form
                key={draft.key}
                className="child-form"
                style={{ marginLeft: Math.min(depth, 6) * 10 + 6 }}
                onKeyDown={(e) => {
                    if (e.key === "Escape") setDraft(null);
                }}
                onSubmit={async (e) => {
                    e.preventDefault();
                    const name = e.currentTarget.elements.childName.value.trim();
                    const created = await fs.nameAction(draft.action, null, name, "", parent);
                    if (created) setDraft((current) => (current === draft ? null : current));
                }}
            >
                {draft.action === "New file" ? <FilePlus2 size={15} /> : <FolderPlus size={15} />}
                <input
                    autoFocus
                    ref={focusName}
                    required
                    name="childName"
                    maxLength={100}
                    aria-label={
                        draft.action + " name in " + (folder ? fs.path(folder) : "Workspace root")
                    }
                    placeholder={draft.action === "New file" ? "Filename.ext" : "Folder name"}
                />
                <Tool
                    type="submit"
                    icon={Check}
                    label="Create item"
                    disabled={fs.locked || fs.busy}
                />
                <Tool icon={X} label="Cancel creation" onClick={() => setDraft(null)} />
            </form>
        );
    }
    const [menu, showMenu] = useState(null);
    const [rename, editName] = useState(null);
    const container = useRef(null);
    const upload = useRef(null);
    const directory = useRef(null);
    const activeId = fs.active?._id;
    const activePath = fs.active && fs.path(fs.active);
    useEffect(() => {
        if (!menu) return;
        const outside = (e) => {
            if (!e.target.closest(".file-menu")) showMenu(null);
        };
        const escape = (e) => {
            if (e.key === "Escape") showMenu(null);
        };
        document.addEventListener("pointerdown", outside);
        window.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("pointerdown", outside);
            window.removeEventListener("keydown", escape);
        };
    }, [menu]);
    const lastReveal = useRef(null);
    const expand = useEffectEvent((id) => {
        setCollapsed((old) => {
            const next = new Set(old);
            let row = fs.entries.find((f) => f._id === id);
            while (row) {
                if (row.kind === "folder") next.delete(row._id);
                row = fs.folders.find((f) => f._id === row.parentId);
            }
            return next;
        });
    });
    useEffect(() => {
        if (!activeId && !reveal) return;
        const id = reveal && lastReveal.current !== reveal ? reveal.id : activeId;
        lastReveal.current = reveal;
        const timer = requestAnimationFrame(() => {
            search("");
            expand(id);
            requestAnimationFrame(() =>
                container.current
                    ?.querySelector('[data-entry="' + id + '"]')
                    ?.scrollIntoView({ block: "nearest" }),
            );
        });
        return () => cancelAnimationFrame(timer);
    }, [activeId, activePath, reveal]);
    function renameRow(file) {
        setDraft(null);
        editName(file._id);
    }
    function drop(e, parent) {
        e.preventDefault();
        e.stopPropagation();
        if (fs.busy || fs.locked) return;
        if (e.dataTransfer.files.length) return importFiles(dropped(e.dataTransfer), parent);
        const item = fs.entries.find(
            (f) => f._id === e.dataTransfer.getData("application/x-collab-entry"),
        );
        if (item) fs.transfer(item, parent?._id ?? null, e.ctrlKey || e.altKey);
    }
    function paste(parent) {
        const item = fs.entries.find((f) => f._id === fs.clipboard?.id);
        if (item) fs.transfer(item, parent?._id ?? null, fs.clipboard.copy);
    }
    function key(e, file) {
        if (e.target.tagName === "INPUT" || fs.locked || fs.busy) return;
        if (e.key === "F2" && file) {
            e.preventDefault();
            renameRow(file);
        }
        if (e.key === "Delete" && file) modal("Delete entry", file);
        if (!e.ctrlKey && !e.metaKey) return;
        const k = e.key.toLowerCase();
        if (k === "v") {
            e.preventDefault();
            paste(file?.kind === "folder" ? file : destination);
        }
        if (file && !file.local && ["c", "x"].includes(k)) {
            e.preventDefault();
            fs.clip({ id: file._id, copy: k === "c" });
            fs.setToast(k === "c" ? "Copied " + file.name : "Cut " + file.name);
        }
    }
    function popup() {
        if (!menu) return null;
        const f = menu.file;
        const folder = f?.kind === "folder";
        const shared = !fs.preview && !f?.local;
        const actions = [
            ...(!f || folder
                ? [
                      ["New file", () => startChild(f, "New file")],
                      ["New folder", () => startChild(f, "New folder")],
                  ]
                : []),
            ...(f && shared
                ? [
                      ["Cut", () => fs.clip({ id: f._id, copy: false })],
                      ["Copy", () => fs.clip({ id: f._id, copy: true })],
                  ]
                : []),
            ...((folder || !f) && shared && fs.clipboard ? [["Paste", () => paste(f)]] : []),
            ...(f
                ? [
                      ["Rename", () => renameRow(f)],
                      [
                          "Copy relative path",
                          () =>
                              navigator.clipboard
                                  .writeText(fs.path(f))
                                  .then(() => fs.setToast("Path copied"))
                                  .catch(() => fs.setError("Clipboard unavailable.")),
                      ],
                  ]
                : []),
            ...(f && shared && !folder
                ? [["Version history", () => modal("Version history", f)]]
                : []),
            ...(f && !folder ? [["Duplicate", () => modal("Duplicate", f)]] : []),
            [folder || !f ? "Download ZIP" : "Download file", () => exportEntry(f)],
            ...(f ? [["Delete", () => modal("Delete entry", f)]] : []),
        ];
        return (
            <div
                className="file-menu"
                role="menu"
                style={{
                    left: Math.max(4, Math.min(menu.x, innerWidth - 204)),
                    top: Math.max(4, Math.min(menu.y, innerHeight - actions.length * 33 - 18)),
                }}
            >
                {actions.map(([name, run]) => (
                    <button
                        key={name}
                        role="menuitem"
                        onClick={() => {
                            showMenu(null);
                            run();
                        }}
                    >
                        {name}
                    </button>
                ))}
            </div>
        );
    }
    function actions(file, e) {
        if (fs.locked || fs.busy) return;
        const rect = e.currentTarget.getBoundingClientRect();
        showMenu({ file, x: e.clientX || rect.left, y: e.clientY || rect.bottom });
    }
    const children = new Map();
    for (const entry of fs.entries) {
        const parent = entry.parentId ?? null;
        if (!children.has(parent)) children.set(parent, []);
        children.get(parent).push(entry);
    }
    function toggle(id) {
        const next = new Set(collapsed);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setCollapsed(next);
    }
    function tree(parent, depth = 0) {
        const rows = children.get(parent) || [];
        return rows
            .sort(
                (a, b) =>
                    Number(b.kind === "folder") - Number(a.kind === "folder") ||
                    a.name.localeCompare(b.name),
            )
            .map((file) => {
                const folder = file.kind === "folder";
                const closed = collapsed.has(file._id);
                const selected = folder ? fs.parentId === file._id : fs.active === file;
                if (!folder && query && !fs.path(file).toLowerCase().includes(query.toLowerCase()))
                    return null;
                return (
                    <div key={file._id}>
                        <div
                            className={
                                "file" +
                                (folder ? " folder-row" : "") +
                                (selected ? " selected" : "")
                            }
                            style={{ "--indent": Math.min(depth, 6) * 10 + "px" }}
                            data-entry={file._id}
                            draggable={
                                !fs.preview && !fs.locked && !file.local && rename !== file._id
                            }
                            onDragStart={(e) =>
                                e.dataTransfer.setData("application/x-collab-entry", file._id)
                            }
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) =>
                                drop(
                                    e,
                                    folder ? file : fs.folders.find((f) => f._id === file.parentId),
                                )
                            }
                            onKeyDown={(e) => key(e, file)}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                if (!fs.locked) actions(file, e);
                            }}
                        >
                            {rename === file._id ? (
                                <form
                                    className="child-form"
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        if (
                                            await fs.nameAction(
                                                "Rename",
                                                file,
                                                e.currentTarget.elements.entryName.value.trim(),
                                            )
                                        )
                                            editName(null);
                                    }}
                                >
                                    <input
                                        autoFocus
                                        name="entryName"
                                        aria-label="Rename entry"
                                        required
                                        maxLength={100}
                                        defaultValue={file.name}
                                        onFocus={(e) => e.target.select()}
                                        onKeyDown={(e) => {
                                            if (e.key === "Escape") editName(null);
                                        }}
                                    />
                                    <Tool type="submit" label="Apply rename" icon={Check} />
                                    <Tool
                                        label="Cancel rename"
                                        icon={X}
                                        onClick={() => editName(null)}
                                    />
                                </form>
                            ) : (
                                <>
                                    <button
                                        title={fs.path(file)}
                                        aria-expanded={folder ? !closed : undefined}
                                        onClick={() => {
                                            if (folder) {
                                                setDraft(null);
                                                fs.setParentId(file._id);
                                                toggle(file._id);
                                            } else {
                                                setDraft(null);
                                                fs.setParentId(file.parentId ?? null);
                                                select(file._id);
                                            }
                                        }}
                                    >
                                        {folder &&
                                            (closed ? (
                                                <ChevronRight size={12} />
                                            ) : (
                                                <ChevronDown size={12} />
                                            ))}
                                        {folder ? (
                                            closed ? (
                                                <Folder size={15} />
                                            ) : (
                                                <FolderOpen size={15} />
                                            )
                                        ) : (
                                            <FileIcon file={file} />
                                        )}
                                        <span className="truncate">{file.name}</span>
                                        {fs.git[file._id] && <small title={"GitHub snapshot: "+fs.git[file._id]}>{fs.git[file._id][0]}</small>}
                                        <FileAvatars file={file} activity={activity} user={user} />
                                        {!folder && file.content !== undefined && (
                                            <small className="entry-size">
                                                {new Blob([file.content]).size} B
                                            </small>
                                        )}
                                        {file.content !== file.saved && <i title="Unsaved" />}
                                    </button>
                                    {folder && (
                                        <div className="child-tools">
                                            <Tool
                                                icon={FilePlus2}
                                                label={"New file in " + fs.path(file)}
                                                disabled={fs.locked || fs.busy}
                                                onClick={() => startChild(file, "New file")}
                                            />
                                            <Tool
                                                icon={FolderPlus}
                                                label={"New folder in " + fs.path(file)}
                                                disabled={fs.locked || fs.busy}
                                                onClick={() => startChild(file, "New folder")}
                                            />
                                        </div>
                                    )}
                                    <Tool
                                        label={"Actions for " + file.name}
                                        icon={Ellipsis}
                                        disabled={fs.locked}
                                        onClick={(e) => actions(file, e)}
                                    />
                                    {file.local && folder && !file.parentId ? (
                                        <Tool
                                            label={"Close local folder " + file.name}
                                            icon={X}
                                            disabled={fs.locked || fs.busy}
                                            onClick={() => fs.closeLocal(file)}
                                        />
                                    ) : (
                                        <Tool
                                            className="tool trash"
                                            label={
                                                (file.local ? "Remove copy of " : "Delete ") +
                                                file.name
                                            }
                                            icon={Trash2}
                                            disabled={fs.locked || fs.busy}
                                            onClick={() => modal("Delete entry", file)}
                                        />
                                    )}
                                </>
                            )}
                        </div>
                        {folder && (!closed || query) && (
                            <>
                                {creation(file, depth + 1)}
                                {tree(file._id, depth + 1)}
                            </>
                        )}
                    </div>
                );
            });
    }
    const destination = fs.folders.find((f) => f._id === fs.parentId);
    function create(title) {
        startChild(destination, title);
    }
    return (
        <aside
            className="explorer"
            ref={container}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => drop(e, null)}
        >
            {popup()}
            <div className="strip">
                <strong>Explorer</strong>
                {!fs.preview && (
                    <Tool
                        label="Refresh files"
                        icon={RefreshCw}
                        disabled={fs.locked || fs.busy}
                        onClick={fs.refresh}
                    />
                )}
                <Tool label="Hide explorer" icon={X} onClick={hide} />
            </div>
            <div className="folder-actions">
                <Tool
                    label="New file"
                    icon={FilePlus2}
                    disabled={fs.locked || fs.busy}
                    onClick={() => create("New file")}
                >
                    New file
                </Tool>
                <Tool
                    label="New folder"
                    icon={FolderPlus}
                    disabled={fs.locked || fs.busy}
                    onClick={() => create("New folder")}
                >
                    New folder
                </Tool>
                <Tool
                    label="Open local folder"
                    icon={FolderOpen}
                    disabled={fs.locked || fs.busy}
                    onClick={() => picker.current.click()}
                >
                    Open local folder
                </Tool>
            </div>
            <div className="explorer-tools">
                <Tool
                    label="Collapse all folders"
                    icon={ChevronsDownUp}
                    onClick={() => {
                        search("");
                        setCollapsed(new Set(fs.folders.map((f) => f._id)));
                    }}
                />
                {!fs.preview && (
                    <>
                        <Tool
                            label="Import files or ZIP"
                            icon={Upload}
                            disabled={fs.busy || fs.locked}
                            onClick={() => upload.current.click()}
                        />
                        <Tool
                            label="Import folder"
                            icon={FolderInput}
                            disabled={fs.busy || fs.locked}
                            onClick={() => directory.current.click()}
                        />
                        <Tool
                            label="Recycle bin"
                            icon={History}
                            onClick={() => modal("Recycle bin")}
                        />
                        <Tool
                            label="Undo file operation"
                            icon={Undo2}
                            disabled={!fs.undoStep || fs.locked || fs.busy}
                            onClick={() => modal("Undo file operation")}
                        />
                        <Tool
                            label="Paste here"
                            icon={ClipboardPaste}
                            disabled={!fs.clipboard || fs.locked || fs.busy}
                            onClick={() => paste(destination)}
                        />
                    </>
                )}
                <Tool
                    label="Download workspace ZIP"
                    icon={Archive}
                    onClick={() => exportEntry(null)}
                />
            </div>
            {[0, 1].map((i) => (
                <input
                    key={i}
                    ref={i ? directory : upload}
                    hidden
                    type="file"
                    multiple
                    aria-label={i ? "Choose shared folder" : "Choose shared files"}
                    webkitdirectory={i ? "" : undefined}
                    onChange={(e) => {
                        const batch = Array.from(e.target.files, (file) => ({
                            path: file.webkitRelativePath || file.name,
                            file,
                        }));
                        if (batch.length) importFiles(batch, destination);
                        e.target.value = "";
                    }}
                />
            ))}
            <input
                ref={picker}
                type="file"
                hidden
                multiple
                webkitdirectory=""
                onChange={(e) => {
                    if (e.target.files.length) fs.openLocal(Array.from(e.target.files));
                    e.target.value = "";
                    search("");
                }}
            />
            <input
                placeholder="Filter files"
                aria-label="Filter files"
                value={query}
                onChange={(e) => search(e.target.value)}
            />
            <button
                className="tree-root"
                onContextMenu={(e) => {
                    e.preventDefault();
                    actions(null, e);
                }}
                onKeyDown={(e) => key(e, null)}
                aria-pressed={!destination}
                onClick={() => {
                    setDraft(null);
                    fs.setParentId(null);
                }}
            >
                Workspace root
            </button>
            {destination && (
                <div className="creation-target" title={fs.path(destination)}>
                    Create in <strong>{fs.path(destination)}</strong>
                </div>
            )}
            {fs.entries.some((f) => f.local) && (
                <small className="local-note">
                    Local folders are private copies. Save downloads the current file.
                </small>
            )}
            {creation(null, 0)}
            {tree(null)}
            {!draft && !fs.entries.length && <p>{fs.busy ? "Loading…" : "No files yet"}</p>}
        </aside>
    );
}
