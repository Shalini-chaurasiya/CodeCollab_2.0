import { motion } from "framer-motion";
import { Link } from "react-router-dom";

import {
    FolderCode,
    Clock,
    ArrowUpRight,
    Pencil,
    Trash2,
    Users,
    LoaderCircle
} from "lucide-react";

const languageColors = {
    JavaScript: "bg-yellow-400",
    TypeScript: "bg-blue-400",
    Python: "bg-green-400",
    "C++": "bg-purple-400",
    C: "bg-sky-400",
    Java: "bg-orange-400",
    Go: "bg-cyan-400",
    Rust: "bg-red-400"
};

export default function ProjectCard({
    project,
    onEdit,
    onDelete,
    onOpen,
    deleting = false
}) {
    const memberCount = (project.members?.length || 0) + 1;

    return (
        <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -4 }}
            className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#111525] p-5 transition hover:border-violet-500/30"
        >

            {/* Header */}

            <div className="flex items-center justify-between">

                <div className="rounded-xl bg-violet-500/10 p-3">
                    <FolderCode
                        size={26}
                        className="text-violet-400"
                    />
                </div>

                <div className="flex items-center gap-2">

                    {onEdit && (
                        <button
                            type="button"
                            disabled={deleting}
                            onClick={() => onEdit(project)}
                            title="Edit project"
                            aria-label={`Edit ${project.name}`}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-violet-500/10 hover:text-violet-400"
                        >
                            <Pencil size={17} />
                        </button>
                    )}

                    {onDelete && (
                        <button
                            type="button"
                            disabled={deleting}
                            onClick={() => onDelete(project)}
                            title="Delete project"
                            aria-label={`Delete ${project.name}`}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                        >
                            {deleting ? (
                                <LoaderCircle
                                    size={17}
                                    className="animate-spin"
                                />
                            ) : (
                                <Trash2 size={17} />
                            )}
                        </button>
                    )}

                </div>
            </div>

            {/* Project Information */}

            <h3 className="mt-5 break-words text-lg font-semibold">
                {project.name}
            </h3>

            <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-400">
                {project.description || "No description provided."}
            </p>

            {/* Language and Members */}

            <div className="mt-5 flex items-center justify-between">

                <div className="flex items-center gap-2 text-xs text-slate-400">

                    <span
                        className={`h-2.5 w-2.5 rounded-full ${
                            languageColors[project.language] ||
                            "bg-slate-400"
                        }`}
                    />

                    {project.language}

                </div>

                <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Users size={15} />
                    {memberCount}
                </div>

            </div>

            {/* Last Updated */}

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">

                <Clock size={14} />

                {project.updatedAt
                    ? `Updated ${new Date(
                        project.updatedAt
                    ).toLocaleDateString()}`
                    : "Recently created"
                }

            </div>

            {/* Open Project */}

            <div className="mt-5 border-t border-white/10 pt-4">

                {onOpen ? (
                    <button
                        onClick={() => onOpen(project)}
                        className="flex w-full items-center justify-between text-sm font-medium text-violet-400 hover:text-violet-300"
                    >
                        Open Project
                        <ArrowUpRight size={18} />
                    </button>
                ) : (
                    <Link
                        to={`/dashboard/projects/${project._id}`}
                        className="flex items-center justify-between text-sm font-medium text-violet-400 hover:text-violet-300"
                    >
                        Open Project
                        <ArrowUpRight size={18} />
                    </Link>
                )}

            </div>

        </motion.article>
    );
}