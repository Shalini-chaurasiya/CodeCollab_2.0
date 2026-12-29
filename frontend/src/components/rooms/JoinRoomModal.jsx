import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
    X,
    Users,
    KeyRound,
    ArrowRight,
    Globe,
    Mail,
    History,
    Link2
} from "lucide-react";

import { extractRoomCode } from "../../utils/roomCode.js";

const joiningMethods = [
    {
        title: "Explore Public Rooms",
        description: "Discover open coding sessions",
        icon: Globe,
        path: "/dashboard/public-rooms",
        color: "text-green-400"
    },
    {
        title: "My Invitations",
        description: "View invitations from other developers",
        icon: Mail,
        path: "/dashboard/invitations",
        color: "text-violet-400"
    },
    {
        title: "Recent Rooms",
        description: "Rejoin previous coding sessions",
        icon: History,
        path: "/dashboard/rooms",
        color: "text-blue-400"
    }
];

export default function JoinRoomModal({
    onClose,
    onJoin
}) {
    const [roomInput, setRoomInput] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !loading) {
                onClose();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose, loading]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const roomCode = extractRoomCode(roomInput);

        if (!roomCode) {
            setError("Enter a valid room code or invitation link.");
            return;
        }

        if (!onJoin) {
            setError("Room joining is not connected to the backend yet.");
            return;
        }

        setLoading(true);

        try {
            await onJoin(roomCode);
            onClose();

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to join room."
            );

        } finally {
            setLoading(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !loading && onClose()}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
            <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="join-room-title"
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#111525] p-7"
            >
                <div className="mb-6 flex items-center justify-between">
                    <div className="rounded-xl bg-blue-500/10 p-3">
                        <Users size={28} className="text-blue-400" />
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Close modal"
                        className="text-slate-400 hover:text-white"
                    >
                        <X size={22} />
                    </button>
                </div>

                <h2 id="join-room-title" className="text-2xl font-bold">
                    Join a Room
                </h2>

                <p className="mb-6 mt-2 text-sm text-slate-400">
                    Connect with developers and start coding together.
                </p>

                {error && (
                    <div
                        role="alert"
                        className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-400"
                    >
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="roomInput"
                            className="mb-2 block text-sm font-medium"
                        >
                            Room Code or Invitation Link
                        </label>

                        <div className="relative">
                            <KeyRound
                                size={19}
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                            />

                            <input
                                autoFocus
                                id="roomInput"
                                type="text"
                                value={roomInput}
                                autoComplete="off"
                                placeholder="Enter code or paste invite link"
                                onChange={(e) => {
                                    setRoomInput(e.target.value);
                                    setError("");
                                }}
                                required
                                className="w-full rounded-xl border border-white/10 bg-[#080b16] py-4 pl-12 pr-4 text-sm outline-none focus:border-violet-500"
                            />
                        </div>

                        <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                            <Link2 size={14} />
                            You can paste a complete invitation URL.
                        </p>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-3 rounded-xl bg-violet-600 py-3.5 font-semibold hover:bg-violet-500 disabled:opacity-50"
                    >
                        {loading ? "Joining..." : "Join Room"}
                        <ArrowRight size={18} />
                    </button>
                </form>

                <div className="my-6 flex items-center gap-3">
                    <div className="h-px flex-1 bg-white/10" />

                    <span className="text-xs text-slate-500">
                        OTHER WAYS TO JOIN
                    </span>

                    <div className="h-px flex-1 bg-white/10" />
                </div>

                <div className="space-y-3">
                    {joiningMethods.map((method) => {
                        const Icon = method.icon;

                        return (
                            <Link
                                key={method.path}
                                to={method.path}
                                onClick={onClose}
                                className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#080b16] p-4 transition hover:border-violet-500/40"
                            >
                                <Icon
                                    size={23}
                                    className={`shrink-0 ${method.color}`}
                                />

                                <div className="flex-1">
                                    <p className="text-sm font-medium">
                                        {method.title}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        {method.description}
                                    </p>
                                </div>

                                <ArrowRight
                                    size={17}
                                    className="text-slate-500"
                                />
                            </Link>
                        );
                    })}
                </div>
            </motion.div>
        </motion.div>
    );
}