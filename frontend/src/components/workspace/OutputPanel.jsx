import { useState, useImperativeHandle, useRef } from "react";
import { X, Plus, Trash2, Copy, Play, Square, FlaskConical } from "lucide-react";
import { Tool, Dialog } from "./Tools";
import useExecution, { names } from "./useExecution";
import "./execution.css";
import { outcome, planRuns, outputHint } from "./executionPlan";

function Streams({ row }) {
    const { data: d, test } = row;
    const failed = d.passed === false || (d.statusId != null && d.statusId !== 3);
    return (
        <article className="run-card">
            <div className="run-meta">
                <strong>
                    {test?.id ? "Case " + test.number + " · " : ""}
                    {d.name}
                </strong>
                <span className={failed ? "failed" : "accepted"}>{outcome(d)}</span>
                <span>{d.languageName || names[d.language]}</span>
                <span>{d.time ?? "–"} s</span>
                <span>{d.memory ?? "–"} KB</span>
                {d.exitCode != null && <span>Exit {d.exitCode}</span>}
                <span>{row.shared ? "Shared" : "Private"}</span>
            </div>
            {test?.expected != null && (
                <div className="compare">
                    <div>
                        <b>Expected</b>
                        <pre>{test.expected || "(empty)"}</pre>
                    </div>
                    <div>
                        <b>Actual stdout</b>
                        <pre>{d.output || "(empty)"}</pre>
                    </div>
                </div>
            )}
            {test?.expected == null && (
                <>
                    <b>Standard output</b>
                    <pre>{d.output || "(empty)"}</pre>
                </>
            )}
            {d.statusId === 3 && outputHint(d.output) && <p>{outputHint(d.output)}</p>}
            {[
                [d.compileOutput, "Compiler output"],
                [d.stderr, "Standard error"],
                [d.runtimeError, "Runtime error"],
                [d.error, "Diagnostics"],
            ].map(([content, label]) =>
                content ? (
                    <div key={label} className="failed">
                        <b>{label}</b>
                        <pre>{content}</pre>
                    </div>
                ) : null,
            )}
            {d.truncated && <p>Long output truncated to 16 KiB per stream.</p>}
        </article>
    );
}
function Confirmation({ run, disabled, input, changeInput }) {
    const [compare, setCompare] = useState(false);
    const [expected, setExpected] = useState("");
    const single = !run.request.cases[0].id;
    const tooLarge =
        single &&
        [input, compare ? expected : ""].some(
            (value) => new TextEncoder().encode(value).length > 8192,
        );
    const [share, set] = useState(false);
    const req = run.request;
    return (
        <Dialog title="Confirm execution" close={() => run.prompt(null)}>
            <div className="stack">
                <p>
                    Do not submit secrets or confidential code. Send the captured {req.name} source and {req.cases.length} input(s) to{" "}
                    {req.host} for {names[req.language]} execution? Results and diagnostics are
                    saved to your private history by default.
                </p>
                {single && (
                    <>
                        <label>
                            Standard input
                            <textarea
                                rows={3}
                                spellCheck={false}
                                value={input}
                                placeholder="Enter all input here before running, e.g. 10 20"
                                onChange={(e) => changeInput(e.target.value)}
                            />
                        </label>
                        {!input && (
                            <small>Input is empty. Reads will reach end of file immediately.</small>
                        )}
                        <label>
                            <input
                                type="checkbox"
                                checked={compare}
                                onChange={(e) => setCompare(e.target.checked)}
                            />
                            Compare with expected output
                        </label>
                        {compare && (
                            <textarea
                                aria-label="Expected output"
                                rows={2}
                                value={expected}
                                placeholder="Leave empty to expect no visible output"
                                onChange={(e) => setExpected(e.target.value)}
                            />
                        )}
                        {tooLarge && (
                            <p role="alert">Input and expected output must each fit in 8 KiB.</p>
                        )}
                    </>
                )}
                <label>
                    <input
                        type="checkbox"
                        checked={share}
                        onChange={(e) => set(e.target.checked)}
                    />{" "}
                    Share these results with room members
                </label>
                {share && (
                    <p>
                        Output and diagnostics may reveal source or input. Sharing persists in room
                        history.
                    </p>
                )}
                <button
                    className="primary"
                    disabled={disabled || tooLarge}
                    onClick={() =>
                        run.execute(
                            share,
                            single
                                ? [{ input, expected: compare ? expected : undefined }]
                                : req.cases,
                        )
                    }
                >
                    Run on {req.host}
                </button>
                <button onClick={() => run.prompt(null)}>Cancel</button>
            </div>
        </Dialog>
    );
}
const blank = (id) => ({ id, input: "", expected: "" });
export default function OutputPanel({
    tab,
    setTab,
    hide,
    problems,
    studio,
    runner,
    active,
    editor,
    disabled,
}) {
    const [inputs, setInputs] = useState([blank(1)]),
        [tests, setTests] = useState([blank(2)]);
    const [inputId, pickInput] = useState(1),
        [testId, pickTest] = useState(2);
    const next = useRef(3);
    const run = useExecution(studio, active, editor, disabled, setTab);
    const testing = tab === "Test Cases",
        busy = !!run.progress;
    const [rows, setRows, id, pick] = testing
        ? [tests, setTests, testId, pickTest]
        : [inputs, setInputs, inputId, pickInput];
    const selected = rows.find((r) => r.id === id);
    function patch(update) {
        setRows((previous) => previous.map((r) => (r.id === id ? { ...r, ...update } : r)));
    }
    function start(mode = "code") {
        run.start(planRuns(mode, inputs, inputId, tests, testId));
    }
    useImperativeHandle(runner, () => ({ start }));
    const matches = run.results.filter((r) => r.test.id);
    const selectedResult = matches.find(
        (r) =>
            r.test.id === id &&
            r.test.input === selected.input &&
            r.test.expected === selected.expected,
    );
    const [copied, copyStatus] = useState("");
    return (
        <section className="console-panel execution" aria-label="Execution panel">
            <div className="strip run-tabs">
                {["Output", "Problems", "Input", "Test Cases", "Execution History"].map((t) => (
                    <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                        {t}
                        {t === "Problems" ? " (" + problems.length + ")" : ""}
                    </button>
                ))}
                <Tool icon={X} label="Close panel" onClick={hide} />
            </div>
            <div className="strip run-bar">
                <select
                    aria-label="Execution language"
                    value={Object.hasOwn(names, run.language) ? run.language : ""}
                    disabled={!active || busy}
                    onChange={(e) => run.choose(e.target.value)}
                >
                    <option value="" disabled>
                        Language
                    </option>
                    {Object.entries(names).map(([key, label]) => (
                        <option value={key} key={key} disabled={!!run.catalog && !run.catalog[key]}>
                            {run.catalog?.[key]?.name || label}
                        </option>
                    ))}
                </select>
                {busy ? (
                    <>
                        <span role="status">{run.progress}</span>
                        <button className="stop-run" onClick={run.cancel}>
                            <Square size={12} />
                            Cancel
                        </button>
                    </>
                ) : (
                    <>
                        <button
                            disabled={disabled}
                            className="launch"
                            onClick={() => start()}
                            title="Ctrl / Cmd + Enter"
                        >
                            <Play size={13} />
                            Run Code
                        </button>
                        <button disabled={disabled} onClick={() => start("all")}>
                            <FlaskConical size={14} /> Run Test Cases
                        </button>
                        {testing && (
                            <button disabled={disabled} onClick={() => start("one")}>
                                Run selected
                            </button>
                        )}
                    </>
                )}
                {tab === "Output" && (
                    <>
                        <Tool
                            icon={Copy}
                            label="Copy output"
                            disabled={!studio.result}
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(studio.result);
                                    copyStatus("Copied");
                                } catch {
                                    copyStatus("Clipboard unavailable");
                                }
                            }}
                        />
                        <Tool
                            icon={Trash2}
                            label="Clear output"
                            disabled={busy}
                            onClick={() => {
                                run.clear();
                                copyStatus("");
                            }}
                        />
                        {copied && <span>{copied}</span>}
                    </>
                )}
            </div>
            <div className="run-body">
                {tab === "Problems" ? (
                    <>
                        {problems.map((m, i) => (
                            <p key={i}>
                                Ln {m.startLineNumber}:{m.startColumn} · {m.message}
                            </p>
                        ))}
                        {run.results
                            .filter(
                                (r) =>
                                    r.data.compileOutput ||
                                    r.data.runtimeError ||
                                    r.data.stderr ||
                                    r.data.statusId !== 3,
                            )
                            .map((r) => (
                                <Streams key={r._id} row={r} />
                            ))}
                        {!problems.length &&
                            !run.results.some(
                                (r) =>
                                    r.data.statusId !== 3 || r.data.compileOutput || r.data.stderr,
                            ) && <p>No diagnostics.</p>}
                    </>
                ) : tab === "Output" ? (
                    <>
                        {run.failure && <p role="alert">{run.failure}</p>}
                        {!busy && !run.results.length && !run.failure && (
                            <p>
                                {studio.info.providers?.runner
                                    ? "Enter stdin in the Input tab before running. Ctrl / Cmd + Enter runs the active file."
                                    : "Execution disabled. Start the backend with npm run start:wandbox or configure Judge0."}
                            </p>
                        )}
                        {matches.length > 0 && (
                            <p>
                                {matches.filter((r) => r.data.passed).length} of {matches.length}{" "}
                                completed cases passed
                            </p>
                        )}
                        {run.results.map((row) => (
                            <Streams key={row._id} row={row} />
                        ))}
                    </>
                ) : tab === "Execution History" ? (
                    <>
                        {!studio.runs.length && <p>No runs yet.</p>}
                        {studio.runs.map((row) => (
                            <details key={row._id}>
                                <summary>
                                    {row.data.name} · {outcome(row.data)} ·{" "}
                                    {row.shared ? "Shared" : "Private"} · {row.data.author} ·{" "}
                                    {new Date(row.createdAt).toLocaleString()}
                                </summary>
                                <Streams row={row} />
                            </details>
                        ))}
                    </>
                ) : (
                    <>
                        <div className="run-switch">
                            {rows.map((r, i) => (
                                <button
                                    key={r.id}
                                    aria-pressed={r.id === id}
                                    onClick={() => pick(r.id)}
                                >
                                    {testing ? "Case" : "Input"} {i + 1}
                                </button>
                            ))}
                            <Tool
                                icon={Plus}
                                label={testing ? "Add test case" : "Add input"}
                                disabled={rows.length >= 5}
                                onClick={() => {
                                    const row = blank(next.current++);
                                    setRows([...rows, row]);
                                    pick(row.id);
                                }}
                            />
                            <Tool
                                icon={Trash2}
                                label={testing ? "Delete test case" : "Delete input"}
                                disabled={rows.length === 1}
                                onClick={() => {
                                    const remaining = rows.filter((r) => r.id !== id);
                                    setRows(remaining);
                                    pick(remaining[0].id);
                                }}
                            />
                            <button onClick={() => patch({ input: "" })}>Clear Input</button>
                        </div>
                        <div className="compare">
                            <label>
                                {testing ? "Case input" : "Standard input"}
                                <textarea
                                    spellCheck={false}
                                    maxLength={8192}
                                    rows={4}
                                    placeholder={
                                        testing
                                            ? "Enter input for this test case"
                                            : "Enter standard input before running, e.g. 10 20. Use Enter for multiple lines."
                                    }
                                    value={selected.input}
                                    onChange={(e) => patch({ input: e.target.value })}
                                />
                            </label>
                            {testing && (
                                <label>
                                    Expected output
                                    <textarea
                                        spellCheck={false}
                                        maxLength={8192}
                                        value={selected.expected}
                                        onChange={(e) => patch({ expected: e.target.value })}
                                    />
                                </label>
                            )}
                        </div>
                        {testing && selectedResult && <Streams row={selectedResult} />}
                    </>
                )}
            </div>
            {run.request && (
                <Confirmation
                    run={run}
                    disabled={disabled}
                    input={inputs.find((r) => r.id === inputId).input}
                    changeInput={(input) =>
                        setInputs((prev) =>
                            prev.map((r) => (r.id === inputId ? { ...r, input } : r)),
                        )
                    }
                />
            )}
        </section>
    );
}
