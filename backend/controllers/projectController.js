import mongoose from "mongoose";
import {activity} from "../services/activityService.js";
import Project from "../models/Project.js";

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


// ==========================================
// CREATE PROJECT
// ==========================================

export const createProject = async (req, res) => {
    try {
        const {
            name,
            description = "",
            language = "JavaScript"
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 80
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid project name"
            });
        }

        if (
            typeof description !== "string" ||
            description.length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project description"
            });
        }

        if (!languages.includes(language)) {
            return res.status(400).json({
                success: false,
                message: "Unsupported programming language"
            });
        }

        const project = await Project.create({
            name: name.trim(),
            description: description.trim(),
            language,
            owner: req.user._id,
            members: []
        });

        await activity(req.user._id,"Project","Project created",{project});
        return res.status(201).json({
            success: true,
            message: "Project created successfully",
            project
        });

    } catch (error) {
        console.error("Create project error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to create project"
        });
    }
};


// ==========================================
// GET MY PROJECTS
// ==========================================

export const getMyProjects = async (req, res) => {
    try {
        const projects = await Project.find({
            owner: req.user._id
        })
        .populate("owner", "name avatar")
        .populate("members", "name avatar")
        .sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            count: projects.length,
            projects
        });

    } catch (error) {
        console.error("Get projects error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch projects"
        });
    }
};


// ==========================================
// GET SHARED PROJECTS
// ==========================================

export const getSharedProjects = async (req, res) => {
    try {
        const projects = await Project.find({
            members: req.user._id,
            owner: { $ne: req.user._id }
        })
        .populate("owner", "name avatar")
        .populate("members", "name avatar")
        .sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            count: projects.length,
            projects
        });

    } catch (error) {
        console.error("Shared projects error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch shared projects"
        });
    }
};


// ==========================================
// GET SINGLE PROJECT
// ==========================================

export const getProjectById = async (req, res) => {
    try {
        const { projectId } = req.params;

        if (!mongoose.isValidObjectId(projectId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
        }

        const project = await Project.findOne({
            _id: projectId,
            $or: [
                { owner: req.user._id },
                { members: req.user._id }
            ]
        })
        .populate("owner", "name avatar")
        .populate("members", "name avatar");

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found"
            });
        }

        return res.status(200).json({
            success: true,
            project
        });

    } catch (error) {
        console.error("Get project error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch project"
        });
    }
};


// ==========================================
// UPDATE PROJECT
// ==========================================

export const updateProject = async (req, res) => {
    try {
        const { projectId } = req.params;
        const { name, description, language } = req.body;

        if (!mongoose.isValidObjectId(projectId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
        }

        const updates = {};

        if (name !== undefined) {
            if (
                typeof name !== "string" ||
                !name.trim() ||
                name.trim().length > 80
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid project name"
                });
            }

            updates.name = name.trim();
        }

        if (description !== undefined) {
            if (
                typeof description !== "string" ||
                description.length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid description"
                });
            }

            updates.description = description.trim();
        }

        if (language !== undefined) {
            if (!languages.includes(language)) {
                return res.status(400).json({
                    success: false,
                    message: "Unsupported language"
                });
            }

            updates.language = language;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided"
            });
        }

        const project = await Project.findOneAndUpdate(
            {
                _id: projectId,
                owner: req.user._id
            },
            {
                $set: updates
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found or access denied"
            });
        }

        await activity(req.user._id,"Project","Project updated",{project});
        return res.status(200).json({
            success: true,
            message: "Project updated successfully",
            project
        });

    } catch (error) {
        console.error("Update project error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update project"
        });
    }
};


// ==========================================
// DELETE PROJECT
// ==========================================

export const deleteProject = async (req, res) => {
    try {
        const { projectId } = req.params;

        if (!mongoose.isValidObjectId(projectId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
        }

        const project = await Project.findOneAndDelete({
            _id: projectId,
            owner: req.user._id
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found or access denied"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Project deleted successfully"
        });

    } catch (error) {
        console.error("Delete project error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete project"
        });
    }
};