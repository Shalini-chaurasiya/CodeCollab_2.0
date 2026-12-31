import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import {
    Bell,
    AtSign,
    Check,
    CheckCheck,
    Mail,
    Shield,
    Video,
    Trash2,
    Presentation,
    X,
    Settings,
} from "lucide-react";
import { useInbox, useAction } from "../hooks/useInbox";
import "./inbox.css";

const icons = {
    mention: AtSign,
    security: Shield,
    video: Video,
    lecture: Presentation,
    board: Presentation,
    room: Mail,
    project: Mail,
};
export function Stamp({ at }) {
    return (
        <time dateTime={at}>
            {new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        </time>
    );
}
export function Pages({ page, set, more }) {
    return page > 1 || more ? (
        <div className="cc-tools">
            <button disabled={page === 1} onClick={() => set(page - 1)}>
                Previous
            </button>
            Page {page}
            <button disabled={!more} onClick={() => set(page + 1)}>
                Next
            </button>
        </div>
    ) : null;
}
export function State({ feed, empty }) {
    if (feed.error)
        return (
            <p role="alert">
                {feed.error} <button onClick={feed.reload}>Retry</button>
            </p>
        );
    if (!feed.data) return <p role="status">Loading…</p>;
    if (!feed.data.rows.length) return <p className="cc-empty">{empty}</p>;
    return null;
}
function Notices({ feed, compact, close }) {
    const { data, reload } = feed;
    const { run, busy, message } = useAction(reload);
    return (
        <>
            <div className="cc-tools">
                <button disabled={busy || !data?.unread} onClick={() => run("patch", "/all")}>
                    <CheckCheck size={15} /> Mark all as read
                </button>
                {!compact && (
                    <button disabled={busy} onClick={() => run("delete", "/all")}>
                        Clear read
                    </button>
                )}
            </div>
            {message && <p role="alert">{message}</p>}
            <State feed={feed} empty="You're all caught up." />
            {data?.rows.slice(0, compact ? 5 : 15).map((row) => {
                const Icon = icons[row.type] || Bell;
                const mark = () => run("patch", "/" + row._id);
                const detail = (
                    <>
                        <strong>{row.title}</strong>
                        <span>
                            {row.sender?.name} · {row.message}
                        </span>
                        <Stamp at={row.createdAt} />
                    </>
                );
                return (
                    <article key={row._id} className={row.read ? "" : "cc-unread"}>
                        <Icon size={18} />
                        {row.destination ? (
                            <Link
                                to={row.destination}
                                onClick={() => {
                                    if (!row.read) mark();
                                    close?.();
                                }}
                            >
                                {detail}
                            </Link>
                        ) : (
                            <div>{detail}</div>
                        )}
                        {!row.read && (
                            <button
                                disabled={busy}
                                aria-label="Mark as read"
                                title="Mark as read"
                                onClick={mark}
                            >
                                <Check size={16} />
                            </button>
                        )}
                        <button
                            disabled={busy}
                            aria-label="Delete notification"
                            title="Delete notification"
                            onClick={() => run("delete", "/" + row._id)}
                        >
                            <Trash2 size={15} />
                        </button>
                    </article>
                );
            })}
        </>
    );
}
let audio;
function enableAudio() {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
}
function chime() {
    if (audio?.state !== "running") return;
    const oscillator = audio.createOscillator(),
        gain = audio.createGain();
    gain.gain.value = 0.04;
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.14);
    oscillator.frequency.value = 680;
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.15);
}
export default function InboxBell() {
    const feed = useInbox();
    const [open, show] = useState(false);
    const previous = useRef();
    const { unread = 0, settings, rows = [] } = feed.data || {};
    const latest = rows[0]?._id;
    useEffect(() => {
        if (settings?.sound) {
            window.addEventListener("pointerdown", enableAudio, { once: true });
            return () => window.removeEventListener("pointerdown", enableAudio);
        }
    }, [settings?.sound]);
    useEffect(() => {
        if (!settings) return;
        if (
            previous.current &&
            settings.sound &&
            latest > previous.current.latest &&
            unread > previous.current.unread &&
            !document.hidden
        )
            chime();
        previous.current = { latest, unread };
    }, [unread, latest, settings]);
    useEffect(() => {
        const exit = (e) => {
            if (e.key === "Escape") show(false);
        };
        if (open) window.addEventListener("keydown", exit);
        return () => window.removeEventListener("keydown", exit);
    }, [open]);
    return (
        <>
            <button
                className="cc-bell"
                aria-label="Notifications"
                aria-expanded={open}
                onClick={() => show(!open)}
            >
                <Bell size={19} />
                {unread > 0 && settings.badge && <b>{unread > 99 ? "99+" : unread}</b>}
            </button>
            {open &&
                createPortal(
                    <div
                        className="cc-overlay"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) show(false);
                        }}
                    >
                        <Motion.section
                            aria-label="Notification dropdown"
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="cc-inbox cc-pop"
                        >
                            <div className="cc-tools">
                                <h2>Notifications · {unread}</h2>
                                <button
                                    aria-label="Close notifications"
                                    onClick={() => show(false)}
                                >
                                    <X size={17} />
                                </button>
                            </div>
                            <Notices feed={feed} compact close={() => show(false)} />
                            <Link
                                className="cc-more"
                                to="/dashboard/notifications"
                                onClick={() => show(false)}
                            >
                                Open notification center →
                            </Link>
                        </Motion.section>
                    </div>,
                    document.body,
                )}
        </>
    );
}
const labels = {
    room: "Room invitations",
    project: "Project invitations",
    mention: "Chat mentions",
    board: "Whiteboards",
    video: "Video calls",
    lecture: "Lectures",
    sound: "In-app sound",
    badge: "Unread badge",
};
export function NotificationCenter() {
    const [page, set] = useState(1);
    const [filter, choose] = useState("all");
    const feed = useInbox("?page=" + page + "&filter=" + filter);
    const { run, busy, message } = useAction(feed.reload);
    return (
        <section className="cc-inbox">
            <h1>Notifications</h1>
            <details>
                <summary>
                    <Settings size={17} /> Notification preferences
                </summary>
                <div className="cc-tools">
                    {Object.entries(feed.data?.settings || {}).map(([key, value]) => (
                        <label key={key}>
                            <input
                                type="checkbox"
                                checked={value}
                                disabled={busy}
                                onChange={() => {
                                    if (key === "sound" && !value) enableAudio();
                                    feed.previewSetting(key,!value);
                                    run("patch", "/settings", { [key]: !value });
                                }}
                            />{" "}
                            {labels[key]}
                        </label>
                    ))}
                </div>
                <p>Security and access changes are always delivered.</p>
                {message && <p role="alert">{message}</p>}
            </details>
            <div className="cc-tools">
                {["all", "unread", "invitations"].map((f) => (
                    <button
                        key={f}
                        aria-pressed={f === filter}
                        onClick={() => {
                            choose(f);
                            set(1);
                        }}
                    >
                        {f[0].toUpperCase() + f.slice(1)}
                    </button>
                ))}
            </div>
            <Notices feed={feed} />
            <Pages page={page} set={set} more={feed.data?.more} />
        </section>
    );
}
