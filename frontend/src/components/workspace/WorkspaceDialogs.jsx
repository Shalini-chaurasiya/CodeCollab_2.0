import { useState, useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import { importRows } from "../../services/workspaceArchive";

function Diff({ before, after, language }) {
    const box = useRef(null);
    useEffect(() => {
        const original = monaco.editor.createModel(before, language);
        const modified = monaco.editor.createModel(after, language);
        const view = monaco.editor.createDiffEditor(box.current, {
            readOnly: true,
            originalEditable: false,
            automaticLayout: true,
            renderSideBySide: true,
            minimap: { enabled: false },
            fontSize: 12,
        });
        view.setModel({ original, modified });
        return () => {
            view.dispose();
            original.dispose();
            modified.dispose();
        };
    }, [before, after, language]);
    return <div ref={box} style={{ height: "42vh", width: "100%" }} />;
}
function Versions({ fs, file, close }) {
    const [data, set] = useState(null);
    const [index, pick] = useState(0);
    const [confirm, ask] = useState(false);
    const load = fs.api.versions;
    const id = file._id;
    useEffect(() => {
        let active = true;
        load({ _id: id })
            .then((d) => {
                if (active) set(d);
            })
            .catch(() => {
                if (active) set({ error: true });
            });
        return () => {
            active = false;
        };
    }, [id, load]);
    if (!data) return <p>Loading versions…</p>;
    if (data.error) return <p>Unable to load versions.</p>;
    const version = data.versions[index];
    if (!version)
        return (
            <p>No previous saves yet. Live edits are checkpointed at most once every 30 seconds.</p>
        );
    return (
        <div className="stack">
            <select
                aria-label="Previous version"
                value={index}
                onChange={(e) => {
                    pick(Number(e.target.value));
                    ask(false);
                }}
            >
                {data.versions.map((v, i) => (
                    <option key={v.revision} value={i}>
                        Revision {v.revision} · {new Date(v.at).toLocaleString()}
                    </option>
                ))}
            </select>
            <p>Earlier version compared with current saved revision {data.revision}</p>
            <Diff before={version.content} after={data.content} language={file.language} />
            {confirm && (
                <p>Replace the shared file with this version? Other participants will reload it.</p>
            )}
            <button
                disabled={fs.busy || !!file.livePending}
                onClick={() => {
                    if (!confirm) return ask(true);
                    close();
                    fs.perform(async () => {
                        await fs.api.save({
                            _id: id,
                            content: version.content,
                            revision: data.revision,
                        });
                        await fs.reconcile();
                    });
                }}
            >
                {confirm ? "Confirm restore" : "Restore version"}
            </button>
        </div>
    );
}
function Bin({ fs, close }) {
    const [list, set] = useState(null);
    const load = fs.api.trash;
    useEffect(() => {
        load()
            .then(set)
            .catch(() => set(false));
    }, [load]);
    if (list === null) return <p>Loading…</p>;
    if (!list) return <p>Unable to load trash.</p>;
    return (
        <div className="stack">
            {!list.length && <p>Recycle bin is empty.</p>}
            {list.map((f) => (
                <button
                    key={f._id}
                    onClick={() => {
                        close();
                        fs.restore(f);
                    }}
                >
                    Restore {f.name} · {new Date(f.deletedAt).toLocaleString()}
                </button>
            ))}
        </div>
    );
}
function Search({ fs, replace, close, select }) {
    const [query, find] = useState("");
    const [to, change] = useState("");
    const [confirm, ask] = useState(false);
    const [rows, setRows] = useState(null);
    const api = fs.api;
    useEffect(() => {
        if (!fs.preview)
            api.list()
                .then(setRows)
                .catch(() => setRows(false));
    }, [api, fs.preview]);
    if (!fs.preview && rows === null) return <p>Loading workspace…</p>;
    if (rows === false) return <p>Workspace unavailable.</p>;
    const files = rows ? rows.filter((f) => f.kind !== "folder") : fs.files;
    const matches = query ? files.filter((f) => f.content?.includes(query)) : [];
    return (
        <div className="stack">
            <input
                autoFocus
                aria-label="Search workspace"
                value={query}
                placeholder="Find exact text in saved files"
                onChange={(e) => {
                    find(e.target.value);
                    ask(false);
                }}
            />
            {replace && (
                <>
                    <input
                        aria-label="Replacement"
                        placeholder="Replace with"
                        value={to}
                        onChange={(e) => {
                            change(e.target.value);
                            ask(false);
                        }}
                    />
                    <button
                        disabled={
                            !matches.length ||
                            fs.busy ||
                            fs.locked ||
                            fs.preview ||
                            fs.dirty.length > 0 ||
                            query === to
                        }
                        onClick={() => {
                            if (!confirm) return ask(true);
                            close();
                            fs.perform(async () => {
                                let done = 0;
                                try {
                                    for (const file of matches) {
                                        const count = file.content.split(query).length - 1;
                                        if (
                                            file.content.length +
                                                count * (to.length - query.length) >
                                            65536
                                        )
                                            throw Error("Too large");
                                        const content = file.content.replaceAll(query, () => to);
                                        await api.save({ ...file, content });
                                        done++;
                                    }
                                    fs.setToast("Replaced text in " + done + " files");
                                } catch {
                                    throw Error(
                                        "Stopped after " +
                                            done +
                                            " files. Check revisions and the 64 KB size limit.",
                                    );
                                } finally {
                                    await fs.reconcile();
                                }
                            });
                        }}
                    >
                        {confirm
                            ? "Confirm replacement in " + matches.length + " files"
                            : "Replace all"}
                    </button>
                    {fs.dirty.length > 0 && <p>Save pending edits before replacing.</p>}
                </>
            )}
            {query && <p>{matches.length} matching files · Case sensitive</p>}
            {matches.map((f) => (
                <button
                    key={f._id}
                    onClick={() => {
                        select(f._id, f.content.indexOf(query));
                        close();
                    }}
                >
                    {fs.path(f)} · Line{" "}
                    {f.content.slice(0, f.content.indexOf(query)).split("\n").length}
                    <small className="block truncate">
                        {f.content.split("\n").find((l) => l.includes(query))}
                    </small>
                </button>
            ))}
        </div>
    );
}
export default function WorkspaceDialogs({ title, fs, dialog, target, close, select }) {
    if (title === "Version history" && target)
        return <Versions fs={fs} file={target} close={close} />;
    if (title === "Recycle bin") return <Bin fs={fs} close={close} />;
    if (title === "Find in files" || title === "Replace in files")
        return (
            <Search fs={fs} replace={title === "Replace in files"} close={close} select={select} />
        );
    if (title === "Delete entry" && target)
        return (
            <div className="stack">
                <p>
                    {target.local || fs.preview
                        ? "Remove this private copy? Unsaved edits will be lost."
                        : "Move to the shared recycle bin?"}
                </p>
                <strong>
                    {fs.path(target)} · {fs.branch(target).length} entries
                </strong>
                <button
                    onClick={() => {
                        close();
                        fs.remove(target);
                    }}
                >
                    {target.local || fs.preview ? "Remove copy" : "Move to recycle bin"}
                </button>
                <button onClick={close}>Cancel</button>
            </div>
        );
    if (title === "Review import") {
        const { rows, skipped, parent } = dialog.file;
        return (
            <div className="stack">
                <p>
                    Everyone in this room will be able to read these files. Check the list for
                    secrets before sharing.
                </p>
                <p>
                    {rows.length} entries · {skipped} skipped · Destination:{" "}
                    {parent ? fs.path(parent) : "Workspace root"}
                </p>
                <div className="max-h-52 overflow-auto">
                    {rows.map((r) => (
                        <div key={r.path}>{r.path}</div>
                    ))}
                </div>
                <button
                    disabled={fs.busy || fs.locked}
                    onClick={() => {
                        close();
                        fs.perform(() => importRows(fs, rows, parent?._id ?? null));
                    }}
                >
                    Import into room
                </button>
            </div>
        );
    }
    return null;
}
