import { useState, useEffect } from "react";
import { motion } from "framer-motion";

import {
    X,
    FolderPlus,
    Code2,
    LoaderCircle,
    AlertCircle,
    Pencil
} from "lucide-react";

const languages = [
    "JavaScript",
    "TypeScript",
    "Python",
    "C++",
    "C",
    "Java",
    "Go",
    "Rust"
];

export default function ProjectFormModal({
    project,
    onClose,
    onSubmit
}) {
    const isEditing = Boolean(project);

    const [formData, setFormData] = useState({
        name: project?.name || "",
        description: project?.description || "",
        language: project?.language || "JavaScript"
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !loading) {
                onClose();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose, loading]);

    const handleChange = (e) => {
        setFormData((previous) => ({
            ...previous,
            [e.target.name]: e.target.value
        }));

        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!formData.name.trim()) {
            setError("Project name is required.");
            return;
        }

        setLoading(true);

        try {
            await onSubmit({
                name: formData.name.trim(),
                description: formData.description.trim(),
                language: formData.language
            });

            onClose();

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to save project."
            );

        } finally {
            setLoading(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !loading && onClose()}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >

            <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="project-form-title"
                initial={{ scale: 0.95, y: 20, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#111525] p-7 shadow-2xl"
            >

                {/* Header */}

                <div className="mb-5 flex items-center justify-between">

                    <div className="rounded-xl bg-violet-500/10 p-3 text-violet-400">
                        {isEditing
                            ? <Pencil size={26} />
                            : <FolderPlus size={26} />
                        }
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Close modal"
                        className="rounded-lg p-2 text-slate-400 hover:bg-white/5"
                    >
                        <X size={22} />
                    </button>

                </div>

                <h2
                    id="project-form-title"
                    className="text-2xl font-bold"
                >
                    {isEditing
                        ? "Edit Project"
                        : "Create New Project"
                    }
                </h2>

                <p className="mb-6 mt-2 text-sm text-slate-400">
                    {isEditing
                        ? "Update your project information."
                        : "Set up your new coding workspace."
                    }
                </p>

                {error && (
                    <div
                        role="alert"
                        className="mb-5 flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
                    >
                        <AlertCircle size={19} />
                        {error}
                    </div>
                )}

                <form
                    onSubmit={handleSubmit}
                    className="space-y-5"
                >

                    {/* Project Name */}

                    <div>
                        <label
                            htmlFor="projectName"
                            className="mb-2 block text-sm font-medium"
                        >
                            Project Name
                        </label>

                        <input
                            autoFocus
                            id="projectName"
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="e.g. DSA Practice"
                            maxLength={80}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#080b16] px-4 py-3 outline-none transition focus:border-violet-500"
                        />

                        <p className="mt-2 text-right text-xs text-slate-500">
                            {formData.name.length}/80
                        </p>
                    </div>

                    {/* Description */}

                    <div>
                        <label
                            htmlFor="description"
                            className="mb-2 block text-sm font-medium"
                        >
                            Description
                        </label>

                        <textarea
                            id="description"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="Describe your project..."
                            rows={4}
                            maxLength={500}
                            className="w-full resize-none rounded-xl border border-white/10 bg-[#080b16] px-4 py-3 outline-none transition focus:border-violet-500"
                        />

                        <p className="mt-2 text-right text-xs text-slate-500">
                            {formData.description.length}/500
                        </p>
                    </div>

                    {/* Programming Language */}

                    <div>
                        <label
                            htmlFor="language"
                            className="mb-2 block text-sm font-medium"
                        >
                            Programming Language
                        </label>

                        <div className="relative">

                            <Code2
                                size={19}
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-violet-400"
                            />

                            <select
                                id="language"
                                name="language"
                                value={formData.language}
                                onChange={handleChange}
                                className="w-full rounded-xl border border-white/10 bg-[#080b16] py-3 pl-12 pr-4 outline-none focus:border-violet-500"
                            >
                                {languages.map((language) => (
                                    <option
                                        key={language}
                                        value={language}
                                    >
                                        {language}
                                    </option>
                                ))}
                            </select>

                        </div>
                    </div>

                    {/* Action Buttons */}

                    <div className="flex gap-3 pt-3">

                        <button
                            type="button"
                            disabled={loading}
                            onClick={onClose}
                            className="flex-1 rounded-xl border border-white/10 py-3.5 font-medium hover:bg-white/5"
                        >
                            Cancel
                        </button>

                        <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="submit"
                            disabled={loading}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 py-3.5 font-semibold hover:bg-violet-500 disabled:opacity-50"
                        >
                            {loading ? (
                                <>
                                    <LoaderCircle
                                        size={19}
                                        className="animate-spin"
                                    />
                                    Saving...
                                </>
                            ) : (
                                isEditing
                                    ? "Save Changes"
                                    : "Create Project"
                            )}
                        </motion.button>

                    </div>
                </form>
            </motion.div>
        </motion.div>
    );
}