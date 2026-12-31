import test from "node:test";
import assert from "node:assert/strict";
import { automatic, entries, snapshot, pack } from "../services/versionService.js";

test("automatic capture skips repeated bytes and deduplicates across retention", () => {
    const file = { content: "a", revision: 0 };
    file.versions = automatic(file);
    assert.equal(automatic(file), null);
    for (const content of ["b", "a"]) {
        file.content = content;
        file.revision++;
        file.versions = automatic(file);
    }
    assert.equal(file.versions.filter((v) => v.content !== undefined).length, 2);
    assert.deepEqual(
        entries(file).map((v) => v.content),
        ["a", "b", "a"],
    );
    assert.throws(() => snapshot({ ...file, content: "é".repeat(32769) }));
});
test("bounded history reserves restore space, never prunes during restore", () => {
    process.env.HISTORY_MAX_VERSIONS = "5";
    const rows = Array.from({ length: 8 }, (_, revision) =>
        snapshot({ revision, content: String(revision) }),
    );
    assert.deepEqual(
        pack(rows).map((r) => r.revision),
        [5, 6, 7],
    );
    assert.throws(() => pack(rows, true), { historyStatus: 409 });
    process.env.HISTORY_MAX_BYTES = "131072";
    const large = ["x", "y"].map((s, revision) => snapshot({ revision, content: s.repeat(65536) }));
    assert.equal(pack(large).length, 1);
    assert.equal(pack(large, true).length, 2);
});
