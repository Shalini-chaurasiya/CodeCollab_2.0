import { useState, useEffect } from "react";
import { motion } from "framer-motion";

import {
    X,
    Copy,
    Check,
    Link2,
    Users,
    Mail,
    Send
} from "lucide-react";

export default function ShareRoomModal({
    roomCode,
    onClose,
    onInvite
}) {
    const [email, setEmail] = useState("");
    const [copied, setCopied] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const inviteLink =
        `${window.location.origin}/join/${roomCode}`;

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

    const copyToClipboard = async (value, type) => {
        try {
            await navigator.clipboard.writeText(value);

            setCopied(type);
            setError("");

        } catch {
            setError("Unable to copy. Please copy manually.");
        }
    };

    const handleInvite = async (e) => {
        e.preventDefault();

        setError("");
        setMessage("");

        if (!onInvite) {
            setError("Direct invitations are not connected yet.");
            return;
        }

        setLoading(true);

        try {
            await onInvite(email.trim());

            setMessage("Invitation sent successfully.");
            setEmail("");

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to send invitation."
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
                aria-labelledby="share-room-title"
                initial={{ scale: 0.95, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#111525] p-7"
            >
                <div className="mb-5 flex items-center justify-between">
                    <div className="rounded-xl bg-violet-500/10 p-3">
                        <Users size={28} className="text-violet-400" />
                    </div>

                    <button
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Close modal"
                        className="text-slate-400 hover:text-white"
                    >
                        <X size={22} />
                    </button>
                </div>

                <h2 id="share-room-title" className="text-2xl font-bold">
                    Invite Collaborators
                </h2>

                <p className="mb-6 mt-2 text-sm text-slate-400">
                    Share your room with other developers.
                </p>

                <div className="space-y-5">

                    {/* Room Code */}
                    <div>
                        <p className="mb-2 text-sm font-medium">
                            Room Code
                        </p>

                        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080b16] p-4">
                            <span className="font-mono text-xl font-bold tracking-widest text-violet-400">
                                {roomCode}
                            </span>

                            <button
                                onClick={() => copyToClipboard(roomCode, "code")}
                                className="flex items-center gap-2 rounded-lg bg-white/5 p-2 text-sm hover:bg-white/10"
                            >
                                {copied === "code"
                                    ? <Check size={17} />
                                    : <Copy size={17} />
                                }

                                {copied === "code" ? "Copied" : "Copy"}
                            </button>
                        </div>
                    </div>

                    {/* Invitation Link */}
                    <div>
                        <label
                            htmlFor="inviteLink"
                            className="mb-2 block text-sm font-medium"
                        >
                            Invitation Link
                        </label>

                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#080b16] p-3">
                            <Link2
                                size={19}
                                className="shrink-0 text-slate-500"
                            />

                            <input
                                id="inviteLink"
                                readOnly
                                value={inviteLink}
                                className="min-w-0 flex-1 bg-transparent text-sm text-slate-400 outline-none"
                            />

                            <button
                                aria-label="Copy invitation link"
                                onClick={() => copyToClipboard(inviteLink, "link")}
                                className="rounded-lg bg-white/5 p-2 hover:bg-white/10"
                            >
                                {copied === "link"
                                    ? <Check size={18} />
                                    : <Copy size={18} />
                                }
                            </button>
                        </div>
                    </div>

                    {/* Direct invitation */}
                    <div className="border-t border-white/10 pt-5">
                        <form
                            onSubmit={handleInvite}
                            className="space-y-3"
                        >
                            <label
                                htmlFor="inviteEmail"
                                className="text-sm font-medium"
                            >
                                Invite by Email
                            </label>

                            <div className="relative">
                                <Mail
                                    size={18}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                                />

                                <input
                                    id="inviteEmail"
                                    type="email"
                                    value={email}
                                    required
                                    placeholder="developer@example.com"
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full rounded-xl border border-white/10 bg-[#080b16] py-3 pl-12 pr-4 outline-none focus:border-violet-500"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-3 rounded-xl bg-violet-600 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50"
                            >
                                <Send size={17} />

                                {loading
                                    ? "Sending..."
                                    : "Send Invitation"
                                }
                            </button>
                        </form>
                    </div>

                    {error && (
                        <p role="alert" className="text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    {message && (
                        <p role="status" className="text-sm text-green-400">
                            {message}
                        </p>
                    )}
                </div>
            </motion.div>
        </motion.div>
    );
}