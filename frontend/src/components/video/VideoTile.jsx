import { useContext, useEffect, useRef } from "react";
import { MicOff, MonitorUp, VideoOff } from "lucide-react";
import VideoCallContext from "../../context/VideoCallContext";

export default function VideoTile({ member, focus, large }) {
    const { media, local } = useContext(VideoCallContext);
    const entry = media?.[member.peer];
    const stream = entry?.stream;
    const tile = useRef(null);
    useEffect(() => {
        const element = tile.current;
        if (!stream?.getAudioTracks().length || !member.microphone || !window.AudioContext) return;
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        ctx.createMediaStreamSource(stream).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        const interval = setInterval(() => {
            analyser.getFloatTimeDomainData(samples);
            element.style.boxShadow =
                samples.reduce((sum, n) => sum + n * n, 0) / samples.length > 0.0005
                    ? "0 0 0 2px #39d994"
                    : "";
        }, 150);
        return () => {
            clearInterval(interval);
            element.style.boxShadow = "";
            void ctx.close();
        };
    }, [stream, member.microphone]);
    const video = useRef(null);
    const visible = !!stream && (member.camera || member.sharing);
    useEffect(() => {
        const el = video.current;
        if (!el || !visible) return;
        el.srcObject = stream;
        return () => {
            el.srcObject = null;
        };
    }, [stream, visible]);
    return (
        <button
            ref={tile}
            className={"rtc-tile" + (large ? " large" : "")}
            onClick={focus}
            aria-label={"Focus " + member.name}
        >
            {visible ? (
                <video
                    muted
                    playsInline
                    autoPlay
                    ref={video}
                    className={member.sharing ? "contain" : ""}
                />
            ) : member.avatar ? (
                <img src={member.avatar} alt="" referrerPolicy="no-referrer" />
            ) : (
                <span className="rtc-avatar">{member.name.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="rtc-status">{entry?.status || "Connecting"}</span>
            <span className="rtc-label">
                <span className="truncate">
                    {member.raised ? "✋ " : ""}
                    {member.name}
                    {entry?.rtt != null && " · " + entry.rtt + " ms"}
                    {local === member.peer ? " (you)" : ""}
                </span>
                {member.sharing ? (
                    <MonitorUp size={14} />
                ) : (
                    !member.camera && <VideoOff size={14} />
                )}
                {!member.microphone && <MicOff size={14} />}
            </span>
        </button>
    );
}
