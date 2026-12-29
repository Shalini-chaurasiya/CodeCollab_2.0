import { useState, useEffect } from "react";
import { motion } from "framer-motion";

import {
    X,
    PlusCircle,
    Code2,
    Lock,
    Globe,
    ShieldCheck,
    Video
} from "lucide-react";

const languages = [
    "JavaScript",
    "TypeScript",
    "Python",
    "C++",
    "C",
    "Java",
    "Go",
    "Rust"
];

const roomTypes = [
    {
        value: "private",
        title: "Private Room",
        icon: Lock,
        description: "Join using a valid code or invitation."
    },
    {
        value: "public",
        title: "Public Room",
        icon: Globe,
        description: "Any authenticated user can discover and join."
    },
    {
        value: "restricted",
        title: "Restricted Room",
        icon: ShieldCheck,
        description: "Host approval is required before joining."
    }
];

export default function CreateRoomModal({
    onClose,
    onCreate
}) {
    const [roomName, setRoomName] = useState("");
    const [language, setLanguage] = useState("JavaScript");
    const [visibility, setVisibility] = useState("private");
    const [videoEnabled, setVideoEnabled] = useState(true);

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

        if (!roomName.trim()) {
            setError("Please enter a room name.");
            return;
        }

        if (!onCreate) {
            setError("Room creation is not connected to the backend yet.");
            return;
        }

        setLoading(true);

        try {
            await onCreate({
                name: roomName.trim(),
                language,
                visibility,
                videoEnabled
            });

            onClose();

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to create room."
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
                aria-labelledby="create-room-title"
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#111525] p-7 shadow-2xl"
            >
                {/* Header */}
                <div className="mb-5 flex items-center justify-between">
                    <div className="rounded-xl bg-violet-500/15 p-3">
                        <PlusCircle size={28} className="text-violet-400" />
                    </div>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={onClose}
                        aria-label="Close modal"
                        className="rounded-lg p-2 text-slate-400 hover:bg-white/5"
                    >
                        <X size={22} />
                    </button>
                </div>

                <h2 id="create-room-title" className="text-2xl font-bold">
                    Create a Room
                </h2>

                <p className="mb-6 mt-2 text-sm text-slate-400">
                    Set up your collaborative coding workspace.
                </p>

                {error && (
                    <div
                        role="alert"
                        className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-400"
                    >
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">

                    {/* Room name */}
                    <div>
                        <label
                            htmlFor="roomName"
                            className="mb-2 block text-sm font-medium"
                        >
                            Room Name
                        </label>

                        <input
                            autoFocus
                            id="roomName"
                            type="text"
                            value={roomName}
                            maxLength={80}
                            placeholder="e.g. DSA Practice"
                            onChange={(e) => setRoomName(e.target.value)}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#080b16] px-4 py-3 outline-none focus:border-violet-500"
                        />
                    </div>

                    {/* Language */}
                    <div>
                        <label
                            htmlFor="language"
                            className="mb-2 block text-sm font-medium"
                        >
                            Programming Language
                        </label>

                        <div className="relative">
                            <Code2
                                size={19}
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                            />

                            <select
                                id="language"
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                className="w-full rounded-xl border border-white/10 bg-[#080b16] py-3 pl-12 pr-4 outline-none focus:border-violet-500"
                            >
                                {languages.map((lang) => (
                                    <option key={lang} value={lang}>
                                        {lang}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Access preferences */}
                    <div>
                        <p className="mb-3 text-sm font-medium">
                            Room Access
                        </p>

                        <div className="space-y-3">
                            {roomTypes.map((item) => {
                                const Icon = item.icon;

                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        aria-pressed={visibility === item.value}
                                        onClick={() => setVisibility(item.value)}
                                        className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${
                                            visibility === item.value
                                                ? "border-violet-500 bg-violet-500/10"
                                                : "border-white/10 bg-[#080b16]"
                                        }`}
                                    >
                                        <Icon
                                            size={23}
                                            className="shrink-0 text-violet-400"
                                        />

                                        <div>
                                            <p className="text-sm font-medium">
                                                {item.title}
                                            </p>

                                            <p className="mt-1 text-xs text-slate-400">
                                                {item.description}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Video configuration */}
                    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#080b16] p-4">
                        <div className="flex items-center gap-3">
                            <Video
                                size={23}
                                className="shrink-0 text-violet-400"
                            />

                            <div>
                                <p className="text-sm font-medium">
                                    Video & Voice Calls
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    Allow participants to communicate while coding.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            role="switch"
                            aria-label="Enable video and voice calls"
                            aria-checked={videoEnabled}
                            onClick={() => setVideoEnabled(!videoEnabled)}
                            className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                                videoEnabled
                                    ? "bg-violet-600"
                                    : "bg-slate-700"
                            }`}
                        >
                            <span
                                className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                                    videoEnabled ? "left-6" : "left-1"
                                }`}
                            />
                        </button>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl bg-violet-600 py-3.5 font-semibold transition hover:bg-violet-500 disabled:opacity-50"
                    >
                        {loading ? "Creating..." : "Create Room"}
                    </button>
                </form>
            </motion.div>
        </motion.div>
    );
}





