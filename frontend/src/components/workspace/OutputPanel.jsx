import { useState } from "react";
import { Plus, X, Trash2, Copy } from "lucide-react";
import { Tool } from "./Tools";

export default function OutputPanel({ tab, setTab, hide, run, problems }) {
    const [cases, setCases] = useState([{ input: "", expected: "" }]);
    const [index, select] = useState(0);
    const update = (patch) => setCases(cases.map((c, i) => (i === index ? { ...c, ...patch } : c)));
    const tests = tab === "Test Cases";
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
                            {t === "Problems" && " (" + problems.length + ")"}
                        </button>
                    ),
                )}
                <Tool label="Close panel" icon={X} onClick={hide} />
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
                        <p>No diagnostics reported for this file.</p>
                    )}
                </div>
            ) : tab === "Output" || tab === "Execution Logs" ? (
                <div className="strip">
                    <p>Code execution coming soon</p>
                    {tab === "Output" && (
                        <>
                            <Tool disabled icon={Trash2} label="Clear output" />
                            <Tool disabled icon={Copy} label="Copy output" />
                        </>
                    )}
                </div>
            ) : (
                <>
                    <div className="strip">
                        {tests && (
                            <>
                                {cases.map((_, i) => (
                                    <button
                                        key={i}
                                        className={i === index ? "selected" : ""}
                                        onClick={() => select(i)}
                                    >
                                        Case {i + 1}
                                    </button>
                                ))}
                                <Tool
                                    icon={Plus}
                                    label="Add test case"
                                    onClick={() => {
                                        select(cases.length);
                                        setCases([...cases, { input: "", expected: "" }]);
                                    }}
                                />
                                <Tool
                                    icon={Trash2}
                                    label="Remove test case"
                                    disabled={cases.length === 1}
                                    onClick={() => {
                                        if (
                                            (cases[index].input || cases[index].expected) &&
                                            !confirm("Remove this test case?")
                                        )
                                            return;
                                        setCases(cases.filter((_, i) => i !== index));
                                        select(Math.max(0, index - 1));
                                    }}
                                />
                            </>
                        )}
                        <button onClick={() => update({ input: "" })}>Clear input</button>
                        <button className="primary" onClick={run}>
                            {tests ? "Run all test cases" : "Run code"}
                        </button>
                        <small>Code execution coming soon</small>
                    </div>
                    <div className="io">
                        <textarea
                            aria-label="Standard input"
                            placeholder={"Standard input · Case " + (index + 1)}
                            value={cases[index].input}
                            onChange={(e) => update({ input: e.target.value })}
                        />
                        <textarea
                            aria-label="Expected output"
                            placeholder="Expected output"
                            value={cases[index].expected}
                            onChange={(e) => update({ expected: e.target.value })}
                        />
                    </div>
                </>
            )}
        </section>
    );
}
