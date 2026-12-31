import test from "node:test";
import assert from "node:assert/strict";
import { execute } from "../services/executionService.js";

test("Wandbox uses only stable compilers and never forwards Judge0 secrets or expected outputs", async (t) => {
    process.env.EXECUTION_PROVIDER = "wandbox";
    process.env.JUDGE0_TOKEN = "fixture";
    process.env.JUDGE0_RAPIDAPI_KEY = "fixture";
    let response = {
        status: "0",
        signal: "",
        program_output: "42\n",
        program_error: "",
        compiler_message: "",
    };
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, options });
        return Response.json(
            url.endsWith("/list.json")
                ? ["cpython-head", "cpython-3.14.1"].map((name) => ({ language: "Python", name }))
                : response,
        );
    });
    const run = () => execute("python", "print(int(input())*7)", "6", "42");
    assert.equal((await run()).passed, true);
    assert.deepEqual(
        calls.map((c) => c.url),
        ["https://wandbox.org/api/list.json", "https://wandbox.org/api/compile.json"],
    );
    for (const { options } of calls)
        assert.deepEqual(options.headers, { "Content-Type": "application/json" });
    assert.deepEqual(JSON.parse(calls[1].options.body), {
        compiler: "cpython-3.14.1",
        code: "print(int(input())*7)",
        stdin: "6",
        save: false,
    });
    response = { ...response, status: "1", program_error: "ValueError" };
    assert.equal((await run()).passed, false);
    response = { ...response, signal: "Timeout" };
    assert.equal((await run()).statusId, 5);
    response = {};
    await assert.rejects(run(), { publicStatus: 502 });
});
