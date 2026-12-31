import { check } from "./providerValidation.js";

export const wandboxURL = "https://wandbox.org/api";
const languages = {
    c: ["C", /^gcc-[\d.]+-c$/],
    cpp: ["C++", /^gcc-[\d.]+$/],
    python: ["Python", /^cpython-3\.[\d.]+$/],
    javascript: ["JavaScript", /^nodejs-[\d.]+$/],
    java: ["Java", /^openjdk-jdk-[\d.+]+$/],
};

export function wandboxCatalog(rows) {
    check(Array.isArray(rows), "Invalid Wandbox catalog", 502);
    const catalog = {};
    for (const [key, [language, pattern]] of Object.entries(languages)) {
        const compiler = rows.find(
            (row) =>
                row?.language === language &&
                typeof row.name === "string" &&
                pattern.test(row.name),
        );
        if (compiler) catalog[key] = { id: compiler.name, name: compiler.name };
    }
    check(Object.keys(catalog).length, "No supported Wandbox compilers", 503);
    return catalog;
}

// Limit pressure on the shared service across rooms on this backend.
let running = 0;
export async function runWandbox(lang, source, input, expected, signal, submit, clip) {
    check(running < 2, "Wandbox busy. Try again later.", 429);
    running++;
    let data;
    try {
        check(!signal.aborted, "Execution stopped", 504);
        // Wandbox compiles prog.java and launches Main. Keep offsets and line numbers intact.
        const code = lang.id.startsWith("openjdk-")
            ? source.replace(
                  /^(\s*(?:(?:import\s+[^;]+;|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*)public(?=\s+class\s+Main\b)/,
                  "$1      ",
              )
            : source;
        data = await submit({ compiler: lang.id, code, stdin: input, save: false });
    } finally {
        running--;
    }
    check(
        data &&
            ["compiler_message", "program_output", "program_error", "signal", "status"].every(
                (key) => typeof data[key] === "string",
            ) &&
            (data.signal || /^\d+$/.test(data.status)),
        "Invalid Wandbox result",
        502,
    );
    const { compiler_message: compile, program_output: output, program_error: stderr } = data;
    check(
        !/ERROR \(catatonit:|failed to exec pid1/i.test(stderr + compile),
        "Wandbox runtime unavailable",
        502,
    );
    const ok = !data.signal && data.status === "0";
    const timedOut = /timeout|time limit/i.test(data.signal);
    const compiledError =
        !ok && !data.signal && compile && !output && !stderr && /error:|fatal error/i.test(compile);
    const statusId = ok ? 3 : timedOut ? 5 : compiledError ? 6 : 11;
    const status = {
        3: "Accepted",
        5: "Time Limit Exceeded",
        6: "Compilation Error",
        11: "Runtime Error",
    }[statusId];
    return {
        status,
        statusId,
        languageName: lang.name,
        time: null,
        memory: null,
        exitCode: data.signal ? null : Number(data.status),
        output: clip(output),
        stderr: clip(stderr),
        compileOutput: clip(compile),
        runtimeError: statusId === 11 ? clip(data.signal || "Exit code " + data.status) : "",
        truncated: [output, stderr, compile].some((s) => Buffer.byteLength(s) > 16384),
        passed:
            expected == null
                ? null
                : ok &&
                  output.replaceAll("\r\n", "\n").trimEnd() ===
                      expected.replaceAll("\r\n", "\n").trimEnd(),
    };
}
