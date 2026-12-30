import { MonitorUp } from "lucide-react";
import VideoTile from "./VideoTile";
export default function ScreenSharePreview({ member, focus }) {
    return (
        <div className="rtc-screen">
            <p>
                <MonitorUp size={15} /> {member.name} is sharing
            </p>
            <VideoTile member={member} focus={focus} large />
        </div>
    );
}
