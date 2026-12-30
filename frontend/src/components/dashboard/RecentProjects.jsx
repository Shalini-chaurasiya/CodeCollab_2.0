import { Link } from "react-router-dom";

import {
    FolderOpen,
    ArrowRight
} from "lucide-react";

import ProjectCard from "./ProjectCard.jsx";

export default function RecentProjects({
    projects = [],
    onOpen
}) {
    return (
        <section>

            <div className="mb-5 flex items-center justify-between">

                <div>
                    <h2 className="text-xl font-semibold">
                        Recent Projects
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Pick up where you left off.
                    </p>
                </div>

                <Link
                    to="/dashboard/projects"
                    className="flex items-center gap-2 text-sm text-violet-400 hover:text-violet-300"
                >
                    View All
                    <ArrowRight size={16} />
                </Link>

            </div>

            {projects.length > 0 ? (

                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">

                    {projects.slice(0, 6).map((project) => (
                        <ProjectCard
                            key={project._id}
                            project={project}
                            onOpen={onOpen}
                        />
                    ))}

                </div>

            ) : (

                <div className="rounded-2xl border border-dashed border-white/15 bg-[#111525]/50 p-10 text-center">

                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10">

                        <FolderOpen
                            size={30}
                            className="text-violet-400"
                        />

                    </div>

                    <h3 className="text-lg font-semibold">
                        No projects yet
                    </h3>

                    <p className="mt-2 text-sm text-slate-400">
                        Create your first coding project.
                    </p>

                    <Link
                        to="/dashboard/projects"
                        className="mt-5 inline-block rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500"
                    >
                        Create a Project
                    </Link>

                </div>

            )}

        </section>
    );
}