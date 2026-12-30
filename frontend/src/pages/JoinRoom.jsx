
import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
    Users,
    ArrowRight,
    LoaderCircle,
    Clock,
    AlertCircle
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import roomService from "../services/roomService.js";

export default function JoinRoom() {
    const { roomCode } = useParams();
    const navigate = useNavigate();

    const { user, loading: authLoading } = useAuth();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [pending, setPending] = useState(false);
    const [pendingRoomId, setPendingRoomId] = useState(null);

    const code = (roomCode || "").toUpperCase();
    const validCode = /^(?:[A-Z0-9]{8}|[A-F0-9]{32})$/.test(code);

    const redirectQuery = encodeURIComponent(`/join/${code}`);

    const handleJoin = async () => {
        setLoading(true);
        setError("");

        try {
            const response = await roomService.joinRoom(code);
            const result = response.data || response;

            if (response.status === "pending" || result.status === "pending") {
                setPending(true);
                setPendingRoomId(result.roomId || response.roomId);
                return;
            }

            const room = result.room || response.room;

            if (!room?._id) {
                throw new Error("Invalid room response.");
            }

            navigate(`/dashboard/rooms/${room._id}`, {
                replace: true
            });

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to join room."
            );
        } finally {
            setLoading(false);
        }
    };

    const checkApproval = async () => {
        if (!pendingRoomId) return;

        setLoading(true);
        setError("");

        try {
            await roomService.getRoomById(pendingRoomId);

            navigate(`/dashboard/rooms/${pendingRoomId}`, {
                replace: true
            });

        } catch (error) {
            if ([403, 404].includes(error.response?.status)) {
                setError("Room access has not been granted yet.");
            } else {
                setError("Unable to check your request.");
            }
        } finally {
            setLoading(false);
        }
    };

    if (authLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#0b0e19]">
                <LoaderCircle
                    size={40}
                    className="animate-spin text-violet-400"
                />
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#0b0e19] p-5 text-white">

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111525] p-8 text-center"
            >

                <Link
                    to="/"
                    className="text-xl font-bold text-violet-400"
                >
                    CodeCollab.
                </Link>

                <div className="mx-auto my-7 flex h-20 w-20 items-center justify-center rounded-2xl bg-violet-500/10">

                    {pending ? (
                        <Clock size={38} className="text-amber-400" />
                    ) : (
                        <Users size={38} className="text-violet-400" />
                    )}

                </div>

                {!validCode ? (
                    <>
                        <h1 className="text-2xl font-bold">
                            Invalid Invitation
                        </h1>

                        <p className="mt-3 text-slate-400">
                            Please request a valid room invitation from the host.
                        </p>
                    </>
                ) : (
                    <>
                        <h1 className="text-3xl font-bold">
                            {pending
                                ? "Awaiting Approval"
                                : "You're Invited!"}
                        </h1>

                        <p className="mt-3 text-sm text-slate-400">
                            {pending
                                ? "The room host must approve your request before you can enter."
                                : "Join a collaborative coding room on CodeCollab."}
                        </p>

                        <div className="my-6 rounded-xl border border-violet-500/20 bg-violet-500/10 p-4">

                            <p className="mb-2 text-xs text-slate-400">
                                ROOM CODE
                            </p>

                            <span className="font-mono text-2xl font-bold tracking-widest text-violet-400">
                                {code}
                            </span>

                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="mb-5 flex items-center gap-2 rounded-xl bg-red-500/10 p-3 text-left text-sm text-red-400"
                            >
                                <AlertCircle size={19} />
                                {error}
                            </div>
                        )}

                        {!user ? (
                            <div className="space-y-3">

                                <Link
                                    to={`/login?redirect=${redirectQuery}`}
                                    className="block rounded-xl bg-violet-600 py-3.5 font-semibold"
                                >
                                    Sign In to Join
                                </Link>

                                <Link
                                    to={`/register?redirect=${redirectQuery}`}
                                    className="block rounded-xl border border-white/10 py-3.5"
                                >
                                    Create an Account
                                </Link>

                            </div>
                        ) : pending ? (
                            <div className="space-y-3">

                                <button
                                    onClick={checkApproval}
                                    disabled={loading || !pendingRoomId}
                                    className="w-full rounded-xl bg-violet-600 py-3.5 font-semibold disabled:opacity-50"
                                >
                                    {loading ? "Checking..." : "Check Approval"}
                                </button>

                                <button
                                    onClick={handleJoin}
                                    disabled={loading}
                                    className="w-full rounded-xl border border-white/10 py-3 text-sm text-slate-300 disabled:opacity-50"
                                >
                                    Resubmit Request
                                </button>

                            </div>
                        ) : (
                            <button
                                onClick={handleJoin}
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-3 rounded-xl bg-violet-600 py-3.5 font-semibold hover:bg-violet-500 disabled:opacity-50"
                            >
                                {loading ? (
                                    <LoaderCircle
                                        size={20}
                                        className="animate-spin"
                                    />
                                ) : (
                                    <>
                                        Join Room
                                        <ArrowRight size={19} />
                                    </>
                                )}
                            </button>
                        )}
                    </>
                )}

                <Link
                    to={user ? "/dashboard" : "/"}
                    className="mt-6 block text-sm text-slate-400 hover:text-white"
                >
                    Back to {user ? "Dashboard" : "Home"}
                </Link>

            </motion.div>
        </div>
    );
}