import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { review, importRows } from "../src/services/workspaceArchive.js";

const zip = (entries) => [{ path: "project.zip", file: new Blob([zipSync(entries)]) }];

test("extract text in directory order and skip unsafe, binary and hidden paths", async () => {
    const batch = await review(
        zip({
            "src/lib/main.cpp": strToU8("hello 🌍"),
            "../outside": strToU8("ignored"),
            "src/.env": strToU8("ignored"),
            "node_modules/pkg/index.js": strToU8("ignored"),
            "file.bin": new Uint8Array([0, 1, 2]),
            "empty/": new Uint8Array(),
        }),
    );
    assert.deepEqual(
        batch.rows.map((row) => row.path),
        ["src", "src/lib", "src/lib/main.cpp", "empty"],
    );
    assert.equal(batch.rows[2].content, "hello 🌍");
    assert.equal(batch.skipped, 4);
});
test("ZIP bounds and collisions fail before writing", async () => {
    await assert.rejects(review(zip({ "big.js": new Uint8Array(65537) })), /64 KB/);
    await assert.rejects(
        review(zip({ "main.js": strToU8("a"), "Main.js": strToU8("b") })),
        /Conflicting/,
    );
    const { rows } = await review(
        zip({ "folder/main.js": strToU8("new"), "existing.js": strToU8("b") }),
    );
    const fs = { entries: [{ _id: "1", name: "existing.js", kind: "file" }] };
    await assert.rejects(importRows(fs, rows, null), /Already exists/);
});
