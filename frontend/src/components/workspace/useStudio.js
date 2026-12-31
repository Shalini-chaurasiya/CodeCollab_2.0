import { useEffect, useState, useCallback } from "react";
import api from "../../services/api";
import { outcome } from "./executionPlan";

export default function useStudio(room, socket, user, enabled) {
    const path = "/rooms/" + room + "/studio";
    const [info, setInfo] = useState({});
    const [versions, setVersions] = useState({});
    const [runs, history] = useState([]);
    const [result, setResult] = useState("");

    const call = useCallback(
        async (url, body, method = body ? "post" : "get", signal) => {
            try {
                return (await api({ url: path + url, method, data: body, signal })).data;
            } catch (e) {
                throw Error(
                    (e.response?.status === 429
                        ? "Request limit reached. Retry in one minute."
                        : e.response?.data?.message) || "Request failed. Check your connection.",
                    {
                        cause: e,
                    },
                );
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

    function saveRun(row) {
        history((old) => [row, ...old.filter((r) => r._id !== row._id)].slice(0, 25));
    }
    return { room, info, call, versions, runs, user, socket, result, setResult, saveRun };
}
export function formatRun({ data: d, createdAt }) {
    return [
        d.name + " · " + outcome(d),
        d.author +
            " · " +
            new Date(createdAt).toLocaleString() +
            " · " +
            (d.time ?? "–") +
            " s · " +
            (d.memory ?? "–") +
            " KB",
        d.output,
        d.compileOutput,
        d.stderr,
        d.runtimeError,
        d.error,
    ]
        .filter(Boolean)
        .join("\n");
}
