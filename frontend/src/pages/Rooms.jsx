import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    Plus,
    LogIn,
    Search,
    Users,
    LoaderCircle
} from "lucide-react";

import roomService from "../services/roomService.js";

import RoomCard from "../components/rooms/RoomCard.jsx";
import CreateRoomModal from "../components/rooms/CreateRoomModal.jsx";
import JoinRoomModal from "../components/rooms/JoinRoomModal.jsx";

export default function Rooms() {
    const navigate = useNavigate();

    const [rooms, setRooms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showJoinModal, setShowJoinModal] = useState(false);

    const fetchRooms = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await roomService.getMyRooms();

            setRooms(
                response.data?.rooms ||
                response.rooms ||
                []
            );
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to load rooms."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(fetchRooms, 0);
        return () => clearTimeout(timer);
    }, [fetchRooms]);

    const filteredRooms = rooms.filter(room => {
        const matchesSearch = room.name
            .toLowerCase()
            .includes(search.toLowerCase());

        const matchesFilter =
            filter === "all" ||
            room.status === filter;

        return matchesSearch && matchesFilter;
    });

    return (
        <div className="space-y-7">

            <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                    <h1 className="text-3xl font-bold text-white">
                        My Rooms
                    </h1>

                    <p className="mt-2 text-slate-400">
                        Manage your collaboration rooms.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">

                    <button
                        onClick={() => setShowJoinModal(true)}
                        className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-slate-300 hover:bg-white/10"
                    >
                        <LogIn size={18} />
                        Join Room
                    </button>

                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-medium text-white hover:bg-violet-500"
                    >
                        <Plus size={20} />
                        Create Room
                    </button>

                </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">

                <div className="relative min-w-56 flex-1">

                    <Search
                        size={19}
                        className="absolute left-4 top-3.5 text-slate-500"
                    />

                    <input
                        placeholder="Search rooms..."
                        aria-label="Search rooms"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#111525] py-3 pl-12 pr-4 text-white outline-none focus:border-violet-500"
                    />

                </div>

                <select
                    value={filter}
                    aria-label="Filter rooms"
                    onChange={e => setFilter(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#111525] px-4 py-3 text-white outline-none"
                >
                    <option value="all">All Rooms</option>
                    <option value="active">Active Rooms</option>
                    <option value="ended">Ended Rooms</option>
                </select>

            </div>

            {loading ? (
                <div className="flex justify-center py-20">
                    <LoaderCircle className="animate-spin text-violet-400" size={35} />
                </div>
            ) : error ? (
                <div className="rounded-xl bg-red-500/10 p-5 text-red-400">
                    {error}

                    <button
                        onClick={fetchRooms}
                        className="ml-4 underline"
                    >
                        Retry
                    </button>
                </div>
            ) : filteredRooms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">

                    <Users size={45} className="mx-auto mb-4 text-violet-400" />

                    <h3 className="text-xl font-semibold text-white">
                        No rooms found
                    </h3>

                    <p className="mt-2 text-sm text-slate-400">
                        Create or join a room to start collaborating.
                    </p>

                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="mt-5 rounded-xl bg-violet-600 px-5 py-3 text-white"
                    >
                        Create Room
                    </button>

                </div>
            ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">

                    {filteredRooms.map(room => (
                        <RoomCard
                            key={room._id}
                            room={room}
                            onOpen={() => navigate(
                                `/dashboard/rooms/${room._id}`
                            )}
                        />
                    ))}

                </div>
            )}

            {showCreateModal && (
                <CreateRoomModal
                    onClose={() => setShowCreateModal(false)}
                />
            )}

            {showJoinModal && (
                <JoinRoomModal
                    onClose={() => setShowJoinModal(false)}
                />
            )}

        </div>
    );
}