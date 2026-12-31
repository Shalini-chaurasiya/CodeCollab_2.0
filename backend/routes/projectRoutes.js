import {ownershipWrite} from "../middleware/ownership.js";
import express from "express";

import {
    createProject,
    getMyProjects,
    getSharedProjects,
    getProjectById,
    updateProject,
    deleteProject
} from "../controllers/projectController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Protect all project routes
router.use(authMiddleware);

router.post("/", ownershipWrite(createProject));

router.get("/", getMyProjects);

router.get("/shared", getSharedProjects);

router.get("/:projectId", getProjectById);

router.patch("/:projectId", updateProject);

router.delete("/:projectId", deleteProject);

export default router;