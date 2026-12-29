import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, PlayCircle } from "lucide-react";
import EditorPreview from "./EditorPreview";

export default function Hero() {
    const reducedMotion = useReducedMotion();

    return (
        <section className="grid-background relative overflow-hidden px-6 pb-28 pt-24">

            {/* Animated background */}
            <motion.div
                animate={
                    reducedMotion
                        ? {}
                        : {
                            scale: [1, 1.2, 1],
                            x: [0, 80, 0]
                        }
                }
                transition={{ duration: 12, repeat: Infinity }}
                className="pointer-events-none absolute left-0 top-0 h-96 w-96 rounded-full bg-violet-700/15 blur-[130px]"
            />

            <div className="relative mx-auto max-w-7xl text-center">

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-300"
                >
                    <Sparkles size={16} />
                    The future of collaborative coding
                </motion.div>

                <motion.h1
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="text-5xl font-extrabold leading-tight tracking-tight md:text-7xl"
                >
                    Code Together.
                    <br />

                    <span className="bg-gradient-to-r from-violet-400 via-purple-500 to-pink-400 bg-clip-text text-transparent">
                        Build Together.
                    </span>
                </motion.h1>

                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400"
                >
                    A real-time collaborative coding workspace designed
                    for developers to write, share and build amazing
                    projects together, from anywhere.
                </motion.p>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="mb-20 mt-9 flex flex-wrap justify-center gap-4"
                >
                    <Link
                        to="/register"
                        className="flex items-center gap-3 rounded-xl bg-violet-600 px-7 py-4 font-semibold shadow-lg shadow-violet-600/30 transition hover:bg-violet-500"
                    >
                        Start Coding
                        <ArrowRight size={19} />
                    </Link>

                    <a
                        href="#editor-preview"
                        className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-7 py-4 transition hover:bg-white/10"
                    >
                        <PlayCircle size={20} />
                        Explore Demo
                    </a>
                </motion.div>

                <div id="editor-preview" className="scroll-mt-24">
                    <EditorPreview />
                </div>
            </div>
        </section>
    );
}