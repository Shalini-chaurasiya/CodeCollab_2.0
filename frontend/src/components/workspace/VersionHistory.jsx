import './monacoWorkers';
import { useState, useRef, useEffect } from "react";
import * as monaco from "monaco-editor";
import { Clock, Bookmark, RotateCcw, RefreshCw } from "lucide-react";
import "./history.css";

function Diff({ before, after, language, inline }) {
    const box = useRef(null);
    useEffect(() => {
        const original = monaco.editor.createModel(before, language);
        const modified = monaco.editor.createModel(after, language);
        const view = monaco.editor.createDiffEditor(box.current, {
            readOnly: true,
            originalEditable: false,
            automaticLayout: true,
            renderSideBySide: !inline,
            ignoreTrimWhitespace: false,
            minimap: { enabled: false },
            fontSize: 12,
        });
        view.setModel({ original, modified });
        return () => {
            view.dispose();
            original.dispose();
            modified.dispose();
        };
    }, [before, after, language, inline]);
    return <div ref={box} style={{ height: "42vh", width: "100%" }} />;
}

const message = (e) => e.response?.data?.message || "History unavailable. Refresh and try again.";
export default function Versions({ fs, file, close }) {
    const id = file._id;
    const [data, set] = useState(null);
    const [query, search] = useState("");
    const [type, filter] = useState("");
    const [page, go] = useState(1);
    const [refresh, reload] = useState(0);
    const [selected, pick] = useState("");
    const [other, compare] = useState(null);
    const [mode, view] = useState("Split");
    const [action, open] = useState("");
    const [error, fail] = useState("");
    const [busy, lock] = useState(false);
    const [name, title] = useState("");
    const [description, describe] = useState("");
    const api = fs.api;
    useEffect(() => {
        let live = true;
        const timer = setTimeout(
            () =>
                api
                    .versions(id, { page, type, q: query })
                    .then((result) => {
                        if (live) {
                            set(result);
                            fail("");
                        }
                    })
                    .catch((e) => {
                        if (live) fail(message(e));
                    }),
            150,
        );
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [api, id, page, type, query, refresh]);
    function reset(p = 1) {
        set(null);
        open("");
        go(p);
        fail("");
        pick("");
        reload((n) => n + 1);
    }
    const item = data?.versions.find((v) => v.id === selected) || data?.versions[0];
    const stale = !!file.livePending || file.liveError || file.revision > data?.revision;
    async function commit() {
        if (!data || busy || stale) return;
        lock(true);
        try {
            if (action === "save") {
                const saved = await api.checkpoint(id, {
                    name,
                    description,
                    revision: data.revision,
                });
                title("");
                describe("");
                search("");
                filter("");
                reset();
                pick(saved.id);
            } else {
                await api.restoreVersion(id, item.id, data.revision);
                close();
                await fs.reconcile();
            }
        } catch (e) {
            fail(message(e));
            open("");
        } finally {
            lock(false);
        }
    }
    return (
        <div className="version-log">
            <div className="vh-tools">
                <strong>{file.name}</strong>
                <input
                    type="search"
                    aria-label="Search history"
                    placeholder="Search checkpoints"
                    maxLength={100}
                    value={query}
                    onChange={(e) => {
                        search(e.target.value);
                        reset();
                    }}
                />
                <select
                    aria-label="Snapshot type"
                    value={type}
                    onChange={(e) => {
                        filter(e.target.value);
                        reset();
                    }}
                >
                    <option value="">All snapshots</option>
                    <option value="manual">Manual</option>
                    <option value="automatic">Automatic</option>
                </select>
                <button aria-label="Refresh history" onClick={() => reset(page)}>
                    <RefreshCw size={15} />
                </button>
                {data?.writable && (
                    <button
                        className="primary"
                        disabled={busy || stale}
                        onClick={() => open("save")}
                    >
                        Save Checkpoint
                    </button>
                )}
            </div>
            {error && <p role="alert">{error}</p>}
            {stale && (
                <p role="status">
                    The file changed or edits are pending. Wait for sync, then refresh history.
                </p>
            )}
            {action === "save" && (
                <form
                    className="vh-tools"
                    onSubmit={(e) => {
                        e.preventDefault();
                        commit();
                    }}
                >
                    <input
                        aria-label="Checkpoint name"
                        placeholder="Checkpoint name"
                        required
                        maxLength={80}
                        value={name}
                        onChange={(e) => title(e.target.value)}
                    />
                    <input
                        aria-label="Description"
                        placeholder="Optional description"
                        maxLength={500}
                        value={description}
                        onChange={(e) => describe(e.target.value)}
                    />
                    <button className="primary" disabled={busy || stale || !name.trim()}>
                        Create checkpoint
                    </button>
                    <button type="button" onClick={() => open("")}>
                        Cancel
                    </button>
                </form>
            )}
            {!data && !error && <p>Loading history…</p>}
            {data && (
                <div className="vh-layout">
                    <div>
                        <div className="vh-timeline">
                            {!item && <p>No matching snapshots.</p>}
                            {data.versions.map((row) => {
                                const Icon = row.restoredFrom
                                    ? RotateCcw
                                    : row.type === "manual"
                                      ? Bookmark
                                      : Clock;
                                return (
                                    <button
                                        key={row.id}
                                        aria-pressed={item.id === row.id}
                                        onClick={() => {
                                            pick(row.id);
                                            open("");
                                        }}
                                    >
                                        <span>
                                            <Icon size={14} /> {row.type} · r{row.revision}
                                        </span>
                                        <strong>{row.name}</strong>
                                        <small>
                                            {row.creatorName
                                                ? "Saved by " + row.creatorName
                                                : "Shared document"}{" "}
                                            · {row.size} B
                                        </small>
                                        <small>{new Date(row.at).toLocaleString()}</small>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="vh-tools">
                            <button disabled={page === 1} onClick={() => reset(page - 1)}>
                                Previous
                            </button>
                            {page} / {Math.max(1, Math.ceil(data.total / 10))}
                            <button
                                disabled={page * 10 >= data.total}
                                onClick={() => reset(page + 1)}
                            >
                                Next
                            </button>
                        </div>
                    </div>
                    {item && (
                        <div className="vh-review">
                            <div className="vh-tools">
                                {["Preview", "Split", "Inline"].map((m) => (
                                    <button
                                        key={m}
                                        aria-pressed={mode === m}
                                        onClick={() => view(m)}
                                    >
                                        {m}
                                    </button>
                                ))}
                                <button
                                    title="Use this snapshot as the comparison target, then select another snapshot"
                                    onClick={() => {
                                        compare(item);
                                        view("Split");
                                        open("");
                                    }}
                                >
                                    Compare to this
                                </button>
                                {other && (
                                    <button
                                        onClick={() => {
                                            compare(null);
                                            open("");
                                        }}
                                    >
                                        Compare to current
                                    </button>
                                )}
                            </div>
                            <p>
                                {item.name} · r{item.revision}{" "}
                                {mode !== "Preview" &&
                                    " → " +
                                        (other
                                            ? other.name + " · r" + other.revision
                                            : "Current · r" + data.revision)}
                            </p>
                            {item.description && <p>{item.description}</p>}
                            {mode === "Preview" ? (
                                <pre>{item.content || "(empty file)"}</pre>
                            ) : (
                                <Diff
                                    before={item.content}
                                    after={other?.content ?? data.content}
                                    language={file.language}
                                    inline={mode === "Inline"}
                                />
                            )}
                            {data.canRestore && action !== "restore" && (
                                <button
                                    disabled={busy || stale || item.content === data.content}
                                    onClick={() => open("restore")}
                                >
                                    Restore version
                                </button>
                            )}
                            {action === "restore" && (
                                <div role="alertdialog" aria-label="Restore selected version">
                                    <p>
                                        Save revision {data.revision} and replace the shared file
                                        with “{item.name}” (r{item.revision}) for everyone? Pending
                                        edits may require manual recovery.
                                    </p>
                                    <div className="vh-tools">
                                        <button
                                            className="primary"
                                            disabled={busy || stale}
                                            onClick={commit}
                                        >
                                            Confirm restore
                                        </button>
                                        <button onClick={() => open("")}>Cancel</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
