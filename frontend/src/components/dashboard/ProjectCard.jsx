import { motion } from "framer-motion";
import { FolderCode, Clock, ArrowUpRight } from "lucide-react";

const languageColors = {
    JavaScript: "bg-yellow-400",
    TypeScript: "bg-blue-400",
    Python: "bg-green-400",
    "C++": "bg-purple-400",
    Java: "bg-orange-400"
};

export default function ProjectCard({ project, onOpen }) {

    return (
        <motion.div
            whileHover={{ y: -4 }}
            className="rounded-2xl border border-white/10 bg-[#111525] p-5 transition hover:border-violet-500/30"
        >

            <div className="flex items-center justify-between">

                <div className="rounded-xl bg-violet-500/10 p-3">
                    <FolderCode
                        size={24}
                        className="text-violet-400"
                    />
                </div>

                <button
                    aria-label={`Open ${project.name}`}
                    onClick={() => onOpen?.(project)}
                    disabled={!onOpen}
                    className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
                >
                    <ArrowUpRight size={20} />
                </button>

            </div>

            <h3 className="mt-5 text-lg font-semibold">
                {project.name}
            </h3>

            <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                {project.description || "No description provided."}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">

                <div className="flex items-center gap-2 text-xs text-slate-400">

                    <span
                        className={`h-2.5 w-2.5 rounded-full ${
                            languageColors[project.language] ||
                            "bg-slate-400"
                        }`}
                    />

                    {project.language}

                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock size={14} />

                    {project.updatedAt
                        ? new Date(project.updatedAt).toLocaleDateString()
                        : "Recently created"}
                </div>

            </div>

        </motion.div>
    );
}