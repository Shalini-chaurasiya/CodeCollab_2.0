import { useContext } from "react";
import { motion as Motion } from "framer-motion";
import VideoCallContext from "../../context/VideoCallContext";

export default function IncomingCallModal() {
    const { call, incoming, decline, join } = useContext(VideoCallContext);
    if (!call || !incoming) return null;
    return (
        <Motion.div
            role="dialog"
            aria-label="Incoming call"
            className="rtc-incoming"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <strong>
                {call.participants[0].name} started a {call.mode} call
            </strong>
            <p>Joining uses your microphone{call.mode === "video" ? " and camera" : ""}.</p>
            <button className="rtc-primary" onClick={() => join(call.mode, true)}>
                Accept
            </button>
            {call.mode === "video" && (
                <button onClick={() => join("voice", true)}>Audio only</button>
            )}
            <button onClick={decline}>Decline</button>
        </Motion.div>
    );
}
