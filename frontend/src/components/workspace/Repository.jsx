import { useState } from "react";
import { review, importRows } from "../../services/workspaceArchive";

const supported =
    /\.(?:c|h|cpp|hpp|js|jsx|ts|tsx|html|css|json|java|py|go|rs|md|txt|sql|yml|yaml|sh|xml|vue|svelte)$/i;
async function request(path, token, body, method = body ? "POST" : "GET") {
    const res = await fetch("https://api.github.com/repos/" + path, {
        method,
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: {
            Accept: "application/vnd.github+json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
            ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok)
        throw Error(
            "GitHub returned " + res.status + ". Check repository access and branch protection.",
        );
    return res.json();
}
export default function Repository({ fs, manager }) {
    const [repo, setRepo] = useState("");
    const [token, auth] = useState("");
    const [branches, list] = useState([]);
    const [branch, select] = useState("");
    const [snapshot, set] = useState(null);
    const [message, edit] = useState("");
    const [selected, pick] = useState([]);
    const [busy, lock] = useState(false);
    const [notice, show] = useState("");
    const [compare, view] = useState(null);
    const [batch, stage] = useState(null);
    async function work(fn) {
        lock(true);
        show("");
        try {
            await fn();
        } catch (e) {
            show(e.message);
        } finally {
            lock(false);
        }
    }
    async function connect() {
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.split("/").some((p) => /^\.+$/.test(p)))
            throw Error("Use owner/repository.");
        const rows = await request(repo + "/branches?per_page=100", token);
        list(rows);
        if (!rows.length) throw Error("Choose a repository with an initial commit.");
        await load(rows[0].name);
    }
    async function load(name) {
        set(null);
        stage(null);
        view(null);
        select(name);
        pick([]);
        const commits = await request(
            repo + "/commits?per_page=10&sha=" + encodeURIComponent(name),
            token,
        );
        const head = commits[0];
        const tree = head.commit.tree.sha;
        const files = await request(repo + "/git/trees/" + tree + "?recursive=1", token);
        if (files.truncated) throw Error("Repository tree is too large.");
        const local = await fs.api.list();
        const path = (f) => {
            const parent = local.find((p) => p._id === f.parentId);
            return parent ? path(parent) + "/" + f.name : f.name;
        };
        const items = new Map();
        for (const f of files.tree)
            if (
                f.type === "blob" &&
                f.mode !== "120000" &&
                supported.test(f.path) &&
                f.size <= 65536 &&
                !f.path.split("/").some((p) => p.startsWith(".") || p === "node_modules")
            )
                items.set(f.path, { remote: f, path: f.path });
        for (const f of local.filter((f) => f.kind !== "folder")) {
            const key = path(f);
            items.set(key, { ...items.get(key), path: key, local: f });
        }
        if (items.size > 500) throw Error("Use a project with at most 500 text files.");
        const rows = await Promise.all(
            [...items.values()].map(async (item) => {
                if (!item.local) return { ...item, status: "Remote" };
                if (!item.remote) return { ...item, status: "New" };
                const bytes = new TextEncoder().encode(item.local.content);
                const digest = await crypto.subtle.digest(
                    "SHA-1",
                    new TextEncoder().encode("blob " + bytes.length + "\0" + item.local.content),
                );
                const sha = [...new Uint8Array(digest)]
                    .map((x) => x.toString(16).padStart(2, "0"))
                    .join("");
                return { ...item, status: sha === item.remote.sha ? "Clean" : "Modified" };
            }),
        );
        fs.setGit(
            Object.fromEntries(rows.filter((f) => f.local).map((f) => [f.local._id, f.status])),
        );
        set({ rows, commits, head: head.sha, tree });
    }
    async function remote(item) {
        if (!item.remote) return "";
        const data = await request(repo + "/git/blobs/" + item.remote.sha, token);
        const bytes = Uint8Array.from(atob(data.content), (c) => c.charCodeAt(0));
        if (bytes.includes(0) || bytes.length > 65536) throw Error("Unsupported file.");
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    const chosen = snapshot?.rows.filter((f) => selected.includes(f.path)) || [];
    async function prepare() {
        if (!chosen.length || chosen.length > 50 || chosen.some((f) => f.local))
            throw Error("Select 1–50 remote-only files. Existing files are never overwritten.");
        const inputs = [];
        for (const row of chosen)
            inputs.push({ file: new Blob([await remote(row)]), path: row.path });
        stage(await review(inputs));
    }
    async function push() {
        if (!token || !chosen.length || chosen.some((f) => !f.local) || !message.trim())
            throw Error("Provide a token, commit message and local files.");
        if (
            !confirm(
                "Publish " +
                    chosen.length +
                    " selected saved files to " +
                    repo +
                    " on " +
                    branch +
                    "? This may trigger repository workflows.",
            )
        )
            return;
        const tree = await request(repo + "/git/trees", token, {
            base_tree: snapshot.tree,
            tree: chosen.map((f) => ({
                path: f.path,
                type: "blob",
                mode: f.remote?.mode || "100644",
                content: f.local.content,
            })),
        });
        const commit = await request(repo + "/git/commits", token, {
            message,
            tree: tree.sha,
            parents: [snapshot.head],
        });
        await request(
            repo + "/git/refs/heads/" + branch.split("/").map(encodeURIComponent).join("/"),
            token,
            { sha: commit.sha, force: false },
            "PATCH",
        );
        show("Published " + commit.sha.slice(0, 8));
        await load(branch);
    }
    return (
        <fieldset disabled={busy} className="stack">
            <p>
                Connect an initialized repository. A fine-grained token stays in this dialog and
                goes only to GitHub. Use Contents read access or write access for publishing.
            </p>
            <input
                placeholder="owner/repository"
                value={repo}
                onChange={(e) => {
                    setRepo(e.target.value);
                    set(null);
                    list([]);
                    stage(null);
                }}
            />
            <input
                placeholder="GitHub token · optional for public reads"
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => auth(e.target.value)}
            />
            <button onClick={() => work(connect)}>Load repository</button>
            {busy && <p>Contacting GitHub…</p>}
            {notice && <p role="status">{notice}</p>}
            {branches.length > 0 && (
                <select
                    aria-label="Branch"
                    value={branch}
                    onChange={(e) => work(() => load(e.target.value))}
                >
                    {branches.map((b) => (
                        <option key={b.name}>{b.name}</option>
                    ))}
                </select>
            )}
            {snapshot && (
                <>
                    <details>
                        <summary>Recent commits</summary>
                        {snapshot.commits.map((c) => (
                            <p key={c.sha}>
                                {c.sha.slice(0, 8)} · {c.commit.message}
                            </p>
                        ))}
                    </details>
                    <div className="studio-list">
                        {snapshot.rows.map((f) => (
                            <div key={f.path}>
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={selected.includes(f.path)}
                                        onChange={(e) => {
                                            stage(null);
                                            pick(
                                                e.target.checked
                                                    ? [...selected, f.path]
                                                    : selected.filter((p) => p !== f.path),
                                            );
                                        }}
                                    />{" "}
                                    {f.status} · {f.path}
                                </label>
                                <button
                                    onClick={() =>
                                        work(async () =>
                                            view({
                                                local: f.local?.content,
                                                remote: await remote(f),
                                            }),
                                        )
                                    }
                                >
                                    Compare
                                </button>
                            </div>
                        ))}
                    </div>
                    {compare && (
                        <div className="compare-source">
                            <pre>
                                GitHub{"\n"}
                                {compare.remote}
                            </pre>
                            <pre>
                                Workspace{"\n"}
                                {compare.local}
                            </pre>
                        </div>
                    )}
                    {manager && (
                        <>
                            <button onClick={() => work(prepare)}>Review selected imports</button>
                            {batch && (
                                <>
                                    <pre>{batch.rows.map((r) => r.path).join("\n")}</pre>
                                    <button
                                        onClick={() =>
                                            work(async () => {
                                                await importRows(fs, batch.rows, null);
                                                await load(branch);
                                            })
                                        }
                                    >
                                        Share these files with the room
                                    </button>
                                </>
                            )}
                            <input
                                placeholder="Commit message"
                                value={message}
                                onChange={(e) => edit(e.target.value)}
                            />
                            <button disabled={fs.dirty.length > 0} onClick={() => work(push)}>
                                Commit and push selected files
                            </button>
                        </>
                    )}
                </>
            )}
        </fieldset>
    );
}
