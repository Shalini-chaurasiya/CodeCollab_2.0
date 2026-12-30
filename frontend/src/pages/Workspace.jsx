import useRoomPresence from "../hooks/useRoomPresence";
import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LoaderCircle, AlertCircle } from "lucide-react";
import roomService from "../services/roomService";
import WorkspaceContent from "../components/workspace/WorkspaceContent";

// Main Workspace Page

export default function Workspace() {
    const { roomId } = useParams();

    const navigate = useNavigate();

    const [room, setRoom] = useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");
    const presence = useRoomPresence(room?._id === roomId?.toLowerCase() ? room._id : null);

    useEffect(() => {
        let cancelled = false;

        const fetchRoom = async () => {
            setLoading(true);
            setError("");
            setRoom(null);

            try {
                const response = await roomService.getRoomById(roomId);

                const roomData = response.data?.room || response.room;

                if (!roomData?._id) {
                    throw new Error("Room not found.");
                }

                if (roomData.status !== "active") {
                    throw new Error("This collaboration room has ended.");
                }

                if (!cancelled) {
                    setRoom(roomData);
                }
            } catch (error) {
                if (!cancelled) {
                    setError(
                        error.response?.data?.message ||
                            error.message ||
                            "Unable to access workspace.",
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchRoom();

        return () => {
            cancelled = true;
        };
    }, [roomId]);

    // Loading

    if (loading || (room && room._id !== roomId?.toLowerCase())) {
        return (
            <div className="flex min-h-dvh items-center justify-center">
                <LoaderCircle size={40} className="animate-spin text-violet-400" />
            </div>
        );
    }

    // Error

    if (error || !room) {
        return (
            <div className="flex min-h-dvh flex-col items-center justify-center text-center">
                <AlertCircle size={45} className="mb-5 text-red-400" />

                <h2 className="text-xl font-semibold text-white">Unable to Open Workspace</h2>

                <p className="mt-3 text-slate-400">{error || "Room not found."}</p>

                <button
                    onClick={() => navigate("/dashboard/rooms")}
                    className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-white"
                >
                    Back to Rooms
                </button>
            </div>
        );
    }

    return <WorkspaceContent key={room._id} room={room} presence={presence} />;
}
