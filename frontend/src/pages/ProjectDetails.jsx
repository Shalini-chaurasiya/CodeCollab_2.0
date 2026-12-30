import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";

import {
    ArrowLeft,
    FolderCode,
    Code2,
    Users,
    Calendar,
    LoaderCircle,
    AlertCircle
} from "lucide-react";

import projectService from "../services/projectService.js";

export default function ProjectDetails() {

    const { projectId } = useParams();

    const [project, setProject] = useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    useEffect(() => {

        let cancelled = false;

        const fetchProject = async () => {

            setLoading(true);
            setError("");

            try {

                const data =
                    await projectService.getProjectById(projectId);

                if (!cancelled) {
                    setProject(data.project);
                }

            } catch (error) {

                if (!cancelled) {
                    setError(
                        error.response?.data?.message ||
                        "Unable to open project."
                    );
                }

            } finally {

                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchProject();

        return () => {
            cancelled = true;
        };

    }, [projectId]);


    if (loading) {

        return (
            <div className="flex min-h-[60vh] items-center justify-center">

                <LoaderCircle
                    size={38}
                    className="animate-spin text-violet-400"
                />

            </div>
        );
    }


    if (error || !project) {

        return (
            <div className="py-20 text-center">

                <AlertCircle
                    size={40}
                    className="mx-auto mb-5 text-red-400"
                />

                <h2 className="text-xl font-semibold">
                    {error || "Project not found."}
                </h2>

                <Link
                    to="/dashboard/projects"
                    className="mt-5 inline-block text-violet-400"
                >
                    Back to Projects
                </Link>

            </div>
        );
    }


    const collaborators = [
        project.owner,
        ...(project.members || [])
    ].filter(Boolean);


    return (
        <div className="space-y-7">

            <Link
                to="/dashboard/projects"
                className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
                <ArrowLeft size={18} />
                Back to Projects
            </Link>


            {/* Project Information */}

            <div className="rounded-2xl border border-violet-500/20 bg-[#111525] p-7">

                <div className="mb-5 inline-flex rounded-xl bg-violet-500/10 p-4">

                    <FolderCode
                        size={32}
                        className="text-violet-400"
                    />

                </div>

                <h1 className="break-words text-3xl font-bold">
                    {project.name}
                </h1>

                <p className="mt-3 text-slate-400">
                    {project.description || "No description provided."}
                </p>

                <div className="mt-6 flex flex-wrap gap-5 text-sm text-slate-400">

                    <span className="flex items-center gap-2">
                        <Code2 size={18} />
                        {project.language}
                    </span>

                    <span className="flex items-center gap-2">
                        <Users size={18} />
                        {collaborators.length} collaborators
                    </span>

                    <span className="flex items-center gap-2">

                        <Calendar size={18} />

                        Created {new Date(
                            project.createdAt
                        ).toLocaleDateString()}

                    </span>

                </div>

            </div>


            {/* Collaborators */}

            <section>

                <h2 className="mb-5 text-xl font-semibold">
                    Collaborators
                </h2>

                <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#111525] p-5">

                    {collaborators.map((member, index) => (

                        <div
                            key={member._id}
                            className="flex items-center gap-4 py-4"
                        >

                            {member.avatar ? (

                                <img
                                    src={member.avatar}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="h-11 w-11 rounded-full object-cover"
                                />

                            ) : (

                                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-600 font-semibold">

                                    {member.name?.charAt(0)
                                        .toUpperCase() || "U"}

                                </div>

                            )}

                            <div className="flex-1">

                                <p className="font-medium">
                                    {member.name}
                                </p>

                                <p className="text-xs text-slate-500">
                                    {index === 0
                                        ? "Project Owner"
                                        : "Member"
                                    }
                                </p>

                            </div>

                        </div>

                    ))}

                </div>

            </section>


            {/* Upcoming Editor */}

            <div className="rounded-2xl border border-dashed border-white/15 bg-[#111525]/50 p-12 text-center">

                <Code2
                    size={45}
                    className="mx-auto mb-5 text-violet-400"
                />

                <h2 className="text-xl font-semibold">
                    Coding Workspace
                </h2>

                <p className="mt-3 text-sm text-slate-400">
                    The code editor and collaborative rooms
                    will be integrated in the next phase.
                </p>

            </div>

        </div>
    );
}