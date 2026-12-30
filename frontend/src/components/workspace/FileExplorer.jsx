import { useState, useRef } from "react";
import {
    Check,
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

export default function FileExplorer({ fs, modal, hide, select }) {
    const [query, search] = useState("");
    const [collapsed, setCollapsed] = useState(new Set());
    const picker = useRef(null);
    const [draft, setDraft] = useState(null);

    function startChild(folder, action) {
        fs.setParentId(folder._id);
        search("");
        setCollapsed((previous) => {
            const next = new Set(previous);
            next.delete(folder._id);
            return next;
        });
        setDraft({ parent: folder._id, action });
    }

    function actions(file) {
        modal("File actions", file, startChild);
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
                            onContextMenu={(e) => {
                                e.preventDefault();
                                if (!fs.locked) actions(file);
                            }}
                        >
                            <button
                                title={fs.path(file)}
                                aria-expanded={folder ? !closed : undefined}
                                onClick={() => {
                                    if (folder) {
                                        fs.setParentId(file._id);
                                        toggle(file._id);
                                    } else {
                                        fs.setParentId(file.parentId ?? null);
                                        select(file._id);
                                    }
                                }}
                            >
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
                                icon={Ellipsis} disabled={fs.locked}
                                onClick={() => actions(file)}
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
                                    label={(file.local ? "Remove copy of " : "Delete ") + file.name}
                                    icon={Trash2}
                                    disabled={fs.locked || fs.busy}
                                    onClick={() => fs.remove(file)}
                                />
                            )}
                        </div>
                        {folder && (!closed || query) && (
                            <>
                                {!fs.locked && draft?.parent === file._id && (
                                    <form
                                        key={draft.action}
                                        className="child-form"
                                        style={{ marginLeft: Math.min(depth + 1, 6) * 10 + 6 }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Escape") setDraft(null);
                                        }}
                                        onSubmit={async (e) => {
                                            e.preventDefault();
                                            const name =
                                                e.currentTarget.elements.childName.value.trim();
                                            const created = await fs.nameAction(
                                                draft.action,
                                                null,
                                                name,
                                                "",
                                                file._id,
                                            );
                                            if (created) setDraft(null);
                                        }}
                                    >
                                        {draft.action === "New file" ? (
                                            <FilePlus2 size={15} />
                                        ) : (
                                            <FolderPlus size={15} />
                                        )}
                                        <input
                                            autoFocus
                                            required
                                            name="childName"
                                            maxLength={100}
                                            aria-label={draft.action + " name in " + fs.path(file)}
                                            placeholder={
                                                draft.action === "New file"
                                                    ? "Filename.ext"
                                                    : "Folder name"
                                            }
                                        />
                                        <Tool
                                            type="submit"
                                            icon={Check}
                                            label="Create item"
                                            disabled={fs.locked || fs.busy}
                                        />
                                        <Tool
                                            icon={X}
                                            label="Cancel creation"
                                            onClick={() => setDraft(null)}
                                        />
                                    </form>
                                )}
                                {tree(file._id, depth + 1)}
                            </>
                        )}
                    </div>
                );
            });
    }
    function create(title) {
        setCollapsed(new Set());
        search("");
        modal(title);
    }
    return (
        <aside className="explorer">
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
            <button className="tree-root" onClick={() => fs.setParentId(null)}>
                Workspace root
            </button>
            {fs.entries.some((f) => f.local) && (
                <small className="local-note">
                    Local folders are private copies. Save downloads the current file.
                </small>
            )}
            {tree(null)}
            {!fs.entries.length && <p>{fs.busy ? "Loading?" : "No files yet"}</p>}
        </aside>
    );
}
