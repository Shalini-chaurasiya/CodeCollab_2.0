import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import useSocket from "./useSocket";

export function useInbox(path = "") {
    const { socket, userId } = useSocket();
    const activity = path.startsWith("/activity");
    const [result, set] = useState(null);
    const [revision, bump] = useState(0);
    const reload = useCallback(() => bump((i) => i + 1), []);
    useEffect(() => {
        if (!userId) return;
        let timer;
        const refresh = () => {
            clearTimeout(timer);
            timer = setTimeout(reload, 120);
        };
        if (activity) socket?.on("activity:changed", refresh);
        socket?.on("inbox:changed", refresh);
        socket?.on("connect", refresh);
        window.addEventListener("focus", refresh);
        const poll = setInterval(() => {
            if (!document.hidden) refresh();
        }, 60000);
        return () => {
            clearInterval(poll);
            clearTimeout(timer);
            if (activity) socket?.off("activity:changed", refresh);
            socket?.off("inbox:changed", refresh);
            socket?.off("connect", refresh);
            window.removeEventListener("focus", refresh);
        };
    }, [socket, userId, reload, activity]);
    useEffect(() => {
        if (!userId) return;
        let live = true;
        api.get("/notifications" + path)
            .then(({ data }) => {
                if (live) set({ data, path, userId });
            })
            .catch(() => {
                if (live) set({ error: "Unable to load updates.", path, userId });
            });
        return () => {
            live = false;
        };
    }, [path, revision, userId]);
    const current = result?.path === path && result.userId === userId ? result : null;
    function previewSetting(key, value) {
        set((old) =>
            old?.data
                ? {
                      ...old,
                      data: { ...old.data, settings: { ...old.data.settings, [key]: value } },
                  }
                : old,
        );
    }
    return { data: current?.data, error: current?.error, reload, previewSetting };
}
export function useAction(reload) {
    const [busy, wait] = useState(false);
    const [message, say] = useState("");
    async function run(method, path, body, success) {
        if (busy) return;
        wait(true);
        say("");
        try {
            const response = await api({ url: "/notifications" + path, method, data: body });
            success?.(response.data);
        } catch (e) {
            say(e.response?.data?.message || "Unable to complete action. Try again.");
        } finally {
            wait(false);
            reload();
        }
    }
    return { run, busy, message, say };
}
