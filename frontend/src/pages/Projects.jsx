import {
    useState,
    useEffect,
    useMemo
} from "react";

import {
    motion,
    AnimatePresence
} from "framer-motion";

import {
    Plus,
    Search,
    FolderOpen,
    LoaderCircle,
    AlertCircle,
    RefreshCw
} from "lucide-react";

import ProjectCard from "../components/dashboard/ProjectCard.jsx";

import CreateProjectModal from "../components/projects/CreateProjectModal.jsx";

import EditProjectModal from "../components/projects/EditProjectModal.jsx";

import projectService from "../services/projectService.js";

const languages = [
    "All Languages",
    "JavaScript",
    "TypeScript",
    "Python",
    "C++",
    "C",
    "Java",
    "Go",
    "Rust"
];

export default function Projects({ shared = false }) {

    const [projects, setProjects] = useState([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");

    const [selectedLanguage, setSelectedLanguage] =
        useState("All Languages");

    const [showCreateModal, setShowCreateModal] =
        useState(false);

    const [editingProject, setEditingProject] =
        useState(null);

    const [deletingId, setDeletingId] =
        useState(null);

    const [reloadKey, setReloadKey] = useState(0);


    // FETCH PROJECTS

    useEffect(() => {

        let cancelled = false;

        const fetchProjects = async () => {

            setLoading(true);
            setError("");

            try {

                const data = shared
                    ? await projectService.getSharedProjects()
                    : await projectService.getMyProjects();

                if (!cancelled) {
                    setProjects(data.projects || []);
                }

            } catch (error) {

                if (!cancelled) {
                    setError(
                        error.response?.data?.message ||
                        "Unable to load projects."
                    );
                }

            } finally {

                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchProjects();

        return () => {
            cancelled = true;
        };

    }, [shared, reloadKey]);


    // SEARCH AND FILTER

    const filteredProjects = useMemo(() => {

        const query = search.trim().toLowerCase();

        return projects.filter((project) => {

            const matchesSearch =
                project.name.toLowerCase().includes(query) ||
                (project.description || "")
                    .toLowerCase()
                    .includes(query);

            const matchesLanguage =
                selectedLanguage === "All Languages" ||
                project.language === selectedLanguage;

            return matchesSearch && matchesLanguage;

        });

    }, [projects, search, selectedLanguage]);


    // CREATE PROJECT

    const handleCreated = () => {

        setSuccess("Project created successfully.");

        setReloadKey((previous) => previous + 1);
    };


    // UPDATE PROJECT

    const handleUpdated = () => {

        setSuccess("Project updated successfully.");

        setReloadKey((previous) => previous + 1);
    };


    // DELETE PROJECT

    const handleDelete = async (project) => {

        if (deletingId) return;

        const confirmed = window.confirm(
            `Are you sure you want to delete "${project.name}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");
        setDeletingId(project._id);

        try {

            await projectService.deleteProject(project._id);

            setProjects((previous) =>
                previous.filter(
                    (item) => item._id !== project._id
                )
            );

            setSuccess("Project deleted successfully.");

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to delete project."
            );

        } finally {

            setDeletingId(null);
        }
    };


    // CLEAR SUCCESS MESSAGE

    useEffect(() => {

        if (!success) return;

        const timeout = setTimeout(() => {
            setSuccess("");
        }, 4000);

        return () => clearTimeout(timeout);

    }, [success]);


    return (
        <div className="space-y-7">

            {/* Page Heading */}

            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-wrap items-center justify-between gap-4"
            >

                <div>
                    <h1 className="text-3xl font-bold">
                        {shared ? "Shared Projects" : "My Projects"}
                    </h1>

                    <p className="mt-2 text-sm text-slate-400">
                        {shared
                            ? "Projects shared with you by other developers."
                            : "Create and manage your coding workspaces."
                        }
                    </p>
                </div>

                {!shared && (
                    <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                            setSuccess("");
                            setShowCreateModal(true);
                        }}
                        className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold transition hover:bg-violet-500"
                    >
                        <Plus size={20} />
                        New Project
                    </motion.button>
                )}

            </motion.div>


            {/* Success Message */}

            <AnimatePresence>
                {success && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        role="status"
                        className="rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400"
                    >
                        {success}
                    </motion.div>
                )}
            </AnimatePresence>


            {/* Search and Filter */}

            <div className="flex flex-col gap-4 sm:flex-row">

                <div className="relative flex-1">

                    <Search
                        size={20}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                    />

                    <input
                        type="search"
                        aria-label="Search projects"
                        placeholder="Search projects..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-4 outline-none transition focus:border-violet-500"
                    />

                </div>

                <select
                    aria-label="Filter by programming language"
                    value={selectedLanguage}
                    onChange={(e) =>
                        setSelectedLanguage(e.target.value)
                    }
                    className="rounded-xl border border-white/10 bg-[#111525] px-5 py-3.5 text-sm outline-none focus:border-violet-500"
                >
                    {languages.map((language) => (
                        <option key={language} value={language}>
                            {language}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    aria-label="Refresh projects"
                    disabled={loading || Boolean(deletingId)}
                    onClick={() =>
                        setReloadKey((previous) => previous + 1)
                    }
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-[#111525] p-4 text-slate-400 hover:bg-white/5 disabled:opacity-50"
                >
                    <RefreshCw
                        size={19}
                        className={loading ? "animate-spin" : ""}
                    />
                </button>

            </div>


            {/* Error Message */}

            {error && (
                <div
                    role="alert"
                    className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
                >
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}


            {/* Loading State */}

            {loading ? (

                <div className="flex min-h-72 items-center justify-center">

                    <LoaderCircle
                        size={36}
                        className="animate-spin text-violet-400"
                    />

                </div>

            ) : filteredProjects.length > 0 ? (

                <>

                    <p className="text-sm text-slate-500">
                        Showing {filteredProjects.length} of{" "}
                        {projects.length} projects
                    </p>

                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">

                        {filteredProjects.map((project) => (

                            <ProjectCard
                                key={project._id}
                                project={project}
                                onEdit={
                                    shared || deletingId
                                        ? undefined
                                        : setEditingProject
                                }
                                onDelete={
                                    shared
                                        ? undefined
                                        : handleDelete
                                }
                                deleting={
                                    deletingId === project._id
                                }
                            />

                        ))}

                    </div>

                </>

            ) : !error ? (

                <div className="rounded-2xl border border-dashed border-white/15 bg-[#111525]/50 p-12 text-center">

                    <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-violet-500/10">

                        <FolderOpen
                            size={38}
                            className="text-violet-400"
                        />

                    </div>

                    <h2 className="text-xl font-semibold">

                        {projects.length > 0
                            ? "No matching projects"
                            : shared
                            ? "No shared projects"
                            : "No projects yet"
                        }

                    </h2>

                    <p className="mt-3 text-sm text-slate-400">

                        {projects.length > 0
                            ? "Try another search or programming language."
                            : shared
                            ? "Projects shared with you will appear here."
                            : "Create your first coding workspace."
                        }

                    </p>

                    {projects.length === 0 && !shared && (

                        <button
                            onClick={() =>
                                setShowCreateModal(true)
                            }
                            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-semibold hover:bg-violet-500"
                        >
                            <Plus size={19} />
                            Create Project
                        </button>

                    )}

                </div>

            ) : null}


            {/* Project Modals */}

            <AnimatePresence>

                {showCreateModal && !shared && (
                    <CreateProjectModal
                        key="create-project"
                        onClose={() =>
                            setShowCreateModal(false)
                        }
                        onCreated={handleCreated}
                    />
                )}

                {editingProject && !shared && (
                    <EditProjectModal
                        key={editingProject._id}
                        project={editingProject}
                        onClose={() =>
                            setEditingProject(null)
                        }
                        onUpdated={handleUpdated}
                    />
                )}

            </AnimatePresence>

        </div>
    );
}