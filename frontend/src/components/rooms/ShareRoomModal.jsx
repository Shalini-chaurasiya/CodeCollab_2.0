import { useState } from "react";
import { motion } from "framer-motion";
import { X, Copy, Check, Link2, Hash } from "lucide-react";

export default function ShareRoomModal({ roomCode, onClose }) {
    const [copied, setCopied] = useState("");
    const [error, setError] = useState("");

    const inviteLink = `${window.location.origin}/join/${roomCode}`;

    const copyText = async (value, type) => {
        try {
            await navigator.clipboard.writeText(value);

            setCopied(type);
            setError("");
        } catch {
            setError("Unable to copy. Please copy the text manually.");
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="share-room-title"
                className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#101321] p-6"
            >
                <div className="mb-5 flex items-center justify-between">
                    <h2 id="share-room-title" className="text-2xl font-bold text-white">
                        Invite Collaborators
                    </h2>

                    <button onClick={onClose} aria-label="Close">
                        <X className="text-slate-400" />
                    </button>
                </div>

                <div className="space-y-5">

                    <div>
                        <label className="mb-2 flex items-center gap-2 text-sm text-slate-400">
                            <Hash size={16} />
                            Room Code
                        </label>

                        <div className="flex items-center justify-between rounded-xl border border-violet-500/30 bg-violet-500/10 p-4">
                            <span className="font-mono text-2xl font-bold tracking-widest text-violet-400">
                                {roomCode}
                            </span>

                            <button
                                onClick={() => copyText(roomCode, "code")}
                                aria-label="Copy room code"
                                className="text-violet-400 hover:text-white"
                            >
                                {copied === "code" ? <Check /> : <Copy />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="mb-2 flex items-center gap-2 text-sm text-slate-400">
                            <Link2 size={16} />
                            Invitation Link
                        </label>

                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#171b2c] p-3">
                            <input
                                readOnly
                                value={inviteLink}
                                aria-label="Invitation link"
                                className="min-w-0 flex-1 bg-transparent text-sm text-slate-300 outline-none"
                            />

                            <button
                                onClick={() => copyText(inviteLink, "link")}
                                aria-label="Copy invitation link"
                                className="rounded-lg bg-violet-600 p-2 text-white"
                            >
                                {copied === "link"
                                    ? <Check size={18} />
                                    : <Copy size={18} />}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <p className="text-sm text-red-400">{error}</p>
                    )}

                    {copied && !error && (
                        <p className="text-sm text-emerald-400">
                            Copied successfully.
                        </p>
                    )}

                </div>
            </motion.div>
        </div>
    );
}