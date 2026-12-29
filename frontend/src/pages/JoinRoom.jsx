import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
    Users,
    ArrowRight,
    ArrowLeft,
    LoaderCircle,
    AlertCircle
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";

export default function JoinRoom() {
    const { roomCode } = useParams();
    const { user, loading } = useAuth();

    const validCode = /^[A-Z0-9]{8}$/i.test(roomCode || "");

    const normalizedCode = roomCode?.toUpperCase() || "";

    const redirectPath = `/join/${normalizedCode}`;

    const redirectQuery =
        `?redirect=${encodeURIComponent(redirectPath)}`;

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#080b16] text-white">
                <LoaderCircle
                    size={40}
                    className="animate-spin text-violet-400"
                />
            </div>
        );
    }

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080b16] p-5 text-white">

            <div className="pointer-events-none absolute h-96 w-96 rounded-full bg-violet-600/15 blur-[120px]" />

            <motion.div
                initial={{ opacity: 0, y: 25, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#111525] p-8 text-center"
            >
                {!validCode ? (
                    <>
                        <AlertCircle
                            size={42}
                            className="mx-auto mb-5 text-red-400"
                        />

                        <h1 className="text-2xl font-bold">
                            Invalid Invitation
                        </h1>

                        <p className="mt-3 text-slate-400">
                            This room code is invalid.
                        </p>

                        <Link
                            to={user ? "/dashboard" : "/"}
                            className="mt-6 flex items-center justify-center gap-2 text-violet-400"
                        >
                            <ArrowLeft size={17} />

                            Go Back
                        </Link>
                    </>
                ) : (
                    <>
                        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-violet-500/10">
                            <Users
                                size={36}
                                className="text-violet-400"
                            />
                        </div>

                        <h1 className="text-3xl font-bold">
                            You've been invited!
                        </h1>

                        <p className="mt-3 text-slate-400">
                            Join a collaborative coding workspace.
                        </p>

                        <div className="my-6 rounded-xl border border-white/10 bg-[#080b16] p-5">
                            <p className="text-xs text-slate-500">
                                ROOM CODE
                            </p>

                            <p className="mt-2 font-mono text-2xl font-bold tracking-widest text-violet-400">
                                {normalizedCode}
                            </p>
                        </div>

                        {!user ? (
                            <>
                                <Link
                                    to={`/login${redirectQuery}`}
                                    className="flex items-center justify-center gap-3 rounded-xl bg-violet-600 py-3.5 font-semibold hover:bg-violet-500"
                                >
                                    Login to Join

                                    <ArrowRight size={18} />
                                </Link>

                                <Link
                                    to={`/register${redirectQuery}`}
                                    className="mt-5 block text-sm text-violet-400"
                                >
                                    Create an Account
                                </Link>
                            </>
                        ) : (
                            <>
                                <p className="mb-5 text-sm text-slate-400">
                                    Joining as {user.name}
                                </p>

                                <button
                                    disabled
                                    className="w-full rounded-xl bg-violet-600 py-3.5 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Join Workspace
                                </button>

                                <p className="mt-3 text-xs text-slate-500">
                                    Room joining will be available after backend integration.
                                </p>
                            </>
                        )}

                        <Link
                            to={user ? "/dashboard" : "/"}
                            className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white"
                        >
                            <ArrowLeft size={16} />

                            Go Back
                        </Link>
                    </>
                )}
            </motion.div>

        </div>
    );
}