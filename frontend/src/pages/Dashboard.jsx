import {
    useState,
    useEffect,
    useCallback
} from "react";

import {
    Link,
    useNavigate
} from "react-router-dom";

import { AnimatePresence } from "framer-motion";

import {
    FolderCode,
    Terminal,
    Users,
    Share2,
    Plus,
    LoaderCircle,
    AlertCircle
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";

import WelcomeBanner from "../components/dashboard/WelcomeBanner.jsx";
import QuickActions from "../components/dashboard/QuickActions.jsx";
import StatsCard from "../components/dashboard/StatsCard.jsx";
import RecentProjects from "../components/dashboard/RecentProjects.jsx";
import RecentActivity from "../components/dashboard/RecentActivity.jsx";

import CreateRoomModal from "../components/rooms/CreateRoomModal.jsx";
import JoinRoomModal from "../components/rooms/JoinRoomModal.jsx";

import projectService from "../services/projectService.js";

export default function Dashboard() {

    const navigate = useNavigate();

    const { user } = useAuth();

    const [projects, setProjects] = useState([]);

    const [sharedProjects, setSharedProjects] = useState([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [showCreateRoom, setShowCreateRoom] =
        useState(false);

    const [showJoinRoom, setShowJoinRoom] =
        useState(false);

    const activities = [];


    // FETCH DASHBOARD DATA

    useEffect(() => {

        let cancelled = false;

        const fetchDashboardData = async () => {

            setLoading(true);
            setError("");

            try {

                const [myData, sharedData] = await Promise.all([
                    projectService.getMyProjects(),
                    projectService.getSharedProjects()
                ]);

                if (!cancelled) {
                    setProjects(myData.projects || []);
                    setSharedProjects(sharedData.projects || []);
                }

            } catch (error) {

                if (!cancelled) {
                    setError(
                        error.response?.data?.message ||
                        "Unable to load dashboard data."
                    );
                }

            } finally {

                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchDashboardData();

        return () => {
            cancelled = true;
        };

    }, []);


    // UNIQUE COLLABORATORS

    const currentUserId = String(
        user?._id || user?.id || ""
    );

    const collaboratorIds = new Set();

    [...projects, ...sharedProjects].forEach((project) => {

        [
            project.owner,
            ...(project.members || [])
        ].filter(Boolean).forEach((member) => {

            const id = String(member._id || member);

            if (id !== currentUserId) {
                collaboratorIds.add(id);
            }

        });
    });


    // ROOM MODALS

    const closeCreateRoom = useCallback(() => {
        setShowCreateRoom(false);
    }, []);

    const closeJoinRoom = useCallback(() => {
        setShowJoinRoom(false);
    }, []);

    const handleJoinRoom = (roomCode) => {
        navigate(`/join/${roomCode}`);
    };


    // DASHBOARD STATISTICS

    const stats = [

        {
            title: "My Projects",
            value: loading || error ? "—" : projects.length,
            icon: FolderCode,
            color: "text-violet-400",
            background: "bg-violet-500/10",
            description: "Total coding projects"
        },

        {
            title: "Active Rooms",
            value: "—",
            icon: Terminal,
            color: "text-green-400",
            background: "bg-green-500/10",
            description: "Room integration pending"
        },

        {
            title: "Collaborators",
            value: loading || error ? "—" : collaboratorIds.size,
            icon: Users,
            color: "text-blue-400",
            background: "bg-blue-500/10",
            description: "Unique project collaborators"
        },

        {
            title: "Shared Projects",
            value: loading || error ? "—" : sharedProjects.length,
            icon: Share2,
            color: "text-orange-400",
            background: "bg-orange-500/10",
            description: "Projects shared with you"
        }

    ];


    return (
        <div className="space-y-8">

            {/* Welcome Banner */}

            <WelcomeBanner />


            {/* Project Action */}

            <div className="flex flex-wrap items-center justify-between gap-4">

                <h2 className="text-xl font-semibold">
                    Your Workspace
                </h2>

                <Link
                    to="/dashboard/projects"
                    className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold transition hover:bg-violet-500"
                >
                    <Plus size={19} />
                    New Project
                </Link>

            </div>


            {/* Quick Actions */}

            <QuickActions
                onCreateRoom={() => setShowCreateRoom(true)}
                onJoinRoom={() => setShowJoinRoom(true)}
            />


            {/* Statistics */}

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

                {stats.map((stat) => (
                    <StatsCard
                        key={stat.title}
                        {...stat}
                    />
                ))}

            </div>


            {/* Dashboard Error */}

            {error && (

                <div
                    role="alert"
                    className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
                >

                    <AlertCircle size={20} />

                    {error}

                </div>

            )}


            {/* Recent Projects */}

            {loading ? (

                <div className="flex items-center justify-center py-12">

                    <LoaderCircle
                        size={32}
                        className="animate-spin text-violet-400"
                    />

                </div>

            ) : !error && (

                <RecentProjects projects={projects} />

            )}


            {/* Recent Activity */}

            <RecentActivity activities={activities} />


            {/* Room Modals */}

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