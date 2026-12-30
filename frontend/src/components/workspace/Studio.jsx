import { useState, useEffect } from "react";
import Board from "./Board";
import Repository from "./Repository";

function Access({ studio, members }) {
    const { info, call } = studio;
    const [notice, set] = useState("");
    const [invite, link] = useState("");
    async function manage(action, target) {
        if (
            ["remove", "transfer"].includes(action) &&
            !confirm(
                action === "transfer"
                    ? "Transfer host controls to this member?"
                    : "Remove this person and block re-entry?",
            )
        )
            return;
        try {
            const result = await call("/manage", { action, target });
            if (result.token) link(location.origin + "/join/" + result.token);
            if (action === "revoke") link("");
            set("Room updated");
        } catch (e) {
            set(e.message);
        }
    }
    return (
        <div className="stack">
            <p>
                {info.locked ? "Locked to new members" : "Open to authorized joins"} · Viewers can
                inspect files and read chat. Editors can contribute. Co-hosts can also lock
                admission, manage editor/viewer assignments and run interviews.
            </p>
            {info.manager && (
                <button onClick={() => manage(info.locked ? "unlock" : "lock")}>
                    {info.locked ? "Unlock room" : "Lock room"}
                </button>
            )}
            {info.host && (
                <>
                    <button onClick={() => manage("invite")}>
                        Create 15-minute link · replaces previous link
                    </button>
                    {invite && (
                        <input
                            aria-label="Temporary invitation link"
                            readOnly
                            value={invite}
                            onFocus={(e) => e.target.select()}
                        />
                    )}
                    {info.inviteUntil && (
                        <button onClick={() => manage("revoke")}>Revoke temporary link</button>
                    )}
                </>
            )}
            {notice && <p role="status">{notice}</p>}
            {members.map((m) => (
                <div className="studio-row" key={m.id}>
                    <strong>{m.name}</strong>
                    <small>{m.role}</small>
                    {m.role !== "host" && info.manager && (info.host || m.role !== "co-host") && (
                        <>
                            <select
                                aria-label={"Role for " + m.name}
                                value={m.role}
                                onChange={(e) => manage(e.target.value, m.id)}
                            >
                                <option>editor</option>
                                <option>viewer</option>
                                {info.host && <option>co-host</option>}
                            </select>
                            {info.host && (
                                <>
                                    <button onClick={() => manage("transfer", m.id)}>
                                        Make host
                                    </button>
                                    <button onClick={() => manage("remove", m.id)}>Remove</button>
                                </>
                            )}
                        </>
                    )}
                </div>
            ))}
            {info.blocked?.map((id) => (
                <button key={id} onClick={() => manage("unblock", id)}>
                    Unblock {id}
                </button>
            ))}
            <details>
                <summary>Room management history</summary>
                {info.activity
                    ?.slice()
                    .reverse()
                    .map((row, i) => (
                        <p key={i}>
                            {new Date(row.at).toLocaleString()} · {row.actor} · {row.action}
                        </p>
                    ))}
            </details>
        </div>
    );
}
function Interviews({ studio, members, fs }) {
    const { info, call, user, versions } = studio;
    const [list, set] = useState([]),
        [busy, start] = useState(false),
        [notice, tell] = useState("");
    const [now, time] = useState(Date.now);
    useEffect(() => {
        const timer = setInterval(() => time(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    useEffect(() => {
        let active = true;
        call("/interviews")
            .then((d) => {
                if (active) set(d);
            })
            .catch((e) => tell(e.message));
        return () => {
            active = false;
        };
    }, [call, versions.interviews]);
    async function send(path, body) {
        start(true);
        tell("");
        try {
            await call("/interviews" + path, body);
            set(await call("/interviews"));
            tell("Saved");
        } catch (e) {
            tell(e.message);
        } finally {
            start(false);
        }
    }
    return (
        <div className="stack">
            {info.manager && (
                <details>
                    <summary>Start interview</summary>
                    <form
                        className="stack"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const data = Object.fromEntries(new FormData(e.currentTarget));
                            try {
                                send("", {
                                    ...data,
                                    minutes: Number(data.minutes),
                                    cases: JSON.parse(data.cases),
                                });
                            } catch {
                                tell("Enter valid JSON test cases.");
                            }
                        }}
                    >
                        <select name="candidate" required aria-label="Candidate">
                            {members
                                .filter((m) => m.id !== user && m.role !== "viewer")
                                .map((m) => (
                                    <option value={m.id} key={m.id}>
                                        {m.name}
                                    </option>
                                ))}
                        </select>
                        <select name="difficulty" aria-label="Difficulty">
                            <option>Easy</option>
                            <option>Medium</option>
                            <option>Hard</option>
                        </select>
                        <label>
                            Minutes
                            <input
                                name="minutes"
                                type="number"
                                min="1"
                                max="120"
                                defaultValue="30"
                            />
                        </label>
                        <textarea
                            name="question"
                            aria-label="Question"
                            defaultValue="Read two integers from stdin and print their sum."
                            required
                        />
                        <label>Private tests · JSON, up to five cases</label>
                        <textarea
                            name="cases"
                            aria-label="Test cases"
                            defaultValue={JSON.stringify([
                                { input: "2 3", expected: "5" },
                                { input: "-7 2", expected: "-5" },
                            ])}
                        />
                        <button disabled={busy}>Start timer</button>
                    </form>
                </details>
            )}
            <p>
                Code is visible to the room. Questions and reports are visible to the interviewer
                and candidate. Only the interviewer can view notes.
            </p>
            {notice && <p role="status">{notice}</p>}
            {!list.length && <p>No interviews yet.</p>}
            {list.map(({ _id, data: d, user: owner }) => {
                const seconds = Math.max(0, Math.ceil((d.deadline - now) / 1000));
                return (
                    <section className="studio-record" key={_id}>
                        <strong>
                            {d.difficulty} ·{" "}
                            {members.find((m) => m.id === d.candidate)?.name || "Candidate"} ·{" "}
                            {seconds
                                ? Math.floor(seconds / 60) +
                                  ":" +
                                  String(seconds % 60).padStart(2, "0")
                                : "Ended"}
                        </strong>
                        <pre>{d.question}</pre>
                        <p>
                            {d.attempts} submissions · {new Date(d.deadline).toLocaleString()}
                        </p>
                        {d.report && (
                            <>
                                <strong>
                                    Latest score {d.report.passed}/{d.report.results.length} ·{" "}
                                    {d.report.language}
                                </strong>
                                {d.report.results.map((r, i) => (
                                    <p key={i}>
                                        Case {i + 1}:{" "}
                                        {r.passed
                                            ? "Passed"
                                            : r.status === "Accepted"
                                              ? "Wrong answer"
                                              : r.status}{" "}
                                        · {r.time} s · {r.memory} KB
                                    </p>
                                ))}
                            </>
                        )}
                        {user === owner ? (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    send("/" + _id + "/notes", {
                                        notes: e.currentTarget.elements.notes.value,
                                    });
                                }}
                            >
                                <textarea
                                    aria-label="Private notes"
                                    name="notes"
                                    defaultValue={d.notes}
                                    placeholder="Private interviewer notes"
                                />
                                <button disabled={busy}>Save private notes</button>
                            </form>
                        ) : (
                            !!seconds && (
                                <button
                                    disabled={
                                        busy ||
                                        !fs.active ||
                                        fs.active.local ||
                                        !info.providers?.runner
                                    }
                                    onClick={() => {
                                        if (
                                            confirm(
                                                "Send active source for evaluation to " +
                                                    info.providers.runner +
                                                    "?",
                                            )
                                        )
                                            send("/" + _id + "/submit", {
                                                source: fs.active.content,
                                                language: fs.active.language,
                                            });
                                    }}
                                >
                                    Submit active file
                                </button>
                            )
                        )}
                    </section>
                );
            })}
        </div>
    );
}
function Assistant({ studio, editor, fs }) {
    const [task, choose] = useState("Explain");
    const [source, write] = useState(() => {
        const instance = editor.current;
        return (
            instance?.getModel()?.getValueInRange(instance.getSelection()) ||
            fs.active?.content ||
            ""
        );
    });
    const [result, set] = useState(""),
        [busy, wait] = useState(false);
    const enabled = studio.info.providers?.ai;
    return (
        <div className="stack">
            <p>
                {enabled
                    ? "Review your selection before sending it to OpenAI. Remove credentials and personal data."
                    : "The assistant is disabled. Configure a server-side API key and model."}
            </p>
            <select
                aria-label="Assistant task"
                value={task}
                onChange={(e) => choose(e.target.value)}
            >
                {["Explain", "Documentation", "Fix", "Tests", "Optimize", "Errors"].map((t) => (
                    <option key={t}>{t}</option>
                ))}
            </select>
            <textarea
                aria-label="Source for assistant"
                value={source}
                onChange={(e) => write(e.target.value)}
            />
            {task === "Errors" && <pre>{studio.result}</pre>}
            <button
                disabled={!enabled || busy || !source.trim() || studio.info.viewer}
                onClick={async () => {
                    wait(true);
                    try {
                        set(
                            (
                                await studio.call("/assist", {
                                    task,
                                    source,
                                    error: task === "Errors" ? studio.result : "",
                                })
                            ).answer,
                        );
                    } catch (e) {
                        set(e.message);
                    } finally {
                        wait(false);
                    }
                }}
            >
                {busy ? "Waiting…" : "Send selection to OpenAI"}
            </button>
            <pre>{result}</pre>
        </div>
    );
}
function Personalize({ user, fs, prefs, update, settings, configure, close }) {
    const [template, set] = useState(() => localStorage.getItem("cc.template." + user) || "");
    return (
        <div className="stack">
            <label>
                Theme
                <select
                    value={settings.theme}
                    onChange={(e) => configure({ ...settings, theme: e.target.value })}
                >
                    <option value="vs">Light</option>
                    <option value="vs-dark">Dark violet</option>
                    <option value="hc-black">High contrast</option>
                </select>
            </label>
            <label>
                Workspace tools shortcut · Ctrl + Alt +
                <select
                    value={prefs.shortcut || "k"}
                    onChange={(e) => update({ ...prefs, shortcut: e.target.value })}
                >
                    {["k", "j", "m", "b", "u"].map((k) => (
                        <option key={k}>{k}</option>
                    ))}
                </select>
            </label>
            <button
                onClick={() => {
                    update({ ...prefs, zen: !prefs.zen });
                    close();
                }}
            >
                {prefs.zen ? "Exit focus mode" : "Focus mode"}
            </button>
            <p>
                Project template · one filename and text per JSON entry. Saved on this browser.
                Review before sharing.
            </p>
            <textarea
                aria-label="Project template"
                placeholder={'{"main.js":"console.log(1)"}'}
                value={template}
                onChange={(e) => set(e.target.value)}
            />
            <button
                onClick={() => {
                    localStorage.setItem("cc.template." + user, template);
                    fs.setToast("Template saved on this browser");
                }}
            >
                Save browser template
            </button>
            <button
                disabled={fs.locked || fs.busy || !template}
                onClick={() => {
                    close();
                    fs.perform(async () => {
                        const entries = Object.entries(JSON.parse(template));
                        if (
                            entries.length > 30 ||
                            !entries.length ||
                            entries.some(
                                ([name, text]) =>
                                    !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}$/.test(name) ||
                                    typeof text !== "string" ||
                                    new Blob([text]).size > 65536,
                            )
                        )
                            throw Error(
                                "Use 1–30 valid filenames and plain text up to 64 KB per file.",
                            );
                        try {
                            for (const [name, content] of entries)
                                await fs.api.create(name, content, null, "file");
                        } finally {
                            await fs.reconcile();
                        }
                    });
                }}
            >
                Create shared files from template
            </button>
        </div>
    );
}

export default function Studio({
    studio,
    fs,
    editor,
    members,
    prefs,
    update,
    settings,
    configure,
    close,
}) {
    const [tool, choose] = useState("Room");
    return (
        <div className="studio">
            <div className="studio-row">
                {["Room", "Interview", "Board", "GitHub", "Assistant", "Personalize"].map((t) => (
                    <button key={t} aria-pressed={tool === t} onClick={() => choose(t)}>
                        {t}
                    </button>
                ))}
            </div>
            {tool === "Room" && <Access studio={studio} members={members} />}
            {tool === "Interview" && <Interviews studio={studio} fs={fs} members={members} />}
            {tool === "Board" && <Board studio={studio} />}
            {tool === "GitHub" && <Repository manager={studio.info.manager} fs={fs} />}
            {tool === "Assistant" && <Assistant editor={editor} fs={fs} studio={studio} />}
            {tool === "Personalize" && (
                <Personalize
                    user={studio.user}
                    {...{ fs, prefs, update, settings, configure, close }}
                />
            )}
        </div>
    );
}
