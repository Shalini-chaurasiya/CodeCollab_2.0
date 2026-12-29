import { motion } from "framer-motion";
import { Link } from "react-router-dom";

import {
    PlusCircle,
    Users,
    ArrowRight,
    Globe,
    Mail
} from "lucide-react";

export default function QuickActions({
    onCreateRoom,
    onJoinRoom
}) {
    return (
        <div className="grid gap-5 md:grid-cols-2">

            {/* Create Room */}
            <motion.div
                whileHover={{ y: -4 }}
                className="flex flex-col rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 to-[#111525] p-6"
            >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15">
                    <PlusCircle size={26} className="text-violet-400" />
                </div>

                <h2 className="text-xl font-semibold">
                    Create Room
                </h2>

                <p className="mb-6 mt-2 flex-1 text-sm text-slate-400">
                    Start a collaborative coding session, invite
                    developers and enable video or voice calls.
                </p>

                <button
                    onClick={onCreateRoom}
                    className="flex w-full items-center justify-center gap-3 rounded-xl bg-violet-600 py-3 font-medium transition hover:bg-violet-500"
                >
                    Create Room
                    <ArrowRight size={18} />
                </button>
            </motion.div>

            {/* Join Room */}
            <motion.div
                whileHover={{ y: -4 }}
                className="flex flex-col rounded-2xl border border-white/10 bg-[#111525] p-6"
            >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10">
                    <Users size={26} className="text-blue-400" />
                </div>

                <h2 className="text-xl font-semibold">
                    Join Room
                </h2>

                <p className="mb-6 mt-2 flex-1 text-sm text-slate-400">
                    Join using a room code, invitation link or
                    discover public coding rooms.
                </p>

                <button
                    onClick={onJoinRoom}
                    className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 py-3 font-medium transition hover:bg-white/10"
                >
                    Join Room
                    <ArrowRight size={18} />
                </button>
            </motion.div>

            {/* Public Rooms */}
            <Link
                to="/dashboard/public-rooms"
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#111525] p-5 transition hover:border-green-500/40"
            >
                <div className="rounded-xl bg-green-500/10 p-3">
                    <Globe size={24} className="text-green-400" />
                </div>

                <div className="flex-1">
                    <h3 className="font-semibold">
                        Explore Public Rooms
                    </h3>

                    <p className="mt-1 text-xs text-slate-400">
                        Discover open coding sessions
                    </p>
                </div>

                <ArrowRight size={19} className="text-slate-500" />
            </Link>

            {/* Invitations */}
            <Link
                to="/dashboard/invitations"
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#111525] p-5 transition hover:border-violet-500/40"
            >
                <div className="rounded-xl bg-violet-500/10 p-3">
                    <Mail size={24} className="text-violet-400" />
                </div>

                <div className="flex-1">
                    <h3 className="font-semibold">
                        My Invitations
                    </h3>

                    <p className="mt-1 text-xs text-slate-400">
                        View collaboration invitations
                    </p>
                </div>

                <ArrowRight size={19} className="text-slate-500" />
            </Link>
        </div>
    );
}