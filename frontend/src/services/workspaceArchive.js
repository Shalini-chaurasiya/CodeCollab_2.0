import { Unzip, UnzipInflate, zipSync, strToU8 } from "fflate";

const max = 65536;
const total = 4 * 1024 * 1024;
const sensitive =
    /^(?:\.|node_modules$|dist$|build$|credentials(?:\.|$)|secrets?(?:\.|$)|id_rsa|id_ed25519)|\.(?:pem|key|pfx|p12)$/i;

async function walk(entry, prefix, out) {
    if (out.length >= 500 || prefix.length > 1024) throw Error("Too many entries or folders.");
    if (entry.isFile) {
        const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
        out.push({ path: prefix + file.name, file });
        return;
    }
    if (!entry.isDirectory || sensitive.test(entry.name)) return;
    const path = prefix + entry.name + "/";
    out.push({ path });
    const reader = entry.createReader();
    while (true) {
        const entries = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
        if (!entries.length) break;
        for (const child of entries) await walk(child, path, out);
    }
}
export async function dropped(transfer) {
    const entries = Array.from(transfer.items || [], (i) => i.webkitGetAsEntry?.()).filter(Boolean);
    if (!entries.length) return [...transfer.files].map((file) => ({ file, path: file.name }));
    const out = [];
    for (const entry of entries) await walk(entry, "", out);
    return out;
}

export async function review(inputs) {
    const rows = new Map();
    let size = 0,
        skipped = 0,
        count = 0;
    function accept(raw, bytes) {
        if (++count > 500) throw Error("Import up to 500 entries at once.");
        const path = raw.replaceAll("\\", "/");
        const folder = path.endsWith("/");
        const parts = (folder ? path.slice(0, -1) : path).split("/");
        if (
            parts.length > 24 ||
            parts.some((p) => sensitive.test(p) || !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}$/.test(p))
        ) {
            skipped++;
            return;
        }
        let content = "";
        if (!folder) {
            if (bytes.length > max || bytes.includes(0)) {
                skipped++;
                return;
            }
            try {
                content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
            } catch {
                skipped++;
                return;
            }
            size += bytes.length;
            if (size > total) throw Error("Import up to 4 MB of text at once.");
        }
        for (let i = 0; i < parts.length; i++) {
            const key = parts.slice(0, i + 1).join("/");
            const kind = folder || i < parts.length - 1 ? "folder" : "file";
            const prior = rows.get(key.toLowerCase());
            if (prior && (prior.kind !== kind || kind === "file" || prior.path !== key))
                throw Error("Conflicting import paths: " + key);
            rows.set(key.toLowerCase(), {
                path: key,
                kind,
                name: parts[i],
                content: kind === "folder" ? "" : content,
            });
            if (rows.size > 500) throw Error("Too many nested entries.");
        }
    }
    for (const { file, path } of inputs) {
        if (!file) {
            accept(path, null);
            continue;
        }
        if (!/\.zip$/i.test(path) || path.includes("/")) {
            if (file.size > max) {
                skipped++;
                continue;
            }
            accept(path, new Uint8Array(await file.arrayBuffer()));
            continue;
        }
        if (file.size > total) throw Error("ZIP exceeds 4 MB.");
        let expanded = 0;
        const unzip = new Unzip((entry) => {
            let length = 0;
            const chunks = [];
            entry.ondata = (error, chunk, last) => {
                if (error) throw error;
                length += chunk.length;
                expanded += chunk.length;
                if (length > max || expanded > total)
                    throw Error("ZIP exceeds 64 KB per file or 4 MB total.");
                chunks.push(chunk);
                if (last) {
                    const data = new Uint8Array(length);
                    let offset = 0;
                    for (const part of chunks) {
                        data.set(part, offset);
                        offset += part.length;
                    }
                    accept(entry.name, data);
                }
            };
            entry.start();
        });
        unzip.register(UnzipInflate);
        const bytes = new Uint8Array(await file.arrayBuffer());
        for (let i = 0; i < bytes.length; i += 2048)
            unzip.push(bytes.subarray(i, i + 2048), i + 2048 >= bytes.length);
    }
    if (!rows.size) throw Error("No supported files. Choose UTF-8 text files up to 64 KB.");
    return { rows: [...rows.values()], skipped };
}

export async function importRows(fs, rows, destination) {
    const folders = new Map([["", destination]]);
    const existing = fs.entries.filter((f) => !f.local);
    const key = (parent, name) => String(parent) + "/" + name.toLowerCase();
    const names = new Map(existing.map((f) => [key(f.parentId ?? null, f.name), f]));
    const plan = [];
    for (const row of rows) {
        const parent = row.path.split("/").slice(0, -1).join("/");
        const match = names.get(key(folders.get(parent), row.name));
        if (match) {
            if (match.kind !== "folder" || row.kind !== "folder")
                throw Error("Already exists: " + row.path);
            folders.set(row.path, match._id);
        } else plan.push({ ...row, parent });
    }
    let created = 0;
    try {
        for (const row of plan) {
            const parent = folders.get(row.parent);
            if (parent === undefined) throw Error("Missing destination.");
            const result = await fs.api.create(row.name, row.content, parent, row.kind);
            if (row.kind === "folder") folders.set(row.path, result._id);
            created++;
        }
    } catch {
        throw Error(
            "Import stopped after " + created + " entries. Review the Explorer before retrying.",
        );
    } finally {
        await fs.reconcile();
    }
    fs.setToast("Imported " + created + " entries");
}

export async function downloadZip(fs, folder) {
    let files = folder ? fs.branch(folder) : fs.entries.filter((f) => !f.local);
    let pathFor = fs.path;
    if (!fs.preview && !folder?.local) {
        const rows = await fs.api.list();
        const index = new Map(rows.map((f) => [f._id, f]));
        if (folder && !index.has(folder._id)) throw Error("Folder no longer available.");
        pathFor = (file) => {
            const names = [];
            let current = index.get(file._id);
            while (current) {
                names.unshift(current.name);
                current = index.get(current.parentId);
            }
            return names.join("/");
        };
        files = rows.filter(
            (f) => !folder || f._id === folder._id || pathFor(f).startsWith(pathFor(folder) + "/"),
        );
        const drafts = new Map(
            fs.entries.filter((f) => f.livePending && !f.local).map((f) => [f._id, f.content]),
        );
        for (const file of files) if (drafts.has(file._id)) file.content = drafts.get(file._id);
    }
    const archive = Object.create(null);
    const prefix = folder ? pathFor(folder).split("/").slice(0, -1).join("/") : "";
    for (const f of files) {
        const path = pathFor(f).slice(prefix ? prefix.length + 1 : 0);
        if (f.kind === "folder") archive[path + "/"] = new Uint8Array();
        else archive[path] = strToU8(f.content ?? (await f.source.text()));
    }
    if (!files.length) throw Error("Workspace is empty.");
    const blob = new Blob([zipSync(archive, { level: 3 })], { type: "application/zip" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = (folder?.name || "workspace") + ".zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
