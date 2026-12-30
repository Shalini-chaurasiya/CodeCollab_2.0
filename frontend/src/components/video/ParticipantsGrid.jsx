import { useContext, useState } from "react";
import VideoCallContext from "../../context/VideoCallContext";
import ScreenSharePreview from "./ScreenSharePreview";
import VideoTile from "./VideoTile";

export default function ParticipantsGrid() {
    const { call } = useContext(VideoCallContext);
    const [focus, setFocus] = useState(null);
    const selected =
        call.participants.find((p) => p.peer === focus) ||
        (focus !== "grid" && call.participants.find((p) => p.sharing));
    return (
        <div className="rtc-grid">
            {selected && (
                <button className="rtc-link" onClick={() => setFocus("grid")}>
                    Grid view
                </button>
            )}
            {call.participants.map((member) => {
                const large = member === selected;
                const select = () => setFocus(large ? "grid" : member.peer);
                return large && member.sharing ? (
                    <ScreenSharePreview key={member.peer} member={member} focus={select} />
                ) : (
                    <VideoTile key={member.peer} member={member} focus={select} large={large} />
                );
            })}
        </div>
    );
}
