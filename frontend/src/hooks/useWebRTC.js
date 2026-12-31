import { useEffect, useRef, useState } from "react";
import { callSession } from "../services/webrtcService";

export default function useWebRTC(socket, roomId, userId, show, media) {
    const session = useRef(null);
    const [snapshot, update] = useState(null);
    useEffect(() => {
        if (!socket || !roomId) return;
        const client = callSession(socket, roomId, userId, (state) => update({ socket, state }));
        session.current = client;
        return () => {
            session.current = null;
            client.dispose();
        };
    }, [socket, roomId, userId]);
    const state = socket && snapshot?.socket === socket ? snapshot.state : {};
    const me = state.call?.participants.find((p) => p.peer === state.local);
    return {
        ...state,
        me,
        enabled: !!socket,
        host: state.call?.host === userId,
        otherTab: !me && state.call?.participants.some((p) => p.id === userId),
        join(mode, accept) {
            if (accept) show("Video");
            session.current?.join(mode, accept,media);
        },
        toggle: (kind) => session.current?.toggle(kind),
        leave: () => session.current?.leave(),
        decline: () => session.current?.decline(),
        end: () => session.current?.end(),
    };
}
