import { setTimeout as delay } from "node:timers/promises";
import { check, text } from "./providerValidation.js";

import { wandboxCatalog, runWandbox, wandboxURL } from "./wandbox.js";
const matchers = {
    cpp: /^C\+\+(?:\s|$)/i,
    c: /^C(?:\s|$)/i,
    java: /^Java(?:\s|$)/i,
    python: /^Python(?:\s|$)/i,
    javascript: /^JavaScript(?:\s|$)/i,
};
let cache;
export function endpoint() {
    const provider = process.env.EXECUTION_PROVIDER?.trim() || "judge0";
    if (provider === "wandbox") return wandboxURL;
    check(provider === "judge0", "Unknown execution provider", 503);
    const value = process.env.JUDGE0_URL?.trim();
    if (!value) return null;
    let url;
    try {
        url = new URL(value);
    } catch {
        check(false, "Invalid Judge0 configuration", 503);
    }
    check(
        !url.username &&
            !url.password &&
            !url.search &&
            !url.hash &&
            (url.protocol === "https:" ||
                (url.protocol === "http:" &&
                    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))),
        "Judge0 requires a trusted HTTPS endpoint",
        503,
    );
    check(url.hostname !== "wandbox.org", "Select the Wandbox provider explicitly", 503);
    return url.href.replace(/\/$/, "");
}
export function runnerHost() {
    try {
        const url = endpoint();
        return url ? new URL(url).host : null;
    } catch {
        return null;
    }
}
function headers(base) {
    const result = { "Content-Type": "application/json" };
    if (process.env.JUDGE0_TOKEN) result["X-Auth-Token"] = process.env.JUDGE0_TOKEN;
    if (process.env.JUDGE0_RAPIDAPI_KEY) {
        const url = new URL(base);
        check(
            url.protocol === "https:" && url.hostname.endsWith(".p.rapidapi.com"),
            "Invalid RapidAPI host",
            503,
        );
        result["X-RapidAPI-Key"] = process.env.JUDGE0_RAPIDAPI_KEY;
        result["X-RapidAPI-Host"] = url.hostname;
    }
    return result;
}
async function json(base, path, signal, body) {
    const wandbox = base === wandboxURL;
    const provider = wandbox ? "Wandbox" : "Judge0";
    try {
        const response = await fetch(base + path, {
            method: body ? "POST" : "GET",
            signal,
            redirect: "error",
            headers: wandbox ? { "Content-Type": "application/json" } : headers(base),
            body: body ? JSON.stringify(body) : undefined,
        });
        if (!response.ok) {
            await response.body?.cancel();
            check(
                false,
                response.status === 429
                    ? provider + " is at capacity. Try later."
                    : provider + " rejected the request (HTTP " + response.status + ").",
                response.status === 429 ? 503 : 502,
            );
        }
        let bytes = 0;
        const parts = [];
        for await (const part of response.body) {
            bytes += part.length;
            check(bytes <= 1048576, provider + " response is too large", 502);
            parts.push(part);
        }
        return JSON.parse(Buffer.concat(parts).toString("utf8"));
    } catch (error) {
        if (signal.aborted) check(false, provider + " request timed out or stopped", 504);
        if (error.publicStatus) throw error;
        check(false, provider + " unavailable or returned an invalid response", 502);
    }
}
function configured() {
    const base = endpoint();
    check(base, "Execution disabled. Configure JUDGE0_URL on the backend.", 503);
    return base;
}
export async function discover() {
    const base = configured();
    if (cache?.base === base && cache.until > Date.now()) return cache.promise;
    const promise = (async () => {
        if (base === wandboxURL)
            return wandboxCatalog(await json(base, "/list.json", AbortSignal.timeout(15000)));
        const rows = await json(base, "/languages", AbortSignal.timeout(5000));
        check(Array.isArray(rows), "Invalid Judge0 language catalog", 502);
        const matches = {};
        for (const row of rows) {
            if (
                !Number.isSafeInteger(row?.id) ||
                row.id < 1 ||
                typeof row.name !== "string" ||
                row.is_archived
            )
                continue;
            const name = row.name.trim().slice(0, 120);
            const key = Object.keys(matchers).find((k) => matchers[k].test(name));
            if (!key || (key === "python" && /Python\s*\(?2\b/i.test(name))) continue;
            if (!matches[key] || row.id > matches[key].id) matches[key] = { id: row.id, name };
        }
        check(Object.keys(matches).length, "No supported languages on Judge0", 503);
        return matches;
    })();
    cache = { base, until: Date.now() + 300000, promise };
    try {
        return await promise;
    } catch (e) {
        if (cache?.promise === promise) cache = null;
        throw e;
    }
}
export function validateJob({ language, source, input = "", expected }) {
    check(
        typeof language === "string" && Object.hasOwn(matchers, language),
        "Unsupported language",
    );
    text(source, 65536);
    text(input, 8192, true);
    if (expected != null) text(expected, 8192, true);
}
function decode(s) {
    if (s == null || s === "") return "";
    check(
        typeof s === "string" && /^[A-Za-z0-9+/\r\n]*={0,2}[\r\n]*$/.test(s),
        "Invalid Judge0 output",
        502,
    );
    return Buffer.from(s, "base64").toString("utf8");
}
const encode = (s) => Buffer.from(s).toString("base64");
const clip = (s) => Buffer.from(s).subarray(0, 16384).toString("utf8");
export async function execute(language, source, input = "", expected, cancel) {
    validateJob({ language, source, input, expected });
    const base = configured();
    const signal = AbortSignal.any([AbortSignal.timeout(25000), ...(cancel ? [cancel] : [])]);
    const lang = (await discover())[language];
    check(lang, "Language unavailable on this provider", 422);
    check(!signal.aborted, "Execution stopped", 504);
    if (base === wandboxURL)
        return runWandbox(
            lang,
            source,
            input,
            expected,
            signal,
            (body) => json(base, "/compile.json", signal, body),
            clip,
        );
    const job = await json(base, "/submissions?base64_encoded=true&wait=false", signal, {
        language_id: lang.id,
        source_code: encode(source),
        stdin: encode(input),
        cpu_time_limit: 3,
        cpu_extra_time: 0.5,
        wall_time_limit: 6,
        memory_limit: 131072,
        max_file_size: 128,
        max_processes_and_or_threads: 32,
        enable_network: false,
        number_of_runs: 1,
        redirect_stderr_to_stdout: false,
    });
    check(
        typeof job?.token === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(job.token),
        "Invalid Judge0 submission",
        502,
    );
    for (let i = 0; i < 25; i++) {
        if (i)
            await delay(i < 5 ? 300 : 800, undefined, { signal }).catch(() =>
                check(false, "Execution timed out or stopped", 504),
            );
        const data = await json(
            base,
            "/submissions/" +
                job.token +
                "?base64_encoded=true&fields=status,stdout,stderr,compile_output,time,memory,exit_code,exit_signal,message",
            signal,
        );
        const id = data?.status?.id;
        check(
            Number.isInteger(id) &&
                id >= 1 &&
                id <= 14 &&
                id !== 13 &&
                typeof data.status.description === "string" &&
                data.status.description.trim(),
            "Judge0 could not process this submission",
            502,
        );
        if (id <= 2) continue;
        const stdout = decode(data.stdout),
            stderr = decode(data.stderr),
            compile = decode(data.compile_output);
        const status = data.status.description.slice(0, 120);
        const runtime = (id >= 7 && id <= 12) || id === 14;
        const output = clip(stdout);
        return {
            status,
            statusId: id,
            output,
            stderr: clip(stderr),
            compileOutput: clip(compile),
            runtimeError: runtime ? clip(decode(data.message) || status) : "",
            exitCode: Number.isInteger(data.exit_code) ? data.exit_code : null,
            truncated: [stdout, stderr, compile].some((s) => Buffer.byteLength(s) > 16384),
            time:
                data.time != null && Number.isFinite(Number(data.time)) ? Number(data.time) : null,
            memory: Number.isFinite(data.memory) ? data.memory : null,
            languageName: lang.name,
            passed:
                expected == null
                    ? null
                    : id === 3 &&
                      stdout.replaceAll("\r\n", "\n").trimEnd() ===
                          expected.replaceAll("\r\n", "\n").trimEnd(),
        };
    }
    check(false, "Judge0 did not finish within the polling limit", 504);
}
