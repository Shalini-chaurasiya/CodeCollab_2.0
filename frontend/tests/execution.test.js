import test from "node:test";
import assert from "node:assert/strict";
import { planRuns, outcome, outputHint } from "../src/components/workspace/executionPlan.js";

test("standard input and individual or batch case snapshots are independent", () => {
    const tests = [
        { id: 2, input: "1", expected: "2" },
        { id: 3, input: "4", expected: "8" },
    ];
    const plan = (mode) => planRuns(mode, [{ id: 1, input: "stdin" }], 1, tests, 3);
    assert.deepEqual(plan("code"), [{ input: "stdin" }]);
    assert.deepEqual(plan("one"), [{ ...tests[1], number: 2 }]);
    const batch = plan("all");
    tests[1].expected = "new";
    assert.equal(batch[1].expected, "8");
    assert.equal(batch.length, 2);
});
test("Run Code captures the latest selected multiline stdin without trimming it", () => {
    const inputs = [
        { id: 1, input: "" },
        { id: 2, input: "10 20" },
    ];
    const first = planRuns("code", inputs, 2, [], null);
    inputs[1].input = " 10\n20\n";
    assert.equal(first[0].input, "10 20");
    assert.equal(planRuns("code", inputs, 2, [], null)[0].input, " 10\n20\n");
});
test("successful exit alone does not verify the answer", () => {
    assert.equal(outcome({ statusId: 3, status: "Accepted" }), "Completed · Unchecked");
    assert.match(outputHint("\n"), /blank line/);
    assert.match(outputHint(""), /nothing/);
    assert.match(outputHint(" \t"), /whitespace/);
    assert.equal(outputHint("0\n"), "");
});
test("expected output mismatch is distinct from execution failures", () => {
    assert.equal(
        outcome({ passed: false, statusId: 3, status: "Accepted" }),
        "Failed · Output mismatch",
    );
    assert.equal(
        outcome({ passed: false, statusId: 5, status: "Time limit exceeded" }),
        "Failed · Time limit exceeded",
    );
    assert.equal(outcome({ passed: null, status: "Compilation Error" }), "Compilation Error");
});
