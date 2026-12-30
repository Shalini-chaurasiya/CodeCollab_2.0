import { motion } from "framer-motion";

import {
    Code2,
    Users,
    Video,
    Globe,
    Lock,
    ShieldCheck,
    ArrowUpRight
} from "lucide-react";

export default function RoomCard({
    room,
    onOpen,
    actionLabel = "Open Room",
    disabled = false
}) {
    const visibilityIcons = {
        public: Globe,
        private: Lock,
        restricted: ShieldCheck
    };

    const VisibilityIcon = visibilityIcons[room.visibility] || Lock;

    const participantCount =
        room.participantCount ?? room.participants?.length ?? 0;

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -4 }}
            className="rounded-2xl border border-white/10 bg-[#111525] p-5 transition hover:border-violet-500/40"
        >
            <div className="flex items-start justify-between">

                <div className="rounded-xl bg-violet-500/10 p-3">
                    <Code2 size={26} className="text-violet-400" />
                </div>

                <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs ${
                    room.status === "active"
                        ? "bg-emerald-500/10 text-emerald-400"
                        : "bg-slate-500/10 text-slate-400"
                }`}>
                    <span className="h-2 w-2 rounded-full bg-current" />
                    {room.status === "active" ? "Active" : "Ended"}
                </span>

            </div>

            <h3 className="mt-5 truncate text-lg font-semibold text-white">
                {room.name}
            </h3>

            <p className="mt-1 text-sm text-slate-400">
                {room.language}
            </p>

            <div className="my-5 flex flex-wrap items-center gap-4 text-sm text-slate-400">

                <span className="flex items-center gap-2">
                    <Users size={17} />
                    {participantCount} members
                </span>

                <span className="flex items-center gap-2 capitalize">
                    <VisibilityIcon size={17} />
                    {room.visibility}
                </span>

                {room.videoEnabled && (
                    <Video size={18} className="text-violet-400" />
                )}

            </div>

            {room.isHost && (
                <p className="mb-4 text-xs font-medium text-violet-400">
                    You are the host
                </p>
            )}

            <button
                onClick={() => onOpen(room)}
                disabled={disabled}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/20 bg-violet-500/10 py-3 font-medium text-violet-400 transition hover:bg-violet-600 hover:text-white disabled:opacity-50"
            >
                {actionLabel}
                <ArrowUpRight size={17} />
            </button>

        </motion.div>
    );
}