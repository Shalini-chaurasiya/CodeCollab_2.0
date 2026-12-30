import { useContext, useEffect, useState } from "react";
import { Maximize2, Minimize2, Minus, Video, Mic } from "lucide-react";
import { motion as Motion } from "framer-motion";
import VideoCallContext from "../../context/VideoCallContext";
import ParticipantsGrid from "./ParticipantsGrid";
import CallControls from "./CallControls";
import { Tool } from "../workspace/Tools";

function Devices() {
    const [devices, set] = useState([]);
    const [error, fail] = useState(false);
    return (
        <details
            onToggle={(event) => {
                if (event.currentTarget.open)
                    navigator.mediaDevices
                        ?.enumerateDevices()
                        .then(set)
                        .catch(() => fail(true));
            }}
        >
            <summary>Camera and microphone</summary>
            {error && <p>Device list unavailable</p>}
            {["audioinput", "videoinput"].map((kind) => (
                <label key={kind} style={{ display: "block" }}>
                    {kind === "audioinput" ? "Microphone" : "Camera"}
                    <select
                        style={{ maxWidth: "100%", colorScheme: "dark" }}
                        key={devices.length}
                        defaultValue={sessionStorage.getItem("cc." + kind) || ""}
                        onChange={(e) => sessionStorage.setItem("cc." + kind, e.target.value)}
                    >
                        <option value="">System default</option>
                        {devices
                            .filter((d) => d.kind === kind && d.deviceId)
                            .map((d, i) => (
                                <option key={d.deviceId} value={d.deviceId}>
                                    {d.label || "Device " + (i + 1)}
                                </option>
                            ))}
                    </select>
                </label>
            ))}
            <small>Device names may appear only after granting permission.</small>
            {navigator.mediaDevices?.getSupportedConstraints?.().backgroundBlur ? (
                <label>
                    <input
                        type="checkbox"
                        defaultChecked={sessionStorage.getItem("cc.blur") === "true"}
                        onChange={(e) =>
                            sessionStorage.setItem("cc.blur", String(e.target.checked))
                        }
                    />{" "}
                    Request background blur
                </label>
            ) : (
                <p>Background blur unavailable</p>
            )}
        </details>
    );
}
function Duration({ started }) {
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    const seconds = Math.max(0, Math.floor((now - started) / 1000));
    return (
        <time>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </time>
    );
}
export default function VideoCallPanel({ panel, close }) {
    const { call, enabled, me, join, otherTab, limit, host, end, error, busy } =
        useContext(VideoCallContext);
    const [expanded, expand] = useState(false);
    const full = call?.participants.length >= limit;
    const voice = panel === "Voice";
    const action = call ? "Join" : "Start";
    const videoButton = (
        <button className={!voice ? "rtc-primary" : ""} onClick={() => join("video")}>
            <Video size={16} /> {action} video call
        </button>
    );
    const voiceButton = (
        <button className={voice ? "rtc-primary" : ""} onClick={() => join("voice")}>
            <Mic size={16} /> {action} voice call
        </button>
    );
    return (
        <Motion.aside
            className={"rtc-panel" + (expanded ? " expanded" : "")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
        >
            <div className="strip">
                <strong>{call ? "Room call" : "Calls"}</strong>
                {call && <Duration started={call.started} />}
                <Tool
                    label={expanded ? "Restore panel" : "Expand call"}
                    icon={expanded ? Minimize2 : Maximize2}
                    onClick={() => expand(!expanded)}
                />
                <Tool label="Minimize call" icon={Minus} onClick={close} />
            </div>
            {error && (
                <p className="rtc-error" role="status">
                    {error}
                </p>
            )}
            {me ? (
                <>
                    <ParticipantsGrid />
                    <CallControls />
                </>
            ) : (
                <div className="rtc-lobby">
                    {call && (
                        <strong>
                            {call.participants.map((p) => p.name).join(", ")} ·{" "}
                            {call.participants.length}/{limit}
                        </strong>
                    )}
                    {panel === "Share" && (
                        <p>
                            Join a call, then select Share screen to choose a tab, window or screen.
                        </p>
                    )}
                    {!enabled ? (
                        <p>Waiting for room connection…</p>
                    ) : busy ? (
                        <p>Joining…</p>
                    ) : otherTab ? (
                        <p>You joined this call in another tab.</p>
                    ) : full ? (
                        <p>This call is full.</p>
                    ) : (
                        <>
                            <p>Voice uses your microphone only. Video also uses your camera.</p>
                            <Devices />
                            {voice ? voiceButton : videoButton}
                            {voice ? videoButton : voiceButton}
                        </>
                    )}
                </div>
            )}
            {host && call && (
                <button
                    className="rtc-end"
                    onClick={() => {
                        if (confirm("End the call for everyone?")) end();
                    }}
                >
                    End call for everyone
                </button>
            )}
        </Motion.aside>
    );
}
