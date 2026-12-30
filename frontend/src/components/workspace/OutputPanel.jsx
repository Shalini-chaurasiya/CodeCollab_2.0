import { useState, useImperativeHandle } from "react";
import { Plus, X, Copy, Trash2 } from "lucide-react";
import { Tool, Dialog } from "./Tools";
import { formatRun } from "./useStudio";

export default function OutputPanel({ tab, setTab, hide, problems, studio, runner, active }) {
    const [sessions, setSessions] = useState([{ id: 1, input: "", expected: "" }]);
    const [index, select] = useState(0);
    const [share, sharing] = useState(false);
    const session = sessions[index];
    const tests = tab === "Test Cases";
    function update(patch) {
        setSessions((old) => old.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    }
    function start(all = false) {
        setTab("Output");
        studio.prepare(
            active,
            all
                ? sessions.map(({ input, expected }) => ({ input, expected }))
                : [{ input: session.input }],
        );
    }
    useImperativeHandle(runner, () => ({ start }));
    return (
        <section className="console-panel">
            <div className="strip">
                {["Standard Input", "Output", "Test Cases", "Problems", "Execution Logs"].map(
                    (t) => (
                        <button
                            key={t}
                            className={tab === t ? "selected" : ""}
                            onClick={() => setTab(t)}
                        >
                            {t}
                            {t === "Problems" ? " (" + problems.length + ")" : ""}
                        </button>
                    ),
                )}
                <Tool icon={X} label="Close panel" onClick={hide} />
            </div>

            {tab === "Problems" ? (
                <div className="diagnostics">
                    {problems.length ? (
                        problems.map((m, i) => (
                            <p key={i}>
                                Ln {m.startLineNumber}:{m.startColumn} · {m.message}
                            </p>
                        ))
                    ) : (
                        <p>No diagnostics for this file</p>
                    )}
                </div>
            ) : tab === "Output" ? (
                <>
                    <div className="strip">
                        <Tool
                            icon={Copy}
                            label="Copy output"
                            onClick={() => navigator.clipboard.writeText(studio.result)}
                        />
                        <Tool
                            icon={Trash2}
                            label="Clear output"
                            onClick={() => studio.setResult("")}
                        />
                        <button disabled={studio.busy} onClick={() => start()}>
                            Run again
                        </button>
                    </div>
                    <pre className="run-text" role="status">
                        {studio.result || "Run the active file to view output."}
                    </pre>
                </>
            ) : tab === "Execution Logs" ? (
                <div className="run-text">
                    {!studio.runs.length && "No runs yet."}
                    {studio.runs.map((r) => (
                        <details key={r._id}>
                            <summary>
                                {r.data.name} · {r.data.status} · {r.shared ? "Shared" : "Private"}
                            </summary>
                            <pre>{formatRun(r)}</pre>
                        </details>
                    ))}
                </div>
            ) : (
                <>
                    <div className="strip">
                        {sessions.map((s, i) => (
                            <button
                                key={s.id}
                                className={index === i ? "selected" : ""}
                                onClick={() => select(i)}
                            >
                                {tests ? "Case" : "Console"} {i + 1}
                            </button>
                        ))}
                        <Tool
                            icon={Plus}
                            label="Add console"
                            disabled={sessions.length >= 5}
                            onClick={() => {
                                select(sessions.length);
                                setSessions([
                                    ...sessions,
                                    { id: Date.now(), input: "", expected: "" },
                                ]);
                            }}
                        />
                        <Tool
                            icon={Trash2}
                            label="Remove console"
                            disabled={sessions.length === 1}
                            onClick={() => {
                                if (
                                    (!session.input && !session.expected) ||
                                    confirm("Remove this input?")
                                ) {
                                    setSessions(sessions.filter((s) => s !== session));
                                    select(0);
                                }
                            }}
                        />
                        <button onClick={() => update({ input: "" })}>Clear input</button>
                        <button
                            className="primary"
                            disabled={studio.busy}
                            onClick={() => start(tests)}
                        >
                            {tests ? "Run all test cases" : "Run code"}
                        </button>
                    </div>
                    <div className="io">
                        <textarea
                            aria-label="Standard input"
                            maxLength={8192}
                            placeholder="Standard input"
                            value={session.input}
                            onChange={(e) => update({ input: e.target.value })}
                        />
                        {tests && (
                            <textarea
                                aria-label="Expected output"
                                maxLength={8192}
                                placeholder="Expected output"
                                value={session.expected}
                                onChange={(e) => update({ expected: e.target.value })}
                            />
                        )}
                    </div>
                </>
            )}
            {studio.request && (
                <Dialog title="Run code" close={() => studio.prompt(null)}>
                    <div className="stack">
                        <p>
                            Send {studio.request.name} and {studio.request.cases.length} input(s) to{" "}
                            {studio.info.providers.runner}? Output and diagnostics are saved to
                            execution history.
                        </p>
                        <label>
                            <input
                                type="checkbox"
                                checked={share}
                                onChange={(e) => sharing(e.target.checked)}
                            />{" "}
                            Share results with room members
                        </label>
                        <button className="primary" onClick={() => studio.execute(share)}>
                            Run on isolated service
                        </button>
                    </div>
                </Dialog>
            )}
        </section>
    );
}
