import { useState } from "react";
import { motion as Motion } from "framer-motion";
import { X, Video, Mic, MonitorUp, PhoneOff, ChevronDown, ChevronUp } from "lucide-react";
import { Tool } from "./Tools";

export default function ParticipantsPanel({ room, panel, close, preview, presence }) {
    const [mini, minimize] = useState(false);
    const members = preview ? [] : (presence?.members ?? (room.members || room.participants || []));
    const online = new Set(presence?.online?.map((m) => m.id));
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
                            : (presence?.count == null
                                  ? "Presence unavailable"
                                  : presence.count + " online") +
                              " / " +
                              members.length +
                              (members.length === 1 ? " member" : " members")}
                    </p>
                    {members.map((member) => {
                        const id = member.id || member._id || member;
                        const name = member.name || "Member";
                        const initials = name
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase();
                        const status =
                            presence?.count == null
                                ? "Unknown"
                                : online.has(id)
                                  ? "Online"
                                  : "Offline";
                        return (
                            <div className="member" key={id}>
                                <span className="member-icon" data-status={status}>
                                    {initials}
                                </span>
                                <div className="min-w-0">
                                    <div className="truncate" title={name}>
                                        {name}
                                        {id === presence?.userId ? " (you)" : ""}
                                    </div>
                                    <small>
                                        {id === host ? "Host / " : ""}
                                        {status}
                                    </small>
                                </div>
                            </div>
                        );
                    })}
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
