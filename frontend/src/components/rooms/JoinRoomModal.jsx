import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { X, ArrowRight, Hash, Globe } from "lucide-react";

import { extractRoomCode } from "../../utils/roomCode.js";

export default function JoinRoomModal({ onClose, onJoin }) {
    const navigate = useNavigate();

    const [input, setInput] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();

        const roomCode = extractRoomCode(input);

        if (!roomCode || !/^[A-Z0-9]{8}$/.test(roomCode)) {
            setError("Enter a valid room code or invitation link.");
            return;
        }

        try {
            if (onJoin) {
                await onJoin(roomCode);
            } else {
                navigate(`/join/${roomCode}`);
            }

            onClose();
        } catch {
            setError("Unable to open invitation.");
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="join-room-title"
                className="w-full max-w-md rounded-2xl border border-white/10 bg-[#101321] p-6"
            >
                <div className="mb-5 flex items-center justify-between">
                    <h2 id="join-room-title" className="text-2xl font-bold text-white">
                        Join Room
                    </h2>

                    <button onClick={onClose} aria-label="Close">
                        <X className="text-slate-400" />
                    </button>
                </div>

                <p className="mb-6 text-sm text-slate-400">
                    Enter a room code or invitation link to collaborate.
                </p>

                <form onSubmit={handleSubmit}>

                    <div className="relative">
                        <Hash
                            size={20}
                            className="absolute left-4 top-4 text-violet-400"
                        />

                        <input
                            value={input}
                            onChange={e => {
                                setInput(e.target.value);
                                setError("");
                            }}
                            placeholder="Room code or invitation link"
                            aria-label="Room code or invitation link"
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#171b2c] py-3.5 pl-12 pr-4 text-white outline-none focus:border-violet-500"
                        />
                    </div>

                    {error && (
                        <p className="mt-2 text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3.5 font-semibold text-white hover:bg-violet-500"
                    >
                        Join Room
                        <ArrowRight size={18} />
                    </button>
                </form>

                <div className="my-5 h-px bg-white/10" />

                <Link
                    to="/dashboard/public-rooms"
                    onClick={onClose}
                    className="flex items-center justify-center gap-2 text-sm text-violet-400 hover:text-violet-300"
                >
                    <Globe size={19} />
                    Explore Public Rooms
                </Link>

            </motion.div>
        </div>
    );
}