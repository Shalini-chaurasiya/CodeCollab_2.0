import { memo, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    Globe,
    Search,
    RefreshCw,
    LoaderCircle
} from "lucide-react";

import roomService from "../services/roomService.js";
import RoomCard from "../components/rooms/RoomCard.jsx";

const PublicRoomCard = memo(RoomCard);

export default function PublicRooms() {
    const navigate = useNavigate();

    const [rooms, setRooms] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [joining, setJoining] = useState(null);
    const [error, setError] = useState("");

    const fetchRooms = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await roomService.getPublicRooms();

            setRooms(
                response.data?.rooms ||
                response.rooms ||
                []
            );
        } catch {
            setError("Unable to load public rooms.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(fetchRooms, 0);
        return () => clearTimeout(timer);
    }, [fetchRooms]);

    const handleJoin = useCallback(async (room) => {
        setJoining(room._id);
        setError("");

        try {
            await roomService.joinPublicRoom(room._id);

            navigate(`/dashboard/rooms/${room._id}`);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to join room."
            );
        } finally {
            setJoining(null);
        }
    }, [navigate]);

    const [query, setQuery] = useState("");
    useEffect(() => {
        const timer = setTimeout(() => setQuery(search.toLowerCase()), 150);
        return () => clearTimeout(timer);
    }, [search]);

    const filteredRooms = rooms.filter(room =>
        `${room.name} ${room.language}`
            .toLowerCase()
            .includes(query)
    );

    return (
        <div className="space-y-7">

            <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                    <h1 className="flex items-center gap-3 text-3xl font-bold text-white">
                        <Globe className="text-violet-400" size={30} />
                        Public Rooms
                    </h1>

                    <p className="mt-2 text-slate-400">
                        Discover coding sessions and collaborate with developers.
                    </p>
                </div>

                <button
                    onClick={fetchRooms}
                    disabled={loading || joining !== null}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-slate-300 disabled:opacity-50"
                >
                    <RefreshCw size={18} />
                    Refresh
                </button>

            </div>

            <div className="relative">

                <Search
                    size={20}
                    className="absolute left-4 top-3.5 text-slate-500"
                />

                <input
                    value={search}
                    aria-label="Search public rooms"
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search rooms or programming languages..."
                    className="w-full rounded-xl border border-white/10 bg-[#111525] py-3 pl-12 pr-4 text-white outline-none focus:border-violet-500"
                />

            </div>

            {error && (
                <div className="rounded-xl bg-red-500/10 p-4 text-red-400">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex justify-center py-20">
                    <LoaderCircle size={35} className="animate-spin text-violet-400" />
                </div>
            ) : filteredRooms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">

                    <Globe size={45} className="mx-auto mb-4 text-violet-400" />

                    <h3 className="text-xl font-semibold text-white">
                        No public rooms found
                    </h3>

                </div>
            ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">

                    {filteredRooms.map(room => (
                        <PublicRoomCard
                            key={room._id}
                            room={room}
                            onOpen={handleJoin}
                            disabled={joining !== null}
                            actionLabel={
                                joining === room._id
                                    ? "Joining..."
                                    : "Join Room"
                            }
                        />
                    ))}

                </div>
            )}

        </div>
    );
}