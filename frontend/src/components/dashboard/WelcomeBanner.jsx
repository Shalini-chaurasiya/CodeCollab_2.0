import { motion } from "framer-motion";
import { Code2, Sparkles } from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";

export default function WelcomeBanner() {

    const { user } = useAuth();

    const firstName =
        user?.name?.trim().split(" ")[0] || "Developer";

    return (
        <motion.section
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-2xl border border-violet-500/20 bg-gradient-to-r from-[#21163d] to-[#111525] p-7 md:p-10"
        >

            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-600/20 blur-[80px]" />

            <div className="relative z-10">

                <div className="mb-4 flex items-center gap-2 text-sm text-violet-400">
                    <Sparkles size={17} />
                    Your collaborative workspace
                </div>

                <h1 className="text-3xl font-bold md:text-4xl">
                    Welcome back, {firstName}! 👋
                </h1>

                <p className="mt-3 max-w-lg text-slate-400">
                    Ready to build something amazing today?
                    Create projects, collaborate with developers
                    and bring your ideas to life.
                </p>

            </div>

            <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{
                    duration: 5,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
                className="absolute right-12 top-1/2 hidden -translate-y-1/2 text-violet-400/30 xl:block"
            >
                <Code2 size={125} strokeWidth={1} />
            </motion.div>

        </motion.section>
    );
}