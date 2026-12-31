import { useEffect, useRef, useState } from "react";
import { formatRun } from "./useStudio";

export const names = {
    c: "C",
    cpp: "C++",
    java: "Java",
    python: "Python",
    javascript: "JavaScript",
};
const bytes = (s) => new TextEncoder().encode(s).length;
export default function useExecution(studio, active, editor, disabled, setTab) {
    const { call, info, setResult, saveRun, room } = studio;
    const [request, prompt] = useState(null);
    const [progress, status] = useState("");
    const [results, setResults] = useState([]);
    const [override, select] = useState({});
    const [catalog, available] = useState(null);
    const [failure, fail] = useState("");
    const current = useRef(null);
    const host = info.providers?.runner;
    const language = override[active?._id] || active?.language || "";
    function choose(key) {
        select((old) => ({ ...old, [active._id]: key }));
    }
    useEffect(() => {
        let live = true;
        if (host)
            call("/runs/languages")
                .then((data) => {
                    if (live) available(data);
                })
                .catch((e) => {
                    if (live) fail(e.message);
                });
        return () => {
            live = false;
        };
    }, [host, call]);
    useEffect(() => () => current.current?.abort(), [room]);
    function clear() {
        setResults([]);
        setResult("");
        fail("");
    }
    function start(cases) {
        if (current.current || request) return;
        setTab("Output");
        clear();
        if (disabled || !active || active.local)
            return fail("Open a synchronized, editable room file to run code.");
        if (!host) return fail("Start the backend with npm run start:wandbox or configure Judge0.");
        if (!Object.hasOwn(names, language)) return fail("Choose an execution language first.");
        if (catalog && !catalog[language])
            return fail("This language is unavailable on the configured execution service.");
        const source = editor.current?.getValue();
        if (!source?.trim() || bytes(source) > 65536)
            return fail("Provide a nonempty source file up to 64 KiB.");
        if (cases.some((c) => bytes(c.input) > 8192 || bytes(c.expected || "") > 8192))
            return fail("Each input and expected output must be at most 8 KiB.");
        prompt({ name: active.name, language, source, cases, host });
    }
    function cancel() {
        current.current?.abort();
    }
    async function execute(shared, cases) {
        if (!request || current.current || disabled) return;
        const { name, language, source } = request;
        const controller = new AbortController();
        current.current = controller;
        prompt(null);
        const completed = [];
        try {
            for (const [i, c] of cases.entries()) {
                if (controller.signal.aborted) break;
                status(c.id ? "Running case " + (i + 1) + " of " + cases.length : "Running…");
                const record = await call(
                    "/runs",
                    { language, name, source, input: c.input, expected: c.expected, shared },
                    "post",
                    controller.signal,
                );
                if (controller.signal.aborted) break;
                saveRun(record);
                completed.push({ ...record, test: c });
                setResults([...completed]);
                setResult(completed.map(formatRun).join("\n\n"));
            }
        } catch (error) {
            if (!controller.signal.aborted) fail(error.message);
        } finally {
            if (controller.signal.aborted)
                fail(
                    "Stopped waiting. Submitted jobs may still finish on the provider. Remaining cases were skipped.",
                );
            current.current = null;
            status("");
            if (!controller.signal.aborted) setTab("Output");
        }
    }
    return {
        request,
        prompt,
        progress,
        results,
        catalog,
        language,
        choose,
        start,
        cancel,
        clear,
        execute,
        failure,
    };
}
