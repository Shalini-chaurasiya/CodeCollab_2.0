import { useMemo, useCallback, useEffect, useRef, useState } from "react";
import fileService from "../services/fileService";
import { getFileLanguage } from "../utils/languageConfig";

async function readLocal(source) {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await source.arrayBuffer());
    if (text.includes("\0")) throw new Error("This file is not UTF-8 text.");
    return text;
}

function download(file) {
    const url = URL.createObjectURL(new Blob([file.content], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function stored(file) {
    return { ...file, saved: file.content };
}

export default function useWorkspaceFiles(
    roomId,
    sample,
    autoSave,
    locked = false,
    shared = false,
    binding = null,
    socket = null,
) {
    const preview = sample !== undefined;
    const api = useMemo(() => fileService(roomId), [roomId]);
    const [files, setFiles] = useState(() =>
        preview
            ? [
                  stored({
                      _id: "sample",
                      name: "index.js",
                      language: "javascript",
                      content: sample,
                  }),
              ]
            : [],
    );
    const [parentId, setParentId] = useState(null);
    const folders = files.filter((f) => f.kind === "folder");
    const docs = files.filter((f) => f.kind !== "folder");
    function path(file) {
        const parts = [file.name];
        let p = file.parentId;
        while (p) {
            const folder = folders.find((f) => f._id === p);
            if (!folder) break;
            parts.unshift(folder.name);
            p = folder.parentId;
        }
        return parts.join("/");
    }

    function openLocal(list) {
        const incoming = [];
        const ids = new Map();
        let skipped = 0;
        for (const entry of list) {
            const parts = entry.webkitRelativePath.split("/");
            if (
                parts.length < 2 ||
                parts.some((part) =>
                    ["node_modules", ".git", "dist", ".next", "__pycache__"].includes(part),
                ) ||
                entry.size > 1048576
            ) {
                skipped++;
                continue;
            }
            const name = parts.pop();
            let parentId = null,
                key = "";
            for (const part of parts) {
                key += "/" + part;
                if (!ids.has(key)) {
                    const _id = crypto.randomUUID();
                    ids.set(key, _id);
                    incoming.push(
                        stored({
                            _id,
                            name: part,
                            parentId,
                            kind: "folder",
                            local: true,
                            content: "",
                        }),
                    );
                }
                parentId = ids.get(key);
            }
            incoming.push(
                stored({
                    _id: crypto.randomUUID(),
                    name,
                    parentId,
                    kind: "file",
                    local: true,
                    source: entry,
                    language: getFileLanguage(name),
                }),
            );
        }
        if (!incoming.length)
            return setError(
                "No eligible files found. Choose a folder containing text files up to 1 MB.",
            );
        setFiles((old) => [...old, ...incoming]);
        setError(skipped ? skipped + " files skipped (generated folders or files over 1 MB)." : "");
    }

    const [tabs, setTabs] = useState(preview ? ["sample"] : []);
    const [current, setCurrent] = useState(tabs[0]);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(!preview);
    const [error, setError] = useState("");
    const edits = useRef(0);
    const lock = useRef(false);
    const active =
        files.find((f) => f._id === current) ||
        (current ? docs.find((f) => tabs.includes(f._id)) : undefined);
    const dirty = files.filter((f) => f.livePending || f.content !== f.saved);
    const pending =
        dirty.length > 0 || files.some((f) => f.local && !f.source && f.kind !== "folder");

    const [git,setGit] = useState({});
    const [recent, setRecent] = useState([]);
    const [closed, setClosed] = useState([]);
    const [pins, setPins] = useState([]);
    const [toast, setToast] = useState("");
    const [undoStack, remember] = useState([]);
    const [clipboard, clip] = useState(null);
    const syncToken = useRef(0);
    const cancelSync = useCallback(() => {
        syncToken.current++;
    }, []);
    const record = (step) => remember((old) => [step, ...old].slice(0, 20));
    const sorted = [...docs].sort((a, b) => {
        const rank = (f) => (recent.includes(f._id) ? recent.indexOf(f._id) : Infinity);
        return rank(a) - rank(b);
    });

    // Fetch authoritative metadata after reconnect or a burst of tree mutations.
    // An active Yjs model owns its buffer. Never replace queued edits with a list response.
    const reconcile = useCallback(async () => {
        const token = ++syncToken.current;
        const rows = await fileService(roomId).list();
        if (token !== syncToken.current) return;
        const index = new Map(rows.map((row) => [row._id, row]));
        setFiles((old) => {
            const next = [];
            const seen = new Set();
            for (const f of old) {
                if (f.local) {
                    next.push(f);
                    continue;
                }
                const row = index.get(f._id);
                const draft = f.livePending || f.content !== f.saved;
                if (!row) {
                    if (draft)
                        next.push({
                            ...f,
                            local: true,
                            _id: crypto.randomUUID(),
                            parentId: null,
                            liveReady: false,
                            livePending: null,
                            name: "Recovered-" + f.name,
                        });
                    continue;
                }
                seen.add(f._id);
                if (row.revision < f.revision) next.push(f);
                else if (draft || (f.liveReady && !f.liveError)) {
                    next.push({
                        ...f,
                        revision: row.revision,
                        name: row.name,
                        parentId: row.parentId,
                        language: row.language,
                    });
                } else
                    next.push({
                        ...stored(row),
                        reloadId: f.liveError ? crypto.randomUUID() : f.reloadId,
                    });
            }
            return [...next, ...rows.filter((row) => !seen.has(row._id)).map(stored)];
        });
        setParentId((old) => (old && /^[a-f0-9]{24}$/.test(old) && !index.has(old) ? null : old));
    }, [roomId]);

    useEffect(() => {
        if (!socket || preview || locked) return;
        let timer;
        let alive = true;
        const refreshTree = (event) => {
            if (event && event.roomId !== roomId) return;
            if (event) setToast(event.action + " " + event.name);
            clearTimeout(timer);
            timer = setTimeout(
                () =>
                    reconcile().catch(() => {
                        if (alive) setError("File list unavailable. Refresh to retry.");
                    }),
                150,
            );
        };
        socket.on("files:changed", refreshTree);
        refreshTree();
        return () => {
            alive = false;
            clearTimeout(timer);
            cancelSync();
            socket.off("files:changed", refreshTree);
        };
    }, [socket, roomId, locked, preview, reconcile, cancelSync]);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(""), 2800);
        return () => clearTimeout(timer);
    }, [toast]);

    function reorder(from, to) {
        setTabs((old) => {
            if (!old.includes(from) || !old.includes(to)) return old;
            const next = old.filter((id) => id !== from);
            next.splice(old.indexOf(to), 0, from);
            return next;
        });
    }
    function togglePin(id) {
        setPins((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
    }
    function reopen() {
        const id = closed.find((x) => docs.some((f) => f._id === x) && !tabs.includes(x));
        if (id) {
            setClosed((old) => old.filter((x) => x !== id));
            open(id);
        }
    }
    function branch(entry) {
        const result = [entry];
        for (const node of result) result.push(...files.filter((f) => f.parentId === node._id));
        return result;
    }
    function transfer(source, parent, copy = false) {
        return perform(async () => {
            if (
                !source ||
                source.local ||
                preview ||
                folders.some((f) => f._id === parent && f.local)
            )
                throw Error("Move and copy are available between shared workspace folders.");
            if (branch(source).some((f) => f.livePending))
                throw Error("Wait for pending saves first.");
            const file = await api.transfer(source, parent, copy);
            record(
                copy
                    ? { type: "remove", file, copied: file.copied }
                    : { type: "move", file, parent: source.parentId ?? null },
            );
            if (!copy) clip(null);
            setParentId(parent);
            await reconcile();
        });
    }
    function restore(file) {
        return perform(async () => {
            const item = await api.restore(file);
            await reconcile();
            remember((old) => old.filter((step) => step.file._id !== file._id));
            if (item.kind !== "folder") open(item._id);
        });
    }
    function undoTree() {
        const step = undoStack[0];
        if (!step) return;
        return perform(async () => {
            const f = step.file;
            if (step.type === "restore") await api.restore(f);
            if (step.type === "move") await api.transfer(f, step.parent, false);
            if (step.type === "rename") await api.rename(f, step.name);
            if (step.type === "remove") await api.remove(f, !!step.copied, step.copied);
            remember((old) => old.slice(1));
            await reconcile();
        });
    }

    async function open(id) {
        setRecent((old) => [id, ...old.filter((x) => x !== id)].slice(0, 40));
        const file = files.find((row) => row._id === id);
        if (file?.source && file.content === undefined) {
            try {
                const text = await readLocal(file.source);
                replace(id, { content: text, saved: text });
            } catch {
                setError("This file is binary, unavailable or not UTF-8 text.");
                return;
            }
        }
        setTabs((old) => (old.includes(id) ? old : [...old, id]));
        setCurrent(id);
        if (file) setParentId(file.parentId ?? null);
    }

    function close(ids) {
        // Closing a tab never removes the buffer from the explorer.
        setClosed((old) => [...ids, ...old].slice(0, 40));
        setPins((old) => old.filter((id) => !ids.includes(id)));
        const left = tabs.filter((id) => !ids.includes(id));
        setTabs(left);
        if (!left.includes(current)) setCurrent(left.at(-1));
    }

    function replace(id, patch) {
        if (patch.confirmed) {
            setFiles((old) =>
                old.map((f) =>
                    f._id === id && !f.liveReady && f.livePending === patch.confirmed
                        ? {
                              ...f,
                              revision: Math.max(f.revision, patch.revision),
                              livePending: null,
                              saved: f.content,
                          }
                        : f,
                ),
            );
            return;
        }
        if ("content" in patch) edits.current++;
        setFiles((old) =>
            old.map((f) =>
                f._id === id
                    ? {
                          ...f,
                          ...patch,
                          ...(patch.revision != null && f.revision != null
                              ? { revision: Math.max(f.revision, patch.revision) }
                              : {}),
                      }
                    : f,
            ),
        );
    }

    function load(rows) {
        const merged = [
            ...rows.map((row) => ({ ...stored(row), reloadId: crypto.randomUUID() })),
            ...files.filter((f) => f.local),
        ];
        setFiles(merged);
        setParentId(null);
        const ids = merged.filter((f) => f.kind !== "folder" && !f.local).map((f) => f._id);
        const available = merged.filter((f) => f.kind !== "folder").map((f) => f._id);
        const remaining = tabs.filter((id) => available.includes(id));
        const next = remaining.length ? remaining : ids.slice(0, 1);
        setTabs(next);
        setCurrent(next.includes(current) ? current : next[0]);
    }

    useEffect(() => {
        if (preview) return;
        const controller = new AbortController();
        fileService(roomId)
            .list()
            .then((rows) => {
                if (controller.signal.aborted) return;
                setFiles(rows.map(stored));
                const first = rows.find((f) => f.kind !== "folder");
                setTabs(first ? [first._id] : []);
                setCurrent(first?._id);
            })
            .catch((err) => {
                if (!controller.signal.aborted)
                    setError(err.response?.data?.message || "Could not load files. Try Refresh.");
            })
            .finally(() => {
                if (!controller.signal.aborted) setBusy(false);
            });
        return () => controller.abort();
    }, [roomId, preview]);

    useEffect(() => {
        if (!pending && !busy && !(preview && files.length)) return;
        const warn = (e) => {
            e.preventDefault();
            e.returnValue = true;
        };
        // BrowserRouter handles same-document history without a beforeunload event.
        const index = history.state?.idx;
        const guard = (event) => {
            const destination = event.state?.idx;
            if (!Number.isInteger(index) || !Number.isInteger(destination) || destination === index)
                return;
            if (!window.confirm("Leave the workspace and lose unsaved changes?")) {
                event.stopImmediatePropagation();
                history.go(index - destination);
            }
        };
        window.addEventListener("popstate", guard, true);
        window.addEventListener("beforeunload", warn);
        return () => {
            window.removeEventListener("popstate", guard, true);
            window.removeEventListener("beforeunload", warn);
        };
    }, [pending, busy, preview, files.length]);

    async function perform(task) {
        if (locked || lock.current || busy) return;
        lock.current = true;
        setBusy(true);
        setError("");
        try {
            await task();
            return true;
        } catch (err) {
            setError(err.response?.data?.message || err.message || "File request failed.");
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    function save(all = false, automatic = false) {
        if (locked) return;
        if (!all && active?.local) {
            download(active);
            replace(active._id, { saved: active.content });
            return;
        }
        if (shared) {
            binding.current?.flush();
            return;
        }
        return perform(async () => {
            if (all && !automatic && dirty.some((f) => f.local))
                setError("Local edits stay private. Download each local file separately.");
            for (const file of dirty.filter((f) => !f.local && (all || f === active))) {
                try {
                    const result = preview ? file : await api.save(file);
                    // Keep edits made while this revision was in flight.
                    replace(file._id, { saved: file.content, revision: result.revision });
                } catch (err) {
                    if ([404, 409].includes(err.response?.status)) {
                        replace(file._id, { conflict: true });
                        throw new Error(
                            file.name +
                                " changed or was removed. Duplicate your edits before refreshing.",
                            { cause: err },
                        );
                    }
                    throw err;
                }
            }
        });
    }

    useEffect(() => {
        if (
            locked ||
            shared ||
            !autoSave ||
            !dirty.some((f) => !f.local) ||
            busy ||
            error ||
            dirty.some((f) => f.conflict)
        )
            return;
        const timer = setTimeout(() => save(true, true), 1200);
        return () => clearTimeout(timer);
    });

    // Discover new shared files without reloading existing models or pending Yjs edits.
    async function discoverFiles() {
        if (preview || locked) return;
        const rows = await api.list();
        setFiles((old) => {
            const known = new Set(old.map((file) => file._id));
            const added = rows.filter((file) => !known.has(file._id));
            return added.length ? [...old, ...added.map(stored)] : old;
        });
    }

    function refresh() {
        if (preview) return;
        perform(async () => {
            const version = edits.current;
            const rows = await api.list();
            // Check for edits made while waiting for the response, too.
            if (!dirty.some((f) => !f.local) && version === edits.current) load(rows);
            else if (window.confirm("Discard unsaved room edits and reload the room files?"))
                load(rows);
        });
    }

    function nameAction(action, source, name, content = "", destination = parentId) {
        return perform(async () => {
            if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}$/.test(name)) {
                throw new Error(
                    "Use a filename of 1-100 letters, numbers, dots, dashes or underscores. Do not start with a dot.",
                );
            }
            if (action === "Duplicate" && source?.source && source.content === undefined)
                content = await readLocal(source.source);
            const rename = action === "Rename";
            const folder = action === "New folder" || source?.kind === "folder";
            const parent = source ? (source.parentId ?? null) : destination;
            if (parent && !folders.some((f) => f._id === parent)) {
                throw new Error("The destination folder is no longer available.");
            }
            const local = source?.local || folders.some((f) => f._id === parent && f.local);
            const kind = folder ? "folder" : "file";
            if (
                files.some(
                    (f) =>
                        (f.parentId ?? null) === parent &&
                        (!rename || f !== source) &&
                        f.name.toLowerCase() === name.toLowerCase(),
                )
            ) {
                throw new Error("A file with that name already exists.");
            }
            if (rename) {
                const result = preview || local ? source : await api.rename(source, name);
                if (!local && !preview) record({ type: "rename", file: result, name: source.name });
                replace(source._id, {
                    name,
                    language: getFileLanguage(name),
                    revision: result.revision,
                });
                if (!folder) open(source._id);
            } else {
                const file =
                    preview || local
                        ? {
                              kind,
                              parentId: parent,
                              local,
                              _id: crypto.randomUUID(),
                              name,
                              content,
                              language: getFileLanguage(name),
                          }
                        : await api.create(name, content, parent, kind);
                if (!local && !preview) record({ type: "remove", file });
                setFiles((old) =>
                    old.some((row) => row._id === file._id) ? old : [...old, stored(file)],
                );
                setParentId(folder ? file._id : parent);
                if (!folder) open(file._id);
            }
        });
    }

    function closeLocal(root) {
        if (!root.local || root.parentId) return;
        const ids = new Set([root._id]);
        // Local entries are appended in parent-first order.
        for (const entry of files) if (entry.local && ids.has(entry.parentId)) ids.add(entry._id);
        if (
            !confirm(
                "Close " +
                    root.name +
                    " and discard all edits in this copy? Files on disk stay unchanged.",
            )
        )
            return;
        setFiles((old) => old.filter((row) => !ids.has(row._id)));
        if (ids.has(parentId)) setParentId(null);
        close([...ids]);
    }

    function remove(f) {
        return perform(async () => {
            const items = branch(f);
            if (items.some((row) => row.livePending))
                throw Error("Wait for the file to finish saving.");
            const ids = new Set(items.map((row) => row._id));
            setDeleting(f._id);
            try {
                if (!preview && !f.local) {
                    await api.remove(f, true);
                    record({ type: "restore", file: f });
                }
            } finally {
                setDeleting(null);
            }
            setFiles((old) => old.filter((row) => !ids.has(row._id)));
            if (ids.has(parentId)) setParentId(f.parentId ?? null);
            close([...ids]);
        });
    }

    return {
        roomId,
        api,
        reconcile,
        toast,
        setToast,
        perform,
        branch,
        transfer,
        restore,
        clipboard,
        clip,
        undoTree,
        undoStep: undoStack[0],
        sorted,
        recent,
        reopen,
        pins,
        togglePin,
        reorder,
        git,setGit,
        files: docs,
        entries: files,
        closeLocal,
        folders,
        parentId,
        setParentId,
        path,
        openLocal,
        active,
        open,
        tabs: tabs
            .filter((id) => docs.some((f) => f._id === id))
            .sort((a, b) => Number(pins.includes(b)) - Number(pins.includes(a))),
        close,
        replace,
        save,
        refresh,
        discoverFiles,
        nameAction,
        remove,
        busy,
        locked,
        download,
        error,
        setError,
        preview,
        dirty,
        deleting,
    };
}
