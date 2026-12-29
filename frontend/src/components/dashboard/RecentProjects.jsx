import { Link } from "react-router-dom";
import { FolderOpen, ArrowRight } from "lucide-react";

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
                    View all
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

                    <p className="mx-auto mt-2 max-w-sm text-sm text-slate-400">
                        Your coding projects will appear here
                        once project management is available.
                    </p>

                </div>

            )}

        </section>
    );
}