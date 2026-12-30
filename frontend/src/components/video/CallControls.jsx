import { useContext } from "react";
import { Mic, MicOff, Video, VideoOff, MonitorUp, MonitorOff, Hand, PhoneOff } from "lucide-react";
import VideoCallContext from "../../context/VideoCallContext";
import { Tool } from "../workspace/Tools";

export default function CallControls() {
    const { me, toggle, leave, busy } = useContext(VideoCallContext);
    if (!me) return null;
    return (
        <div className="rtc-controls" style={{ flexWrap: "wrap" }}>
            <Tool
                label={me.raised ? "Lower hand" : "Raise hand"}
                icon={Hand}
                active={!!me.raised}
                disabled={busy}
                onClick={() => toggle("hand")}
            />
            <Tool
                label={me.microphone ? "Mute microphone" : "Unmute microphone"}
                icon={me.microphone ? Mic : MicOff}
                disabled={busy}
                active={!me.microphone}
                onClick={() => toggle("microphone")}
            />
            <Tool
                label={me.camera ? "Turn camera off" : "Turn camera on"}
                icon={me.camera ? Video : VideoOff}
                disabled={busy}
                active={!me.camera}
                onClick={() => toggle("camera")}
            />
            <Tool
                label={me.sharing ? "Stop sharing" : "Share screen"}
                icon={me.sharing ? MonitorOff : MonitorUp}
                disabled={busy}
                active={me.sharing}
                onClick={() => toggle("share")}
            />
            <Tool
                label="Leave call"
                icon={PhoneOff}
                onClick={leave}
                style={{ background: "#ae3755", color: "white" }}
            />
        </div>
    );
}
