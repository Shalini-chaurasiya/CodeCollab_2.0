import { useEffect, useState, useCallback } from "react";
import api from "../../services/api";

export default function useStudio(room, socket, user, enabled) {
    const path = "/rooms/" + room + "/studio";
    const [info, setInfo] = useState({});
    const [versions, setVersions] = useState({});
    const [runs, history] = useState([]);
    const [result, setResult] = useState("");
    const [busy, setBusy] = useState(false);
    const [request, prompt] = useState(null);
    const call = useCallback(
        async (url, body, method = body ? "post" : "get") => {
            try {
                return (await api({ url: path + url, method, data: body })).data;
            } catch (e) {
                throw Error(e.response?.data?.message || "Request failed. Check your connection.", {
                    cause: e,
                });
            }
        },
        [path],
    );
    useEffect(() => {
        if (!enabled) return;
        let alive = true;
        function refresh(event) {
            if (event && event.roomId !== room) return;
            const topic = event?.topic;
            if (!topic || topic === "members")
                call("")
                    .then((d) => {
                        if (alive) setInfo(d);
                    })
                    .catch(() => {});
            if (!topic || topic === "runs")
                call("/runs")
                    .then((d) => {
                        if (alive) history(d);
                    })
                    .catch(() => {});
            if (topic) setVersions((old) => ({ ...old, [topic]: (old[topic] || 0) + 1 }));
        }
        refresh();
        socket?.on("studio:changed", refresh);
        return () => {
            alive = false;
            socket?.off("studio:changed", refresh);
        };
    }, [room, call, enabled, socket]);
    function prepare(file, cases) {
        if (busy) return;
        if (!enabled || !info.providers?.runner)
            return setResult(
                "Execution is disabled. Configure JUDGE0_URL on the backend to connect an isolated runner.",
            );
        if (!file || file.local) return setResult("Open a shared source file first.");
        if (!["c", "cpp", "java", "python", "javascript"].includes(file.language))
            return setResult("Select C, C++, Java, Python or JavaScript.");
        prompt({ name: file.name, language: file.language, source: file.content, cases });
    }
    async function execute(shared) {
        const { cases, ...file } = request;
        prompt(null);
        setBusy(true);
        setResult("Running…");
        let output = "";
        try {
            for (const c of cases) {
                const record = await call("/runs", { ...file, ...c, shared });
                history((old) => [record, ...old.filter((r) => r._id !== record._id)].slice(0, 25));
                output += formatRun(record) + "\n";
                setResult(output);
            }
        } catch (e) {
            setResult(output + e.message);
        } finally {
            setBusy(false);
        }
    }
    return {
        room,
        info,
        call,
        versions,
        runs,
        user,
        socket,
        busy,
        result,
        setResult,
        prepare,
        request,
        prompt,
        execute,
    };
}
export function formatRun({ data: d, createdAt }) {
    return [
        d.name + " · " + d.status + (d.passed == null ? "" : d.passed ? " · Passed" : " · Failed"),
        d.author +
            " · " +
            new Date(createdAt).toLocaleString() +
            " · " +
            (d.time ?? "–") +
            " s · " +
            (d.memory ?? "–") +
            " KB",
        d.output,
        d.error,
    ]
        .filter(Boolean)
        .join("\n");
}
