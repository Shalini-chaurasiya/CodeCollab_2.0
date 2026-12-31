export function planRuns(mode, inputs, inputId, tests, testId) {
    if (mode === "code") return [{ input: inputs.find((i) => i.id === inputId).input }];
    const planned = tests.map((t, i) => ({ ...t, number: i + 1 }));
    return mode === "all" ? planned : planned.filter((t) => t.id === testId);
}
export function outputHint(output) {
    if (!output) return "The program wrote nothing to standard output.";
    if (output === "\n" || output === "\r\n") return "The program printed one blank line.";
    return output.trim() ? "" : "The program printed only whitespace.";
}

export function outcome(d) {
    if (d.passed == null) return d.statusId === 3 ? "Completed · Unchecked" : d.status;
    if (d.passed) return "Passed";
    return d.statusId === 3 ? "Failed · Output mismatch" : "Failed · " + d.status;
}
