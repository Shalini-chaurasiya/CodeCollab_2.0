import {
    ArrowLeft,
    Code2,
    Save,
    Play,
    Settings2,
    UserPlus,
    Users,
    Video,
    Phone,
    MessageSquare,
    MonitorUp,
    Maximize2,
    Minimize2,
} from "lucide-react";
import { Tool } from "./Tools";
import { languages } from "./languages";

export default function WorkspaceNavbar({
    unread,
    room,
    presence,
    onBack,
    fullscreen,
    onToggleFullscreen,
    fs,
    show,
    panel,
    modal,
    run,
}) {
    const count = presence?.members?.length ?? room.participantCount ?? room.participants?.length;
    return (
        <header className="bar">
            <Tool label="Back to room" icon={ArrowLeft} onClick={onBack} />
            <span className="brand">
                <Code2 size={22} />
                Code<span>Collab</span>
            </span>
            <strong className="truncate" title={room.name}>
                {room.name}
            </strong>
            <span className="quiet">{languages[room.language]?.label || room.language}</span>
            <span className="room-state">
                {fs.preview ? "Preview" : fs.locked ? presence.status : room.status}
            </span>
            <div className="actions">
                <Tool
                    icon={Save}
                    label={
                        fs.active?.local
                            ? "Download local copy"
                            : fs.preview
                              ? "Save in memory"
                              : "Save (Ctrl+S)"
                    }
                    disabled={fs.locked || fs.busy || !fs.active}
                    onClick={() => fs.save()}
                >
                    <span>{fs.active?.local ? "Download" : "Save"}</span>
                </Tool>
                <Tool icon={Play} label="Run code" onClick={run}>
                    <span>Run</span>
                </Tool>
                <Tool
                    icon={UserPlus}
                    label={room.roomCode ? "Invite collaborators" : "Only the host can invite"}
                    disabled={fs.locked || !room.roomCode}
                    onClick={() => modal("Invite")}
                />
                <Tool
                    icon={Users}
                    label="Participants"
                    active={panel === "Participants"}
                    onClick={() => show("Participants")}
                >
                    {!fs.preview &&
                        count != null &&
                        (presence?.count != null ? presence.count + "/" + count : count)}
                </Tool>
                <Tool
                    icon={Video}
                    label={room.videoEnabled === false ? "Video disabled by host" : "Video call"}
                    disabled={fs.locked || room.videoEnabled === false}
                    active={panel === "Video"}
                    onClick={() => show("Video")}
                />
                <Tool
                    icon={Phone}
                    disabled={fs.locked}
                    label="Voice call"
                    active={panel === "Voice"}
                    onClick={() => show("Voice")}
                />
                <Tool
                    icon={MonitorUp}
                    disabled={fs.locked}
                    label="Screen sharing"
                    onClick={() => show("Share")}
                />
                <Tool
                    icon={MessageSquare}
                    disabled={fs.preview || (fs.locked && presence?.status !== "Room ended")}
                    label="Chat"
                    active={panel === "Chat"}
                    onClick={() => show("Chat")}
                >
                    {unread > 0 && <span className="chat-count">{unread}</span>}
                </Tool>
                <Tool icon={Settings2} label="Editor settings" onClick={() => modal("Settings")} />
                <Tool
                    icon={fullscreen ? Minimize2 : Maximize2}
                    label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                    onClick={onToggleFullscreen}
                />
            </div>
        </header>
    );
}
