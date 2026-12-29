import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
    Code2,
    Files,
    Folder,
    Terminal,
    GitBranch,
    Users,
    Play,
    MousePointer2
} from "lucide-react";

const code = `import { collaborate } from "codecollab";

const developers = ["Alex", "Sarah", "John"];

async function buildTogether() {
    const room = await collaborate.createRoom();

    developers.forEach((developer) => {
        room.join(developer);
    });

    return "Great things are built together!";
}

buildTogether();`;

export default function EditorPreview() {
    const [text, setText] = useState("");
    const reducedMotion = useReducedMotion();

    useEffect(() => {
        if (reducedMotion) {
            setText(code);
            return;
        }

        let index = 0;

        const interval = setInterval(() => {
            index++;

            setText(code.slice(0, index));

            if (index >= code.length) {
                clearInterval(interval);
            }
        }, 35);

        return () => clearInterval(interval);
    }, [reducedMotion]);

    return (
        <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8 }}
            className="relative mx-auto w-full max-w-5xl"
        >
            {/* Background glow */}
            <div className="absolute -inset-8 rounded-full bg-violet-600/20 blur-[100px]" />

            <div className="relative overflow-hidden rounded-2xl border border-violet-500/30 bg-[#101321] shadow-2xl">

                {/* Window header */}
                <div className="flex items-center justify-between border-b border-white/10 bg-[#171a2b] px-4 py-3">

                    <div className="flex gap-2">
                        <span className="h-3 w-3 rounded-full bg-red-500" />
                        <span className="h-3 w-3 rounded-full bg-yellow-500" />
                        <span className="h-3 w-3 rounded-full bg-green-500" />
                    </div>

                    <span className="text-xs text-slate-400">
                        CodeCollab — Workspace
                    </span>

                    <div className="flex items-center gap-2 text-xs text-green-400">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-green-400" />
                        Live
                    </div>
                </div>

                <div className="flex min-h-[350px]">

                    {/* Activity bar */}
                    <div className="hidden flex-col items-center gap-6 border-r border-white/10 bg-[#0d101c] p-4 sm:flex">
                        <Files size={20} className="text-violet-400" />
                        <GitBranch size={20} className="text-slate-500" />
                        <Users size={20} className="text-slate-500" />
                        <Terminal size={20} className="text-slate-500" />
                    </div>

                    {/* File explorer */}
                    <div className="hidden w-44 border-r border-white/10 p-4 text-left md:block">

                        <p className="mb-5 text-xs font-semibold text-slate-500">
                            EXPLORER
                        </p>

                        <div className="mb-4 flex items-center gap-2 text-sm">
                            <Folder size={16} className="text-violet-400" />
                            codecollab
                        </div>

                        {["index.js", "app.js", "package.json"].map((file) => (
                            <div
                                key={file}
                                className={`mb-2 flex items-center gap-2 rounded-md p-2 text-xs ${
                                    file === "index.js"
                                        ? "bg-violet-500/15 text-violet-300"
                                        : "text-slate-400"
                                }`}
                            >
                                <Code2 size={14} />
                                {file}
                            </div>
                        ))}
                    </div>

                    {/* Editor */}
                    <div className="relative min-w-0 flex-1">

                        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                            <span className="text-xs text-yellow-300">
                                JS &nbsp; index.js
                            </span>

                            <Play size={16} className="text-green-400" />
                        </div>

                        <div className="overflow-x-auto p-5 text-left">
                            <pre className="min-h-[300px] font-mono text-xs leading-7 text-violet-300 sm:text-sm">
                                {text}

                                <span className="animate-pulse text-white">
                                    |
                                </span>
                            </pre>
                        </div>

                        {/* Animated developer cursor */}
                        <motion.div
                            animate={
                                reducedMotion
                                    ? {}
                                    : {
                                        x: [0, 30, -20, 0],
                                        y: [0, 45, 20, 0]
                                    }
                            }
                            transition={{
                                duration: 7,
                                repeat: Infinity
                            }}
                            className="pointer-events-none absolute right-12 top-32 hidden text-pink-400 md:block"
                        >
                            <MousePointer2 size={20} fill="currentColor" />

                            <span className="rounded bg-pink-500 px-2 py-1 text-xs text-white">
                                Sarah
                            </span>
                        </motion.div>
                    </div>
                </div>

                {/* Terminal */}
                <div className="border-t border-white/10 bg-[#0b0e19] p-4 text-left font-mono text-xs">

                    <div className="mb-3 flex items-center gap-2 text-slate-500">
                        <Terminal size={14} />
                        TERMINAL
                    </div>

                    <p className="text-green-400">
                        ✓ Connected to collaboration server
                    </p>

                    <p className="mt-1 text-slate-400">
                        ✓ 3 developers in workspace
                    </p>
                </div>

                {/* Status bar */}
                <div className="flex items-center justify-between bg-violet-700 px-4 py-2 text-xs">
                    <span className="flex items-center gap-2">
                        <GitBranch size={13} /> main
                    </span>

                    <span>JavaScript · UTF-8</span>
                </div>
            </div>

            {/* Floating collaboration notification */}
            <motion.div
                animate={reducedMotion ? {} : { y: [0, -12, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute -right-5 top-20 hidden rounded-xl border border-white/10 bg-[#1a2035] p-4 shadow-xl lg:block"
            >
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-pink-600">
                        S
                    </div>

                    <div className="text-left">
                        <p className="text-sm font-semibold">Sarah joined</p>
                        <p className="text-xs text-slate-400">Editing index.js</p>
                    </div>
                </div>
            </motion.div>

            {/* Active developers */}
            <motion.div
                animate={reducedMotion ? {} : { y: [0, 12, 0] }}
                transition={{ duration: 5, repeat: Infinity }}
                className="absolute -bottom-5 -left-5 hidden items-center gap-3 rounded-xl border border-white/10 bg-[#1a2035] p-4 shadow-xl lg:flex"
            >
                <div className="flex -space-x-2">
                    {[
                        ["A", "bg-violet-600"],
                        ["S", "bg-pink-600"],
                        ["J", "bg-blue-600"]
                    ].map(([name, color]) => (
                        <div
                            key={name}
                            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#1a2035] ${color}`}
                        >
                            {name}
                        </div>
                    ))}
                </div>

                <span className="text-xs text-green-400">
                    3 developers online
                </span>
            </motion.div>
        </motion.div>
    );
}