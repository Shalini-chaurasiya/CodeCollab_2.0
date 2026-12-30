import express from "express";
import mongoose from "mongoose";

import Room from "../models/Room.js";

import authMiddleware from "../middleware/authMiddleware.js";

import {
    transferFile, restoreFile, getTrash, getVersions,
    createFile,
    getFiles,
    getFileById,
    updateFile,
    renameFile,
    deleteFile
} from "../controllers/fileController.js";


const router = express.Router({
    mergeParams: true
});


// Authentication Middleware

router.use(authMiddleware);


// Room Authorization Middleware

const authorizeRoom = async (req, res, next) => {

    const { roomId } = req.params;

    if (!mongoose.isObjectIdOrHexString(roomId)) {

        return res.status(400).json({
            success: false,
            message: "Invalid room ID."
        });
    }

    const room = await Room.findOne({

        _id: roomId,

        $or: [
            { host: req.user._id },
            { participants: req.user._id }
        ]

    });

    if (!room) {

        return res.status(404).json({

            success: false,

            message: "Room not found or access denied."

        });
    }

    if (req.method !== "GET" && req.method !== "HEAD" && room.viewers.includes(req.user._id))
        return res.status(403).json({success:false,message:"Viewers cannot change files."});
    req.room = room;

    next();
};


// Active Room Middleware

const requireActiveRoom = (req, res, next) => {

    if (req.room.status !== "active") {

        return res.status(403).json({

            success: false,

            message: "This room has ended. Files cannot be modified."

        });
    }

    next();
};


// Validate Room Access

router.use(authorizeRoom);


// Get All Files

router.get(
    "/",
    getFiles
);


// Create File

router.post(
    "/",
    requireActiveRoom,
    createFile
);


router.get("/trash", getTrash);
router.get("/:fileId/versions", getVersions);
router.post("/:fileId/restore", requireActiveRoom, restoreFile);
router.post("/:fileId/transfer", requireActiveRoom, transferFile);

// Get Single File

router.get(
    "/:fileId",
    getFileById
);


// Update File Content

router.patch(
    "/:fileId",
    requireActiveRoom,
    updateFile
);


// Rename File

router.patch(
    "/:fileId/rename",
    requireActiveRoom,
    renameFile
);


// Delete File

router.delete(
    "/:fileId",
    requireActiveRoom,
    deleteFile
);


// File Error Handler

router.use((error, req, res, next) => {

    if (res.headersSent) {
        return next(error);
    }

    // Duplicate filename

    if (error.code === 11000) {

        return res.status(409).json({

            success: false,

            message: "A file with this name already exists."

        });
    }

    // Mongoose validation error

    if (error.name === "ValidationError") {

        return res.status(400).json({

            success: false,

            message: error.message

        });
    }

    console.error("File API Error:", error);

    return res.status(500).json({

        success: false,

        message: "Internal server error."

    });
});


export default router;