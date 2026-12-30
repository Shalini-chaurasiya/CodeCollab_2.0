import { useState } from "react";
import { motion as Motion } from "framer-motion";
import {
    X,
    Video,
    Mic,
    MonitorUp,
    PhoneOff,
    ChevronDown,
    ChevronUp,
    UserRound,
} from "lucide-react";
import { Tool } from "./Tools";

export default function ParticipantsPanel({ room, panel, close, preview }) {
    const [mini, minimize] = useState(false);
    const members = preview ? [] : room.members || room.participants || [];
    const host = room.host?._id || room.host;
    return (
        <Motion.aside
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            className="collab"
        >
            <div className="strip">
                <strong>{panel}</strong>
                <Tool label="Close collaboration" icon={X} onClick={close} />
            </div>
            {panel === "Participants" ? (
                <>
                    <p>
                        {preview
                            ? "No room in local preview"
                            : (room.participantCount ?? members.length) +
                              " members · Last fetched on entry"}
                    </p>
                    {members.map((m) => (
                        <div className="member" key={m._id || m}>
                            <UserRound size={16} />
                            {m.name || String(m._id || m).slice(-8)}
                            {(m._id || m) === host ? " · Host" : ""}
                        </div>
                    ))}
                </>
            ) : panel === "Chat" ? (
                <div className="stack">
                    <p>Room chat is coming soon.</p>
                    <input disabled placeholder="Messaging unavailable" />
                </div>
            ) : (
                <div className="stack">
                    <div className="strip">
                        <strong>Call preview</strong>
                        <Tool
                            label={mini ? "Expand call" : "Minimize call"}
                            icon={mini ? ChevronDown : ChevronUp}
                            onClick={() => minimize(!mini)}
                        />
                    </div>
                    {!mini && (
                        <>
                            <div className="call-placeholder">
                                {panel === "Share" ? (
                                    <MonitorUp />
                                ) : panel === "Video" ? (
                                    <Video />
                                ) : (
                                    <Mic />
                                )}
                                {panel === "Share" ? "Screen sharing" : panel + " call"} unavailable
                            </div>
                            <button disabled>
                                Start{" "}
                                {panel === "Share" ? "sharing" : panel.toLowerCase() + " call"}
                            </button>
                            <div className="strip">
                                <Tool icon={Mic} disabled label="Mute or unmute microphone" />
                                <Tool
                                    icon={Video}
                                    disabled
                                    label={
                                        room.videoEnabled === false
                                            ? "Video disabled by host"
                                            : "Toggle camera"
                                    }
                                />
                                <Tool icon={MonitorUp} disabled label="Share screen" />
                                <Tool icon={PhoneOff} disabled label="End call" />
                            </div>
                        </>
                    )}
                    <p>WebRTC integration pending. Camera and microphone access is off.</p>
                </div>
            )}
        </Motion.aside>
    );
}
