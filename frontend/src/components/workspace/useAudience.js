import { useEffect, useState } from "react";
export function useAudience(studio, page, follow, go) {
    const { socket, room } = studio;
    const [peers, set] = useState({});
    useEffect(() => {
        if (!socket) return;
        const pulse = () => socket.volatile.emit("board:live", { roomId: room, page });
        const timer = setInterval(() => {
            pulse();
            set((old) =>
                Object.fromEntries(Object.entries(old).filter(([, p]) => Date.now() - p.at < 6500)),
            );
        }, 2000);
        function receive(p) {
            if (p.roomId !== room) return;
            set((old) => {
                const next = { ...old };
                if (!p.open) delete next[p.id];
                else next[p.id] = { ...p, at: Date.now() };
                return next;
            });
        }
        socket.on("board:live", receive);
        pulse();
        return () => {
            clearInterval(timer);
            socket.off("board:live", receive);
            socket.volatile.emit("board:live", { roomId: room, page, open: false });
        };
    }, [page, room, socket]);
    const target = peers[follow]?.page;
    useEffect(() => {
        if (target && target !== page) go(target);
    }, [target, page, go]);
    return Object.values(peers);
}
