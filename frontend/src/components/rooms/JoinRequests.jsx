import { useCallback, useEffect, useState } from "react";

import {
    UserPlus,
    Check,
    X,
    RefreshCw,
    LoaderCircle
} from "lucide-react";

import roomService from "../../services/roomService.js";

export default function JoinRequests({ roomId, onUpdated }) {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(null);
    const [error, setError] = useState("");

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await roomService.getJoinRequests(roomId);

            setRequests(
                response.data?.requests ||
                response.requests ||
                []
            );
        } catch {
            setError("Unable to load join requests.");
        } finally {
            setLoading(false);
        }
    }, [roomId]);

    useEffect(() => {
        const timer = setTimeout(fetchRequests, 0);
        return () => clearTimeout(timer);
    }, [fetchRequests]);

    const handleRequest = async (userId, approve) => {
        setProcessing(userId);
        setError("");

        try {
            if (approve) {
                await roomService.approveJoinRequest(roomId, userId);
            } else {
                await roomService.rejectJoinRequest(roomId, userId);
            }

            setRequests(prev =>
                prev.filter(request => request._id !== userId)
            );

            if (onUpdated) {
                await onUpdated();
            }

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to process request."
            );
        } finally {
            setProcessing(null);
        }
    };

    return (
        <div className="rounded-2xl border border-white/10 bg-[#111525] p-5">

            <div className="mb-5 flex items-center justify-between">

                <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                    <UserPlus size={21} className="text-violet-400" />
                    Join Requests
                </h2>

                <button
                    onClick={fetchRequests}
                    aria-label="Refresh join requests"
                    disabled={loading || processing !== null}
                    className="text-slate-400 hover:text-white disabled:opacity-50"
                >
                    <RefreshCw size={18} />
                </button>

            </div>

            {error && (
                <p className="mb-4 text-sm text-red-400">
                    {error}
                </p>
            )}

            {loading ? (
                <LoaderCircle
                    className="mx-auto animate-spin text-violet-400"
                />
            ) : requests.length === 0 ? (
                <p className="py-5 text-center text-sm text-slate-400">
                    No pending join requests.
                </p>
            ) : (
                <div className="space-y-3">

                    {requests.map(request => (
                        <div
                            key={request._id}
                            className="flex items-center gap-3 rounded-xl border border-white/10 p-3"
                        >

                            {request.avatar ? (
                                <img
                                    src={request.avatar}
                                    alt=""
                                    className="h-10 w-10 rounded-full object-cover"
                                />
                            ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/20 font-semibold text-violet-400">
                                    {request.name?.charAt(0).toUpperCase() || "U"}
                                </div>
                            )}

                            <div className="min-w-0 flex-1 truncate text-sm font-medium text-white">
                                {request.name}
                            </div>

                            <button
                                disabled={processing !== null}
                                onClick={() => handleRequest(request._id, true)}
                                aria-label={`Approve ${request.name}`}
                                className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                                <Check size={18} />
                            </button>

                            <button
                                disabled={processing !== null}
                                onClick={() => handleRequest(request._id, false)}
                                aria-label={`Reject ${request.name}`}
                                className="rounded-lg bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                            >
                                <X size={18} />
                            </button>

                        </div>
                    ))}

                </div>
            )}

        </div>
    );
}