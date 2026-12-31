import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import useSocket from "./useSocket";

export function useAccount(path = "") {
    const [value, set] = useState(null);
    const [feedback, say] = useState("");
    const [busy, wait] = useState(false);
    const [version, reload] = useState(0);
    const { setUser } = useAuth();
    const { socket } = useSocket();
    useEffect(() => {
        let active = true;
        const load = () =>
            api
                .get("/account" + path)
                .then(({ data }) => {
                    if (active) set({ path, data });
                })
                .catch(() => {
                    if (active) set({ path, error: true });
                });
        load();
        if (path === "/stats") {
            const update = () => reload((v) => v + 1);
            socket?.on("inbox:changed", update);
            socket?.on("activity:changed", update);
            socket?.on("connect", update);
            return () => {
                active = false;
                for (const e of ["connect", "inbox:changed", "activity:changed"])
                    socket?.off(e, update);
            };
        }
        return () => {
            active = false;
        };
    }, [path, version, socket]);
    async function save(endpoint, body, method = "patch", success = "Saved.") {
        if (busy) return;
        wait(true);
        say("");
        try {
            const { data } = await api({
                method,
                url: "/account" + endpoint,
                data: body,
                headers: body instanceof File ? { "Content-Type": body.type } : {},
            });
            if (data.profile) {
                set({ path, data });
                setUser((user) => ({
                    ...user,
                    name: data.profile.name,
                    developerRole: data.profile.role,
                    avatar: data.profile.avatar,
                    bio: data.profile.bio,
                    email: data.email,
                }));
            }
            say(success);
            return data;
        } catch (e) {
            say(e.response?.data?.message || "Request failed. Please retry.");
        } finally {
            wait(false);
        }
    }
    return {
        ...(value?.path === path ? value : {}),
        busy,
        feedback,
        save,
        retry: () => reload((v) => v + 1),
    };
}
