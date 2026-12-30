import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import {
    X,
    Video,
    Globe,
    Lock,
    ShieldCheck,
    LoaderCircle
} from "lucide-react";

import roomService from "../../services/roomService.js";
import projectService from "../../services/projectService.js";

export default function CreateRoomModal({ onClose }) {
    const navigate = useNavigate();

    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [error, setError] = useState("");

    const [formData, setFormData] = useState({
        name: "",
        projectId: "",
        visibility: "private",
        videoEnabled: true
    });

    useEffect(() => {
        const fetchProjects = async () => {
            try {
                const response = await projectService.getMyProjects();

                setProjects(
                    response.data?.projects ||
                    response.projects ||
                    []
                );
            } catch {
                setError("Unable to load projects.");
            } finally {
                setFetching(false);
            }
        };

        fetchProjects();
    }, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        setFormData(prev => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setLoading(true);
        setError("");

        try {
            const response = await roomService.createRoom(formData);

            const room = response.data?.room || response.room;

            if (!room?._id) {
                throw new Error("Invalid room response.");
            }

            onClose();

            navigate(`/dashboard/rooms/${room._id}`);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to create room."
            );
        } finally {
            setLoading(false);
        }
    };

    const visibilityOptions = [
        {
            value: "private",
            title: "Private",
            description: "Join using a room code or link",
            icon: Lock
        },
        {
            value: "public",
            title: "Public",
            description: "Discoverable by other users",
            icon: Globe
        },
        {
            value: "restricted",
            title: "Restricted",
            description: "Requires host approval",
            icon: ShieldCheck
        }
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">

            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-room-title"
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#101321] p-6"
            >
                <div className="mb-6 flex items-center justify-between">
                    <h2 id="create-room-title" className="text-2xl font-bold text-white">
                        Create Room
                    </h2>

                    <button
                        onClick={onClose}
                        aria-label="Close"
                        disabled={loading}
                    >
                        <X className="text-slate-400 hover:text-white" />
                    </button>
                </div>

                {error && (
                    <div className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">

                    <div>
                        <label className="mb-2 block text-sm text-slate-300">
                            Room Name
                        </label>

                        <input
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="DSA Practice Room"
                            maxLength={80}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#171b2c] p-3 text-white outline-none focus:border-violet-500"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm text-slate-300">
                            Select Project
                        </label>

                        <select
                            name="projectId"
                            value={formData.projectId}
                            onChange={handleChange}
                            disabled={fetching}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#171b2c] p-3 text-white outline-none"
                        >
                            <option value="">
                                {fetching
                                    ? "Loading projects..."
                                    : "Choose a project"}
                            </option>

                            {projects.map(project => (
                                <option
                                    key={project._id}
                                    value={project._id}
                                >
                                    {project.name} — {project.language}
                                </option>
                            ))}
                        </select>

                        {!fetching && projects.length === 0 && (
                            <p className="mt-2 text-sm text-amber-400">
                                Create a project before creating a room.
                            </p>
                        )}
                    </div>

                    <div>
                        <p className="mb-3 text-sm text-slate-300">
                            Room Visibility
                        </p>

                        <div className="space-y-3">

                            {visibilityOptions.map(option => {
                                const Icon = option.icon;

                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setFormData(prev => ({
                                            ...prev,
                                            visibility: option.value
                                        }))}
                                        className={`flex w-full items-center gap-4 rounded-xl border p-3 text-left transition ${
                                            formData.visibility === option.value
                                                ? "border-violet-500 bg-violet-500/10"
                                                : "border-white/10 hover:bg-white/5"
                                        }`}
                                    >
                                        <Icon size={22} className="text-violet-400" />

                                        <div>
                                            <h3 className="font-medium text-white">
                                                {option.title}
                                            </h3>

                                            <p className="text-xs text-slate-400">
                                                {option.description}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <label className="flex items-center justify-between rounded-xl border border-white/10 p-4">
                        <span className="flex items-center gap-3 text-slate-300">
                            <Video size={20} className="text-violet-400" />
                            Enable Video Calls
                        </span>

                        <input
                            type="checkbox"
                            name="videoEnabled"
                            checked={formData.videoEnabled}
                            onChange={handleChange}
                            className="h-5 w-5 accent-violet-600"
                        />
                    </label>

                    <button
                        type="submit"
                        disabled={loading || fetching || projects.length === 0}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3.5 font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                    >
                        {loading && (
                            <LoaderCircle size={20} className="animate-spin" />
                        )}

                        {loading ? "Creating..." : "Create Room"}
                    </button>
                </form>
            </motion.div>
        </div>
    );
}