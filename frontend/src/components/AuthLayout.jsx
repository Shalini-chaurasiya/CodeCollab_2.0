import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import {
    Code2,
    Users,
    Zap,
    GitBranch,
    ArrowLeft
} from "lucide-react";

export default function AuthLayout({ children }) {
    const reducedMotion = useReducedMotion();

    return (
        <div className="relative min-h-screen overflow-hidden bg-[#080b16] text-white">

            {/* Animated background */}
            <motion.div
                animate={
                    reducedMotion
                        ? {}
                        : {
                            x: [0, 80, 0],
                            y: [0, 50, 0],
                            scale: [1, 1.2, 1]
                        }
                }
                transition={{
                    duration: 12,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
                className="pointer-events-none absolute left-0 top-0 h-96 w-96 rounded-full bg-violet-600/20 blur-[130px]"
            />

            <div className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-pink-600/10 blur-[130px]" />

            <div className="relative grid min-h-screen lg:grid-cols-2">

                {/* Left section */}
                <div className="grid-background relative hidden flex-col overflow-hidden border-r border-white/10 px-10 py-10 xl:px-16 lg:flex">

                    <Link
                        to="/"
                        className="mb-10 flex w-fit shrink-0 items-center gap-3"
                    >
                        <div className="rounded-xl bg-violet-600 p-3">
                            <Code2 size={26} />
                        </div>

                        <span className="text-2xl font-bold">
                            Code
                            <span className="text-violet-400">
                                Collab
                            </span>
                        </span>
                    </Link>

                    <motion.div
                        className="mt-auto" initial={{ opacity: 0, x: -30 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.7 }}
                    >
                        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-300">
                            Your collaborative workspace
                        </span>

                        <h1 className="mt-8 text-5xl font-bold leading-tight xl:text-6xl">
                            Great code is
                            <br />

                            <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
                                built together.
                            </span>
                        </h1>

                        <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-400">
                            Connect with developers, collaborate in real
                            time and turn your ideas into extraordinary
                            software.
                        </p>
                    </motion.div>

                    {/* Floating code window */}
                    <motion.div
                        animate={
                            reducedMotion
                                ? {}
                                : { y: [0, -12, 0] }
                        }
                        transition={{
                            duration: 5,
                            repeat: Infinity,
                            ease: "easeInOut"
                        }}
                        className="relative mt-12 max-w-lg rounded-2xl border border-violet-500/30 bg-[#111525] shadow-2xl shadow-violet-900/20"
                    >
                        <div className="flex items-center gap-2 border-b border-white/10 p-4">
                            <span className="h-3 w-3 rounded-full bg-red-500" />
                            <span className="h-3 w-3 rounded-full bg-yellow-500" />
                            <span className="h-3 w-3 rounded-full bg-green-500" />

                            <span className="ml-4 text-xs text-slate-400">
                                workspace.js
                            </span>
                        </div>

                        <div className="space-y-3 p-6 font-mono text-sm">
                            <p className="text-slate-500">
                                // Build something amazing
                            </p>

                            <p>
                                <span className="text-violet-400">
                                    const
                                </span>{" "}
                                team = [
                                <span className="text-green-400">
                                    "you", "friends"
                                </span>
                                ];
                            </p>

                            <p className="text-blue-300">
                                team.collaborate();
                            </p>

                            <p className="text-pink-400">
                                buildTogether();
                            </p>

                            <p className="text-green-400">
                                ✓ Ready to collaborate
                            </p>
                        </div>
                    </motion.div>

                    {/* Feature highlights */}
                    <div className="mb-auto mt-10 flex flex-wrap gap-6 text-sm text-slate-400">

                        <div className="flex items-center gap-2">
                            <Users size={18} className="text-violet-400" />
                            Collaboration
                        </div>

                        <div className="flex items-center gap-2">
                            <Zap size={18} className="text-yellow-400" />
                            Real-time
                        </div>

                        <div className="flex items-center gap-2">
                            <GitBranch size={18} className="text-green-400" />
                            Shared projects
                        </div>
                    </div>
                </div>

                {/* Right section */}
                <div className="relative flex min-h-screen items-center justify-center px-6 py-24">

                    <Link
                        to="/"
                        className="absolute left-6 top-8 flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
                    >
                        <ArrowLeft size={17} />
                        Back to Home
                    </Link>

                    <motion.div
                        initial={{ opacity: 0, y: 25 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        className="w-full max-w-md"
                    >
                        {children}
                    </motion.div>
                </div>
            </div>
        </div>
    );
}