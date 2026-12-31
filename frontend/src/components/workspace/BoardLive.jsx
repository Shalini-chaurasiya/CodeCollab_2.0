import { useState, useEffect, useRef } from "react";
import { loadSlide } from "./lessonMedia";

export function Invitation({ studio, open, visible }) {
    const [message, set] = useState("");
    useEffect(() => {
        function invite(e) {
            if (e.roomId === studio.room && !visible) set(e.name);
        }
        const socket = studio.socket;
        socket?.on("board:invite", invite);
        return () => socket?.off("board:invite", invite);
    }, [studio.room, studio.socket, visible]);
    return message && !visible ? (
        <div
            className="file-toast"
            style={{ pointerEvents: "auto", zIndex: 100, display: "flex", gap: 14 }}
        >
            {message} invited you to the board{" "}
            <button
                onClick={() => {
                    set("");
                    open();
                }}
            >
                Join Board
            </button>{" "}
            <button onClick={() => set("")}>Dismiss</button>
        </div>
    ) : null;
}

export function Live({ peers, page }) {
    return (
        <svg className="ink-live" viewBox="0 0 1200 720">
            {peers
                .filter((p) => p.page === page && p.ink && p.ink.type !== "laser")
                .map(({ ink, id }) => (
                    <polyline
                        key={id}
                        points={ink.points.map((p) => p.join(",")).join(" ")}
                        fill="none"
                        stroke={ink.color}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={ink.type === "highlight" ? 0.35 : 1}
                        strokeWidth={ink.width * (ink.type === "highlight" ? 5 : 1)}
                    />
                ))}
        </svg>
    );
}
function Poll({ studio }) {
    const { call, versions, info } = studio;
    const [poll, set] = useState(null),
        [editing, edit] = useState(false),
        [busy, wait] = useState(false),
        [error, report] = useState(""),
        [refresh, reload] = useState(0);
    const [options, change] = useState("Yes\nNo");
    const choices = options
        .split(/\r?\n|\|/)
        .map((s) => s.trim())
        .filter(Boolean);
    function message(e) {
        const code = e.cause?.response?.status;
        const reason = {
            401: "Sign in again to use polls.",
            403: "Your room role does not allow this action.",
            404: "Poll endpoint unavailable. Check the backend version.",
            429: "Request limit reached. Wait a minute before retrying.",
        }[code];
        return "Poll" + (code ? " (" + code + ")" : "") + ": " + (reason || e.message);
    }
    useEffect(() => {
        let live = true;
        call("/poll")
            .then((data) => {
                if (live) set(data);
            })
            .catch((e) => {
                if (live) report(message(e));
            });
        return () => {
            live = false;
        };
    }, [call, versions.poll, refresh]);
    async function send(body) {
        if (busy) return;
        wait(true);
        report("");
        try {
            await call("/poll", body);
            edit(false);
            reload((v) => v + 1);
        } catch (e) {
            report(message(e));
            if (e.cause?.response?.status === 409) reload((v) => v + 1);
        } finally {
            wait(false);
        }
    }
    function create(e) {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const question = fields.get("question").trim(),
            answer = Number(fields.get("answer"));
        const bytes = (s) => new TextEncoder().encode(s).length;
        if (!question || bytes(question) > 300) return report("Enter a question up to 300 bytes.");
        if (choices.length < 2 || choices.length > 6 || choices.some((c) => bytes(c) > 100))
            return report("Enter 2–6 answers, one per line, up to 100 bytes each.");
        if (!Number.isInteger(answer) || answer < -1 || answer >= choices.length)
            return report("Choose an answer or select Poll.");
        send({ action: "create", question, choices, answer });
    }
    return (
        <div className="poll-panel">
            {error && (
                <div role="alert">
                    {error}
                    <button
                        onClick={() => {
                            report("");
                            reload((v) => v + 1);
                        }}
                    >
                        Refresh poll
                    </button>
                </div>
            )}
            {info.manager && !editing && (
                <button
                    onClick={() => {
                        edit(true);
                        report("");
                    }}
                >
                    New poll / quiz
                </button>
            )}
            {editing && (
                <form onSubmit={create}>
                    <input
                        type="text"
                        required
                        maxLength={300}
                        name="question"
                        aria-label="Poll question"
                        placeholder="Question"
                    />
                    <label>
                        One answer per line
                        <textarea
                            aria-label="Poll choices"
                            rows={4}
                            value={options}
                            onChange={(e) => change(e.target.value)}
                        />
                    </label>
                    <select name="answer" aria-label="Correct answer" defaultValue="-1">
                        <option value="-1">Poll · no correct answer</option>
                        {choices.slice(0, 6).map((c, i) => (
                            <option key={i} value={i}>
                                Correct · {c}
                            </option>
                        ))}
                    </select>
                    <button disabled={busy} type="submit">
                        Publish
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            edit(false);
                            report("");
                        }}
                    >
                        Cancel
                    </button>
                </form>
            )}
            {!editing && poll && (
                <>
                    <strong>{poll.question}</strong>
                    {poll.choices.map((c, i) => (
                        <button
                            key={i}
                            disabled={busy || poll.closed || poll.choice != null || info.viewer}
                            aria-pressed={poll.choice === i}
                            onClick={() => send({ action: "vote", id: poll.id, index: i })}
                        >
                            {c}
                            {poll.counts ? " · " + poll.counts[i] : ""}
                            {poll.answer === i ? " ✓" : ""}
                        </button>
                    ))}
                    {info.manager && !poll.closed && (
                        <button
                            disabled={busy}
                            onClick={() => send({ action: "close", id: poll.id })}
                        >
                            Show results
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
export function Clock() {
    const [start, run] = useState(null),
        [base, set] = useState(0),
        [down, mode] = useState(false),
        [now, tick] = useState(0);
    useEffect(() => {
        if (start === null) return;
        const t = setInterval(() => tick(Date.now()), 200);
        return () => clearInterval(t);
    }, [start]);
    const elapsed = start === null ? 0 : Math.floor((now - start) / 1000);
    const seconds = Math.max(0, base + (down ? -elapsed : elapsed));
    return (
        <div>
            <strong>
                {down && seconds === 0
                    ? "Time up"
                    : Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")}
            </strong>
            <button
                onClick={() => {
                    mode(false);
                    set(0);
                    tick(Date.now());
                    run(Date.now());
                }}
            >
                Stopwatch
            </button>
            <button
                onClick={() => {
                    const n = Number(prompt("Minutes", "5"));
                    if (n > 0 && n <= 1440) {
                        mode(true);
                        set(Math.round(n * 60));
                        tick(Date.now());
                        run(Date.now());
                    }
                }}
            >
                Timer
            </button>
            <button
                onClick={() => {
                    set(seconds);
                    tick(Date.now());
                    run(start === null ? Date.now() : null);
                }}
            >
                {start === null ? "Resume" : "Pause"}
            </button>
        </div>
    );
}
function Pages({ studio, page, go, report, render, paper }) {
    const [pages, set] = useState([]);
    const { call, versions, info } = studio;
    useEffect(() => {
        let alive = true;
        async function fetchPages() {
            const marks = await call("/board"),
                slides = await call("/slides");
            const ids = [...new Set([page, ...marks.map((m) => m.data.page || 1), ...slides])].sort(
                (a, b) => a - b,
            );
            const canvas = document.createElement("canvas");
            canvas.width = 1200;
            canvas.height = 720;
            const small = document.createElement("canvas");
            small.width = 160;
            small.height = 96;
            const result = [];
            for (const n of ids) {
                if (!alive) return;
                const image = slides.includes(n) ? await loadSlide(call, n) : null;
                render(
                    canvas,
                    marks.filter((m) => (m.data.page || 1) === n),
                    null,
                    paper,
                    image,
                );
                small.getContext("2d").drawImage(canvas, 0, 0, 160, 96);
                result.push([n, small.toDataURL()]);
            }
            if (alive) set(result);
        }
        const timer = setTimeout(() => fetchPages().catch((e) => report(e.message)), 450);
        return () => {
            alive = false;
            clearTimeout(timer);
        };
    }, [call, versions.board, versions.slides, page, paper, render, report]);
    async function duplicate() {
        const to = Number(prompt("Empty destination page (1–50)"));
        if (!to) return;
        try {
            await call("/copy-page", { from: page, to });
            go(to);
        } catch (e) {
            report(e.message);
        }
    }
    return (
        <div>
            {info.manager && <button onClick={duplicate}>Duplicate page</button>}
            {pages.map(([n, url]) => (
                <button key={n} onClick={() => go(n)}>
                    <img src={url} alt={"Page " + n} />
                    Page {n}
                </button>
            ))}
        </div>
    );
}
export function Extras({
    show,
    set,
    studio,
    page,
    go,
    report,
    peers,
    target,
    follow,
    overlay,
    cover,
    render,
    paper,
    blocked,
}) {
    const file = useRef(null);
    const [pages, thumbs] = useState(false);
    const { info, call } = studio;
    useEffect(() => {
        if (!info.manager || blocked) return;
        async function upload(f) {
            try {
                if (
                    !f ||
                    !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
                    f.size > 10000000
                )
                    throw Error("Choose a JPEG, PNG or WebP under 10 MB.");
                if (!confirm("Replace the shared slide on page " + page + " with this image?"))
                    return;
                const img = await createImageBitmap(f);
                const c = document.createElement("canvas");
                c.width = 1200;
                c.height = 720;
                const ctx = c.getContext("2d");
                ctx.fillStyle = "#101426";
                ctx.fillRect(0, 0, 1200, 720);
                const ratio = Math.min(1200 / img.width, 720 / img.height),
                    w = img.width * ratio,
                    h = img.height * ratio;
                ctx.drawImage(img, (1200 - w) / 2, (720 - h) / 2, w, h);
                img.close();
                await call("/slides/" + page, { image: c.toDataURL("image/jpeg", 0.8) });
            } catch (e) {
                report(e.message);
            }
        }
        function paste(e) {
            if (e.clipboardData.files[0]?.type.startsWith("image/")) {
                e.preventDefault();
                upload(e.clipboardData.files[0]);
            }
        }
        const input = file.current;
        function change() {
            if (input.files[0]) upload(input.files[0]);
            input.value = "";
        }
        input.addEventListener("change", change);
        window.addEventListener("paste", paste);
        return () => {
            input.removeEventListener("change", change);
            window.removeEventListener("paste", paste);
        };
    }, [call, info.manager, blocked, page, report]);
    return (
        <>
            <input type="file" hidden ref={file} accept="image/jpeg,image/png,image/webp" />
            <button className="live-trigger" aria-expanded={show} onClick={() => set(!show)}>
                Live · {peers.length + 1}
            </button>
            {show && (
                <aside className="board-extra">
                    <div className="live-heading">
                        <strong>Classroom</strong>
                        <button aria-label="Close classroom" onClick={() => set(false)}>
                            Close
                        </button>
                    </div>
                    <section>
                        <h3>Participants · {peers.length + 1}</h3>
                        {info.canWrite && (
                            <button
                                onClick={() =>
                                    call("/invite-board", {})
                                        .then(() => report("Invitation sent"))
                                        .catch((e) => report(e.message))
                                }
                            >
                                Invite room
                            </button>
                        )}
                        <select
                            disabled={blocked}
                            aria-label="Follow collaborator"
                            value={target}
                            onChange={(e) => follow(e.target.value)}
                        >
                            <option value="">Independent</option>
                            {peers.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name} · p{p.page}
                                </option>
                            ))}
                        </select>
                        {peers.map((p) => (
                            <span key={p.id}>
                                {p.name} · {p.ink ? "writing" : "page " + p.page}
                            </span>
                        ))}
                    </section>
                    <section>
                        <h3>Materials</h3>
                        {info.manager && (
                            <button disabled={blocked} onClick={() => file.current.click()}>
                                Upload image
                            </button>
                        )}
                        <button
                            disabled={blocked}
                            aria-expanded={pages}
                            onClick={() => thumbs(!pages)}
                        >
                            Page thumbnails
                        </button>
                        {pages && !blocked && (
                            <Pages {...{ studio, page, go, report, render, paper }} />
                        )}
                    </section>
                    <section>
                        <h3>On this screen</h3>
                        {["Spotlight", "Curtain"].map((name) => (
                            <button
                                key={name}
                                aria-pressed={overlay === name}
                                onClick={() => cover(overlay === name ? "" : name)}
                            >
                                {name}
                            </button>
                        ))}
                        <Clock />
                    </section>
                    <section>
                        <h3>Polls &amp; quizzes</h3>
                        <Poll studio={studio} report={report} />
                    </section>
                </aside>
            )}
        </>
    );
}
