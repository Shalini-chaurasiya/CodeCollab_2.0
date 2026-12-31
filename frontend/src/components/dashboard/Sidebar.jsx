import { NavLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import {
    Code2,
    LayoutDashboard,
    Folder,
    Users,
    Terminal,
    Globe,
    Mail,
    Bell,
    History,
    User,
    Settings,
    LogOut,
    X
} from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";

const workspaceLinks = [
    {
        name: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard
    },
    {
        name: "My Projects",
        path: "/dashboard/projects",
        icon: Folder
    },
    {
        name: "Shared Projects",
        path: "/dashboard/shared",
        icon: Users
    },
    {
        name: "My Rooms",
        path: "/dashboard/rooms",
        icon: Terminal
    },
    {
        name: "Public Rooms",
        path: "/dashboard/public-rooms",
        icon: Globe
    },
    {
        name: "Notifications",
        path: "/dashboard/notifications",
        icon: Bell
    },
    {
        name: "Invitations",
        path: "/dashboard/invitations",
        icon: Mail
    },
    {
        name: "Recent Activity",
        path: "/dashboard/activity",
        icon: History
    }
];

const accountLinks = [
    {
        name: "Profile",
        path: "/dashboard/profile",
        icon: User
    },
    {
        name: "Settings",
        path: "/dashboard/settings",
        icon: Settings
    }
];

export default function Sidebar({ onClose }) {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();

            navigate("/login", { replace: true });

        } catch (error) {
            console.error("Logout failed:", error);
            window.alert("Unable to logout. Please try again.");
        }
    };

    const renderLinks = (links) =>
        links.map(({ name, path, icon: Icon }) => (
            <NavLink
                key={path}
                to={path}
                end={path === "/dashboard"}
                onClick={onClose}
                className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                        isActive
                            ? "bg-violet-500/15 text-violet-400"
                            : "text-slate-400 hover:bg-white/5 hover:text-white"
                    }`
                }
            >
                <Icon size={19} className="shrink-0" />

                {name}
            </NavLink>
        ));

    return (
        <aside className="flex h-full w-64 flex-col border-r border-white/10 bg-[#0d101e]">

            {/* Logo */}
            <div className="flex h-20 shrink-0 items-center justify-between px-6">
                <NavLink
                    to="/dashboard"
                    onClick={onClose}
                    className="flex items-center gap-3"
                >
                    <div className="rounded-xl bg-violet-600 p-2">
                        <Code2 size={23} />
                    </div>

                    <span className="text-xl font-bold">
                        Code
                        <span className="text-violet-400">Collab</span>
                    </span>
                </NavLink>

                <button
                    onClick={onClose}
                    aria-label="Close sidebar"
                    className="text-slate-400 lg:hidden"
                >
                    <X size={22} />
                </button>
            </div>

            {/* Navigation */}
            <div className="flex-1 overflow-y-auto px-4 py-5">
                <p className="mb-3 px-4 text-xs font-semibold tracking-widest text-slate-500">
                    WORKSPACE
                </p>

                <nav className="space-y-1">
                    {renderLinks(workspaceLinks)}
                </nav>

                <div className="my-6 border-t border-white/10" />

                <p className="mb-3 px-4 text-xs font-semibold tracking-widest text-slate-500">
                    ACCOUNT
                </p>

                <nav className="space-y-1">
                    {renderLinks(accountLinks)}
                </nav>
            </div>

            {/* Logout */}
            <div className="border-t border-white/10 p-4">
                <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-red-400 transition hover:bg-red-500/10"
                >
                    <LogOut size={19} />

                    Logout
                </motion.button>
            </div>
        </aside>
    );
}