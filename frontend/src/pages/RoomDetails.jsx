import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
    ArrowLeft,
    ArrowRight,
    Code2,
    Users,
    Video,
    Share2,
    LogOut,
    LoaderCircle,
    ShieldCheck,
    RefreshCw
} from "lucide-react";

import roomService from "../services/roomService.js";

import ShareRoomModal from "../components/rooms/ShareRoomModal.jsx";
import JoinRequests from "../components/rooms/JoinRequests.jsx";


export default function RoomDetails() {

    const { roomId } = useParams();
    return <RoomDetailsView key={roomId} roomId={roomId} />;
}

function RoomDetailsView({ roomId }) {
    const navigate = useNavigate();

    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [ending, setEnding] = useState(false);
    const [error, setError] = useState("");

    const [showShareModal, setShowShareModal] = useState(false);


    // Fetch Room Details

    const fetchRoom = useCallback(async () => {

        try {

            const response = await roomService.getRoomById(roomId);
            setError("");

            setRoom(response.data?.room || response.room);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to load room."
            );

        } finally {

            setLoading(false);
        }

    }, [roomId]);


    useEffect(() => {
        let cancelled = false;
        queueMicrotask(() => {
            if (!cancelled) fetchRoom();
        });
        return () => { cancelled = true; };
    }, [fetchRoom]);


    // Open Coding Workspace

    const handleOpenWorkspace = () => {

        if (room?.status !== "active" || ending) {
            return;
        }

        navigate(`/dashboard/rooms/${roomId}/workspace`);
    };


    // End Room

    const handleEndRoom = async () => {

        const confirmed = window.confirm(
            "Are you sure you want to end this room?"
        );

        if (!confirmed) return;

        setEnding(true);
        setError("");

        try {

            await roomService.endRoom(roomId);

            await fetchRoom();

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to end room."
            );

        } finally {

            setEnding(false);
        }
    };


    // Loading State

    if (loading) {

        return (
            <div className="flex justify-center py-20">

                <LoaderCircle
                    size={40}
                    className="animate-spin text-violet-400"
                />

            </div>
        );
    }


    // Error State

    if (!room) {

        return (
            <div className="rounded-2xl border border-white/10 p-8 text-center">

                <p className="text-red-400">
                    {error || "Room not found."}
                </p>

                <button
                    onClick={() => navigate("/dashboard/rooms")}
                    className="mt-5 rounded-xl bg-violet-600 px-5 py-3 text-white"
                >
                    Back to Rooms
                </button>

            </div>
        );
    }


    const isActive = room.status === "active";

    const participantCount =
        room.participantCount ?? room.participants?.length ?? 0;


    return (
        <div className="space-y-6">

            {/* Back Button */}

            <button
                onClick={() => navigate("/dashboard/rooms")}
                className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
                <ArrowLeft size={18} />

                Back to Rooms

            </button>


            {/* Room Header */}

            <div className="flex flex-wrap items-center justify-between gap-4">

                <div>

                    <div className="flex flex-wrap items-center gap-3">

                        <h1 className="text-3xl font-bold text-white">
                            {room.name}
                        </h1>

                        <span className={`rounded-full px-3 py-1 text-xs ${
                            isActive
                                ? "bg-emerald-500/10 text-emerald-400"
                                : "bg-slate-500/10 text-slate-400"
                        }`}>

                            {isActive ? "Active" : "Ended"}

                        </span>

                    </div>

                    <p className="mt-2 capitalize text-slate-400">

                        {room.language} · {room.visibility} Room

                    </p>

                </div>


                {/* Room Actions */}

                <div className="flex flex-wrap gap-3">

                    <button
                        onClick={fetchRoom}
                        aria-label="Refresh room"
                        disabled={ending}
                        className="rounded-xl border border-white/10 p-3 text-slate-400 hover:text-white disabled:opacity-50"
                    >
                        <RefreshCw size={19} />
                    </button>


                    {/* Invite Collaborators */}

                    {room.isHost && isActive && room.roomCode && (

                        <button
                            onClick={() => setShowShareModal(true)}
                            disabled={ending}
                            className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-white hover:bg-violet-500 disabled:opacity-50"
                        >
                            <Share2 size={18} />

                            Invite

                        </button>

                    )}


                    {/* End Room */}

                    {room.isHost && isActive && (

                        <button
                            onClick={handleEndRoom}
                            disabled={ending}
                            className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                        >

                            {ending ? (

                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />

                            ) : (

                                <LogOut size={18} />

                            )}

                            {ending ? "Ending..." : "End Room"}

                        </button>

                    )}

                </div>

            </div>


            {/* Error Message */}

            {error && (

                <div
                    role="alert"
                    className="rounded-xl bg-red-500/10 p-4 text-red-400"
                >
                    {error}
                </div>

            )}


            {/* Room Statistics */}

            <div className="grid gap-4 sm:grid-cols-3">

                {/* Members */}

                <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                    <Users className="mb-3 text-violet-400" />

                    <p className="text-sm text-slate-400">
                        Room Members
                    </p>

                    <h3 className="mt-1 text-2xl font-bold text-white">
                        {participantCount}
                    </h3>

                </div>


                {/* Visibility */}

                <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                    <ShieldCheck className="mb-3 text-violet-400" />

                    <p className="text-sm text-slate-400">
                        Visibility
                    </p>

                    <h3 className="mt-1 text-xl font-bold capitalize text-white">
                        {room.visibility}
                    </h3>

                </div>


                {/* Video Call Setting */}

                <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                    <Video className="mb-3 text-violet-400" />

                    <p className="text-sm text-slate-400">
                        Video Call Setting
                    </p>

                    <h3 className="mt-1 text-xl font-bold text-white">

                        {room.videoEnabled ? "Enabled" : "Disabled"}

                    </h3>

                </div>

            </div>


            {/* Main Content */}

            <div className="grid gap-6 xl:grid-cols-4">


                {/* Collaborative Coding Workspace */}

                <div className="flex min-h-[450px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#111525] p-6 text-center xl:col-span-3">

                    <div className="mb-6 rounded-2xl border border-violet-500/20 bg-violet-500/10 p-6">

                        <Code2
                            size={48}
                            className="text-violet-400"
                        />

                    </div>

                    <h2 className="text-2xl font-semibold text-white">

                        {isActive
                            ? "Collaborative Workspace"
                            : "This Room Has Ended"}

                    </h2>

                    <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">

                        {isActive
                            ? "Open your coding workspace to create files, write code and build your project."
                            : "The host has ended this collaboration session."}

                    </p>


                    {!isActive && (
                        <button
                            className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-white"
                            onClick={() => navigate("/dashboard/rooms/" + roomId + "/workspace")}
                        >
                            View chat history
                        </button>
                    )}

                    {/* Workspace Button */}

                    {isActive && (

                        <button
                            onClick={handleOpenWorkspace}
                            disabled={ending}
                            className="mt-8 flex items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-7 py-3.5 font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:brightness-110 disabled:opacity-50"
                        >

                            <Code2 size={20} />

                            Open Workspace

                            <ArrowRight size={19} />

                        </button>

                    )}


                    {isActive && (

                        <p className="mt-4 text-xs text-slate-500">

                            Files are currently stored temporarily in the editor.

                        </p>

                    )}

                </div>


                {/* Right Sidebar */}

                <div className="space-y-5">


                    {/* Room Information */}

                    <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                        <h2 className="mb-4 flex items-center gap-2 font-semibold text-white">

                            <Users
                                size={20}
                                className="text-violet-400"
                            />

                            Room Information

                        </h2>

                        <div className="space-y-4 text-sm">


                            {/* User Role */}

                            <div>

                                <p className="text-slate-500">
                                    Your Role
                                </p>

                                <p className="mt-1 text-violet-400">

                                    {room.isHost ? "Host" : "Participant"}

                                </p>

                            </div>


                            {/* Programming Language */}

                            <div>

                                <p className="text-slate-500">
                                    Language
                                </p>

                                <p className="mt-1 text-white">
                                    {room.language}
                                </p>

                            </div>


                            {/* Members */}

                            <div>

                                <p className="text-slate-500">
                                    Members
                                </p>

                                <p className="mt-1 text-white">
                                    {participantCount}
                                </p>

                            </div>


                            {/* Room Code */}

                            {room.isHost && isActive && room.roomCode && (

                                <div>

                                    <p className="text-slate-500">
                                        Room Code
                                    </p>

                                    <p className="mt-1 font-mono tracking-widest text-violet-400">
                                        {room.roomCode}
                                    </p>

                                </div>

                            )}

                        </div>

                    </div>


                    {/* Restricted Room Join Requests */}

                    {room.isHost && isActive && room.visibility === "restricted" && (

                        <JoinRequests
                            roomId={roomId}
                            onUpdated={fetchRoom}
                        />

                    )}

                </div>

            </div>


            {/* Share Room Modal */}

            {showShareModal && isActive && room.roomCode && (

                <ShareRoomModal
                    roomCode={room.roomCode}
                    onClose={() => setShowShareModal(false)}
                />

            )}

        </div>
    );
}