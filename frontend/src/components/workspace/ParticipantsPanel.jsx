import { motion as Motion } from "framer-motion";
import { X } from "lucide-react";
import { Tool } from "./Tools";

export default function ParticipantsPanel({
    activity,
    files,
    room,
    panel,
    close,
    preview,
    presence,
}) {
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
                        presence?.count == null ? "Unknown" : online.has(id) ? "Online" : "Offline";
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
                                {activity.rows
                                    .filter((row) => row.userId === id)
                                    .map((row) => {
                                        const file = files.find((f) => f._id === row.fileId);
                                        if (!file) return null;
                                        const watching = activity.following === row.peer;
                                        return (
                                            <div key={row.peer} className="member-file">
                                                <div className="truncate" title={file.name}>
                                                    {file.name}
                                                    {row.line ? " · Ln " + row.line : ""}
                                                </div>
                                                {id !== presence?.userId && (
                                                    <button
                                                        onClick={() =>
                                                            activity.follow(
                                                                watching ? null : row.peer,
                                                            )
                                                        }
                                                    >
                                                        {watching
                                                            ? "Stop following"
                                                            : "Follow cursor"}
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                            </div>
                        </div>
                    );
                })}
            </>
            {!preview && (
                <section className="room-timeline">
                    <strong>Session activity</strong>
                    {activity.timeline.map((item, index) => (
                        <div key={index}>
                            <time>{item.at}</time> {item.text}
                        </div>
                    ))}
                </section>
            )}
        </Motion.aside>
    );
}
