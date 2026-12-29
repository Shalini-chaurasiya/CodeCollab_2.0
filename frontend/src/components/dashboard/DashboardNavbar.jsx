import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import {
    Menu,
    Search,
    Bell,
    ChevronDown,
    User,
    Settings
} from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";

export default function DashboardNavbar({ onMenuClick }) {

    const { user } = useAuth();

    const [showProfile, setShowProfile] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);

    return (
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between gap-4 border-b border-white/10 bg-[#080b16]/95 px-4 backdrop-blur-xl md:px-8">

            <div className="flex items-center gap-4">

                <button
                    onClick={onMenuClick}
                    aria-label="Open sidebar"
                    className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden"
                >
                    <Menu size={24} />
                </button>

                <div className="relative hidden md:block">

                    <Search
                        size={19}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                    />

                    <input
                        type="text"
                        placeholder="Search projects — coming soon"
                        disabled
                        className="w-72 rounded-xl border border-white/10 bg-[#111525] py-3 pl-12 pr-4 text-sm outline-none disabled:opacity-60"
                    />

                </div>

            </div>

            <div className="flex items-center gap-4">

                {/* Notifications */}

                <div className="relative">

                    <button
                        aria-label="Notifications"
                        aria-expanded={showNotifications}
                        onClick={() => {
                            setShowNotifications(!showNotifications);
                            setShowProfile(false);
                        }}
                        className="rounded-xl p-3 text-slate-400 transition hover:bg-white/5 hover:text-white"
                    >
                        <Bell size={21} />
                    </button>

                    <AnimatePresence>
                        {showNotifications && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="absolute right-0 top-14 w-64 rounded-xl border border-white/10 bg-[#111525] p-5 shadow-xl"
                            >
                                <h3 className="font-semibold">
                                    Notifications
                                </h3>

                                <p className="mt-4 text-sm text-slate-400">
                                    No new notifications.
                                </p>
                            </motion.div>
                        )}
                    </AnimatePresence>

                </div>

                <div className="h-9 w-px bg-white/10" />

                {/* User profile */}

                <div className="relative">

                    <button
                        aria-expanded={showProfile}
                        onClick={() => {
                            setShowProfile(!showProfile);
                            setShowNotifications(false);
                        }}
                        className="flex items-center gap-3"
                    >

                        {user?.avatar ? (
                            <img
                                src={user.avatar}
                                alt="Profile"
                                referrerPolicy="no-referrer"
                                className="h-10 w-10 rounded-full object-cover"
                            />
                        ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-purple-600 font-semibold">
                                {user?.name?.charAt(0).toUpperCase() || "U"}
                            </div>
                        )}

                        <div className="hidden text-left sm:block">

                            <p className="text-sm font-semibold">
                                {user?.name || "Developer"}
                            </p>

                            <p className="text-xs text-slate-500">
                                Developer
                            </p>

                        </div>

                        <ChevronDown
                            size={16}
                            className="text-slate-400"
                        />

                    </button>

                    <AnimatePresence>
                        {showProfile && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="absolute right-0 top-14 w-64 rounded-xl border border-white/10 bg-[#111525] p-2 shadow-xl"
                            >

                                <div className="border-b border-white/10 px-3 py-3">
                                    <p className="font-medium">
                                        {user?.name}
                                    </p>

                                    <p className="mt-1 break-all text-xs text-slate-400">
                                        {user?.email}
                                    </p>
                                </div>

                                <Link
                                    to="/dashboard/profile"
                                    onClick={() => setShowProfile(false)}
                                    className="flex items-center gap-3 rounded-lg p-3 text-sm text-slate-300 hover:bg-white/5"
                                >
                                    <User size={17} />
                                    My Profile
                                </Link>

                                <Link
                                    to="/dashboard/settings"
                                    onClick={() => setShowProfile(false)}
                                    className="flex items-center gap-3 rounded-lg p-3 text-sm text-slate-300 hover:bg-white/5"
                                >
                                    <Settings size={17} />
                                    Settings
                                </Link>

                            </motion.div>
                        )}
                    </AnimatePresence>

                </div>

            </div>

        </header>
    );
}