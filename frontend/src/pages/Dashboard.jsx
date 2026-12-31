import { useState, useCallback } from "react";

import { Link, useNavigate } from "react-router-dom";

import { AnimatePresence } from "framer-motion";

import {
    FolderCode,
    Terminal,
    Users,
    Plus,
    LoaderCircle,
    AlertCircle,
    Globe,
    Mail,
    Bell,
    Play,
    LogIn,
    ArrowUpRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./overview.css";

import { useAccount } from "../hooks/useAccount";

import RecentProjects from "../components/dashboard/RecentProjects.jsx";
import Activity from "./Activity";

import CreateRoomModal from "../components/rooms/CreateRoomModal.jsx";
import JoinRoomModal from "../components/rooms/JoinRoomModal.jsx";

export default function Dashboard() {
    const navigate = useNavigate();

    const { data, error, retry } = useAccount("/stats");
    const loading = !data && !error;

    const [showCreateRoom, setShowCreateRoom] = useState(false);

    const [showJoinRoom, setShowJoinRoom] = useState(false);

    // ROOM MODALS

    const closeCreateRoom = useCallback(() => {
        setShowCreateRoom(false);
    }, []);

    const closeJoinRoom = useCallback(() => {
        setShowJoinRoom(false);
    }, []);

    const handleJoinRoom = (roomCode) => {
        navigate(`/join/${roomCode}`);
    };

    const { user } = useAuth();
    const stats = [
        ["My projects", "owned", FolderCode, "shared", "shared with me"],
        ["Active rooms", "active", Terminal, "hosted", "hosted in total"],
        ["Collaborators", "collaborators", Users, "joined", "rooms joined"],
        ["Code executions", "runs", Play, "checkpoints", "checkpoints"],
    ];
    return (
        <div className="overview space-y-6">
            <section className="overview-head">
                <div>
                    <p>Workspace overview</p>
                    <h1>Welcome back, {user?.name?.split(" ")[0] || "Developer"}</h1>
                </div>
                <div className="overview-actions">
                    <Link to="/dashboard/projects">
                        <Plus size={16} />
                        New Project
                    </Link>
                    <button onClick={() => setShowJoinRoom(true)}>
                        <LogIn size={16} />
                        Join Room
                    </button>
                    <button onClick={() => setShowCreateRoom(true)}>
                        <Plus size={16} />
                        Create Room
                    </button>
                </div>
            </section>
            <nav aria-label="Workspace shortcuts" className="overview-links">
                <Link to="/dashboard/public-rooms">
                    <Globe size={16} />
                    Explore Public Rooms
                </Link>
                <Link to="/dashboard/invitations">
                    <Mail size={16} />
                    Pending invitations <b>{data?.pending ?? "—"}</b>
                </Link>
                <Link to="/dashboard/notifications">
                    <Bell size={16} />
                    Unread notifications <b>{data?.unread ?? "—"}</b>
                </Link>
            </nav>
            <div className="overview-stats">
                {stats.map(([title, key, Icon, sub, label]) => (
                    <section key={key}>
                        <div>
                            <Icon size={17} />
                            {title}
                        </div>
                        <strong>{data?.[key] ?? "—"}</strong>
                        <small>
                            {data?.[sub] ?? "—"} {label}
                        </small>
                    </section>
                ))}
            </div>

            {/* Dashboard Error */}

            {error && (
                <div
                    role="alert"
                    className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
                >
                    <AlertCircle size={20} />
                    Unable to load dashboard statistics. <button onClick={retry}>Retry</button>
                </div>
            )}

            {/* Recent Projects */}

            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <LoaderCircle size={32} className="animate-spin text-violet-400" />
                </div>
            ) : (
                !error && (
                    <>
                        <div className="overview-pair grid gap-5 lg:grid-cols-2">
                            <section className="rounded-2xl border border-white/10 bg-[#111525] p-6">
                                <h2 className="text-xl font-semibold">Your last 7 days</h2>
                                <p className="text-sm text-slate-400">Collaboration events · UTC</p>
                                <div className="mt-5 flex items-end justify-between gap-2">
                                    {data.weekly.map((day) => (
                                        <div
                                            key={day.date}
                                            className="flex flex-1 flex-col items-center gap-2 text-xs text-slate-300"
                                        >
                                            {day.count}
                                            <div
                                                className="w-3/5 max-w-10 rounded-t-lg bg-gradient-to-t from-violet-700 to-violet-400"
                                                style={{
                                                    height: day.count
                                                        ? (day.count * 100) /
                                                          Math.max(
                                                              ...data.weekly.map((d) => d.count),
                                                          )
                                                        : 2,
                                                    opacity: day.count ? 1 : 0.2,
                                                }}
                                            />
                                            {new Date(day.date).toLocaleDateString(undefined, {
                                                weekday: "short",
                                                timeZone: "UTC",
                                            })}
                                        </div>
                                    ))}
                                </div>
                                {!data.weekly.some((d) => d.count > 0) && (
                                    <p className="mt-3 text-slate-400">
                                        No recorded activity this week.
                                    </p>
                                )}
                            </section>
                            <section className="rounded-2xl border border-white/10 bg-[#111525] p-6">
                                <h2 className="mb-3 text-xl font-semibold">Recent rooms</h2>
                                {data.recentRooms.map((r) => (
                                    <Link
                                        to={"/dashboard/rooms/" + r._id}
                                        key={r._id}
                                        className="overview-room"
                                    >
                                        <span className="truncate">{r.name}</span>
                                        <small>{r.status}</small>
                                        <ArrowUpRight size={15} />
                                    </Link>
                                ))}
                                {!data.recentRooms.length && (
                                    <p className="text-slate-400">No rooms yet.</p>
                                )}
                            </section>
                        </div>
                        <RecentProjects projects={data.recentProjects} />
                    </>
                )
            )}

            {/* Recent Activity */}

            <Activity compact />

            {/* Room Modals */}

            <AnimatePresence>
                {showCreateRoom && <CreateRoomModal key="create-room" onClose={closeCreateRoom} />}

                {showJoinRoom && (
                    <JoinRoomModal
                        key="join-room"
                        onClose={closeJoinRoom}
                        onJoin={handleJoinRoom}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
