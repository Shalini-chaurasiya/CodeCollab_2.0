import { useContext, useEffect, useRef, useState } from "react";
import VideoCallContext from "../../context/VideoCallContext";
import IncomingCallModal from "./IncomingCallModal";
import CallControls from "./CallControls";
import "./video.css";

function Audio({ stream }) {
    const element = useRef(null);
    const [blocked, block] = useState(false);
    useEffect(() => {
        const el = element.current;
        el.srcObject = stream;
        const play = () =>
            el
                .play()
                .then(() => block(false))
                .catch(() => block(true));
        el.onloadedmetadata = play;
        return () => {
            el.onloadedmetadata = null;
            el.srcObject = null;
        };
    }, [stream]);
    return (
        <>
            <audio autoPlay ref={element} />
            {blocked && (
                <button
                    className="rtc-unblock"
                    onClick={() =>
                        element.current
                            .play()
                            .then(() => block(false))
                            .catch(() => {})
                    }
                >
                    Enable call audio
                </button>
            )}
        </>
    );
}

export default function CallAudio({ minimized, restore }) {
    const { me, media, local } = useContext(VideoCallContext);
    return (
        <>
            <IncomingCallModal />
            {me &&
                Object.entries(media).map(
                    ([id, entry]) => id !== local && <Audio key={id} stream={entry.stream} />,
                )}
            {me && minimized && (
                <div className="rtc-mini">
                    <button onClick={restore}>
                        {me.sharing ? "Sharing screen" : "Return to call"}
                    </button>
                    <CallControls />
                </div>
            )}
        </>
    );
}
