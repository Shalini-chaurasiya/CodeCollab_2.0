import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { execute, discover, endpoint, validateJob } from "../services/executionService.js";

const enc = (value) => Buffer.from(value).toString("base64");

test("execution bounds and provider configuration fail closed", async () => {
    for (const url of ["http://untrusted.invalid", "https://user:pw@invalid", "bad"]) {
        process.env.JUDGE0_URL = url;
        assert.throws(endpoint, { publicStatus: 503 });
    }
    delete process.env.JUDGE0_URL;
    await assert.rejects(execute("c", "x"), { publicStatus: 503 });
    for (const data of [
        { source: " " },
        { language: "shell" },
        { source: "π".repeat(32769) },
        { expected: "x".repeat(8193) },
        { input: "x".repeat(8193) },
    ])
        assert.throws(() => validateJob({ language: "java", source: "class Main {}", ...data }), {
            publicStatus: 400,
        });
});

test("Judge0 HTTP contract with a disposable provider fixture", async (t) => {
    let outcome,
        requested = 0,
        body,
        fail = false;
    const fake = createServer(async (req, res) => {
        assert.equal(req.headers["x-auth-token"], "test-credential");
        if (req.url === "/languages") {
            requested++;
            return res.end(
                JSON.stringify(
                    [
                        "C (GCC)",
                        "C++ (GCC)",
                        "Java (JDK)",
                        "JavaScript (Node.js)",
                        "Python (3.13)",
                        "Python (2.7)",
                        "C#",
                    ].map((name, i) => ({ id: i + 200, name })),
                ),
            );
        }
        if (fail) {
            res.writeHead(503);
            return res.end("private provider error");
        }
        if (req.method === "POST") {
            let str = "";
            for await (const chunk of req) str += chunk;
            body = JSON.parse(str);
            return res.end(JSON.stringify({ token: "test-token" }));
        }
        res.end(JSON.stringify(outcome));
    });
    fake.listen(0, "127.0.0.1");
    await once(fake, "listening");
    t.after(() => {
        fake.closeAllConnections();
        fake.close();
    });
    process.env.JUDGE0_URL = "http://127.0.0.1:" + fake.address().port;
    process.env.JUDGE0_TOKEN = "test-credential";
    delete process.env.JUDGE0_RAPIDAPI_KEY;
    const langs = await discover();
    assert.deepEqual(
        Object.values(langs).map((v) => v.id),
        [200, 201, 202, 203, 204],
    );
    await t.test(
        "accepted and wrong-answer cases use discovered IDs and isolated settings",
        async () => {
            outcome = {
                status: { id: 3, description: "Accepted" },
                stdout: enc("5\n"),
                time: "0.02",
                memory: 200,
            };
            for (const [key, l] of Object.entries(langs)) {
                const row = await execute(key, "test snippet", "2 3", "5");
                assert.equal(row.passed, true);
                assert.equal(body.language_id, l.id);
                assert.equal(body.stdin, enc("2 3"));
                assert.equal(body.source_code, enc("test snippet"));
                assert.equal(body.enable_network, false);
                assert.equal(body.cpu_time_limit, 3);
                assert.equal(body.memory_limit, 131072);
                assert.equal(body.wall_time_limit, 6);
                assert.equal(body.max_file_size, 128);
                assert.equal(body.number_of_runs, 1);
                assert.equal(body.max_processes_and_or_threads, 32);
            }
            assert.equal((await execute("cpp", "snippet", "", "6")).passed, false);
            assert.equal(requested, 1);
        },
    );
    await t.test(
        "compiler diagnostics, runtime failure and loop timeout remain distinct",
        async () => {
            outcome = {
                status: { id: 6, description: "Compilation Error" },
                compile_output: enc("syntax error"),
                stderr: enc("other"),
            };
            const compile = await execute("cpp", "int main(");
            assert.equal(compile.compileOutput, "syntax error");
            assert.equal(compile.stderr, "other");
            outcome = {
                status: { id: 11, description: "Runtime Error" },
                stderr: enc("boom"),
                exit_code: 1,
            };
            assert.equal(
                (await execute("javascript", "throw Error()")).runtimeError,
                "Runtime Error",
            );
            outcome = { status: { id: 5, description: "Time Limit Exceeded" } };
            assert.equal((await execute("python", "while True: pass", "", "")).passed, false);
        },
    );
    await t.test(
        "queue cancellation, malformed responses and upstream failure never report success",
        async () => {
            outcome = { status: { id: 2, description: "Processing" } };
            await assert.rejects(execute("c", "test", "", null, AbortSignal.timeout(100)), {
                publicStatus: 504,
            });
            outcome = { status: { id: 13, description: "Internal Error" } };
            await assert.rejects(execute("c", "test"), { publicStatus: 502 });
            outcome = {};
            await assert.rejects(execute("c", "test"), { publicStatus: 502 });
            fail = true;
            await assert.rejects(
                execute("c", "test"),
                (e) => e.publicStatus === 502 && !e.message.includes("private"),
            );
        },
    );
});
