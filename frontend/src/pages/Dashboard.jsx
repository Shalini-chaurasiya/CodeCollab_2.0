import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";

import {
    FolderCode,
    Terminal,
    Users,
    Share2
} from "lucide-react";

import WelcomeBanner from "../components/dashboard/WelcomeBanner.jsx";
import QuickActions from "../components/dashboard/QuickActions.jsx";
import StatsCard from "../components/dashboard/StatsCard.jsx";
import RecentProjects from "../components/dashboard/RecentProjects.jsx";
import RecentActivity from "../components/dashboard/RecentActivity.jsx";

import CreateRoomModal from "../components/rooms/CreateRoomModal.jsx";
import JoinRoomModal from "../components/rooms/JoinRoomModal.jsx";

export default function Dashboard() {
    const navigate = useNavigate();

    const [showCreateRoom, setShowCreateRoom] = useState(false);
    const [showJoinRoom, setShowJoinRoom] = useState(false);

    const projects = [];
    const activities = [];

    const closeCreateRoom = useCallback(() => {
        setShowCreateRoom(false);
    }, []);

    const closeJoinRoom = useCallback(() => {
        setShowJoinRoom(false);
    }, []);

    const handleJoinRoom = (roomCode) => {
        navigate(`/join/${roomCode}`);
    };

    const stats = [
        {
            title: "My Projects",
            value: projects.length,
            icon: FolderCode,
            color: "text-violet-400",
            background: "bg-violet-500/10",
            description: "Total coding projects"
        },
        {
            title: "Active Rooms",
            value: 0,
            icon: Terminal,
            color: "text-green-400",
            background: "bg-green-500/10",
            description: "Active coding sessions"
        },
        {
            title: "Collaborators",
            value: 0,
            icon: Users,
            color: "text-blue-400",
            background: "bg-blue-500/10",
            description: "Developers in your workspace"
        },
        {
            title: "Shared Projects",
            value: 0,
            icon: Share2,
            color: "text-orange-400",
            background: "bg-orange-500/10",
            description: "Projects shared with you"
        }
    ];

    return (
        <div className="space-y-8">

            <WelcomeBanner />

            <QuickActions
                onCreateRoom={() => setShowCreateRoom(true)}
                onJoinRoom={() => setShowJoinRoom(true)}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((stat) => (
                    <StatsCard
                        key={stat.title}
                        {...stat}
                    />
                ))}
            </div>

            <RecentProjects projects={projects} />

            <RecentActivity activities={activities} />

            <AnimatePresence>
                {showCreateRoom && (
                    <CreateRoomModal
                        key="create-room"
                        onClose={closeCreateRoom}
                    />
                )}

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