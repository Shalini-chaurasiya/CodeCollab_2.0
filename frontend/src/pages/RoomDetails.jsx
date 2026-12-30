import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
    ArrowLeft,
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
    const navigate = useNavigate();

    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [ending, setEnding] = useState(false);
    const [error, setError] = useState("");
    const [showShareModal, setShowShareModal] = useState(false);

    const fetchRoom = useCallback(async () => {
        setError("");

        try {
            const response = await roomService.getRoomById(roomId);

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
        setLoading(true);
        setRoom(null);
        fetchRoom();
    }, [fetchRoom]);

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

            <button
                onClick={() => navigate("/dashboard/rooms")}
                className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
                <ArrowLeft size={18} />
                Back to Rooms
            </button>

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

                <div className="flex flex-wrap gap-3">

                    <button
                        onClick={fetchRoom}
                        aria-label="Refresh room"
                        className="rounded-xl border border-white/10 p-3 text-slate-400 hover:text-white"
                    >
                        <RefreshCw size={19} />
                    </button>

                    {room.isHost && isActive && room.roomCode && (
                        <button
                            onClick={() => setShowShareModal(true)}
                            className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-white hover:bg-violet-500"
                        >
                            <Share2 size={18} />
                            Invite
                        </button>
                    )}

                    {room.isHost && isActive && (
                        <button
                            onClick={handleEndRoom}
                            disabled={ending}
                            className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                        >
                            <LogOut size={18} />
                            {ending ? "Ending..." : "End Room"}
                        </button>
                    )}

                </div>

            </div>

            {error && (
                <div className="rounded-xl bg-red-500/10 p-4 text-red-400">
                    {error}
                </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">

                <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                    <Users className="mb-3 text-violet-400" />

                    <p className="text-sm text-slate-400">
                        Room Members
                    </p>

                    <h3 className="mt-1 text-2xl font-bold text-white">
                        {participantCount}
                    </h3>

                </div>

                <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                    <ShieldCheck className="mb-3 text-violet-400" />

                    <p className="text-sm text-slate-400">
                        Visibility
                    </p>

                    <h3 className="mt-1 text-xl font-bold capitalize text-white">
                        {room.visibility}
                    </h3>

                </div>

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

            <div className="grid gap-6 xl:grid-cols-4">

                <div className="flex min-h-[450px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#111525] p-6 text-center xl:col-span-3">

                    <div className="mb-5 rounded-2xl bg-violet-500/10 p-5">
                        <Code2 size={45} className="text-violet-400" />
                    </div>

                    <h2 className="text-2xl font-semibold text-white">
                        {isActive
                            ? "Collaborative Workspace"
                            : "This Room Has Ended"}
                    </h2>

                    <p className="mt-3 max-w-md text-sm text-slate-400">
                        {isActive
                            ? "The real-time code editor will be available in the next phase."
                            : "The host has ended this collaboration session."}
                    </p>

                </div>

                <div className="space-y-5">

                    <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

                        <h2 className="mb-4 flex items-center gap-2 font-semibold text-white">
                            <Users size={20} className="text-violet-400" />
                            Room Information
                        </h2>

                        <div className="space-y-4 text-sm">

                            <div>
                                <p className="text-slate-500">Your Role</p>
                                <p className="mt-1 text-violet-400">
                                    {room.isHost ? "Host" : "Participant"}
                                </p>
                            </div>

                            <div>
                                <p className="text-slate-500">Language</p>
                                <p className="mt-1 text-white">
                                    {room.language}
                                </p>
                            </div>

                            <div>
                                <p className="text-slate-500">Members</p>
                                <p className="mt-1 text-white">
                                    {participantCount}
                                </p>
                            </div>

                            {room.isHost && isActive && room.roomCode && (
                                <div>
                                    <p className="text-slate-500">Room Code</p>
                                    <p className="mt-1 font-mono tracking-widest text-violet-400">
                                        {room.roomCode}
                                    </p>
                                </div>
                            )}

                        </div>

                    </div>

                    {room.isHost && isActive && room.visibility === "restricted" && (
                        <JoinRequests
                            roomId={roomId}
                            onUpdated={fetchRoom}
                        />
                    )}

                </div>

            </div>

            {showShareModal && isActive && room.roomCode && (
                <ShareRoomModal
                    roomCode={room.roomCode}
                    onClose={() => setShowShareModal(false)}
                />
            )}

        </div>
    );
}