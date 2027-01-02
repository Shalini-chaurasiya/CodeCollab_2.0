import {createHash} from "node:crypto";
import User from "../models/User.js";
import mongoose from "mongoose";

import {activity} from "../services/activityService.js";
import {notify, pulse} from "../services/notificationService.js";
import Room from "../models/Room.js";
import Project from "../models/Project.js";

import generateRoomCode from "../utils/generateRoomCode.js";


// ==========================================
// HELPER FUNCTIONS
// ==========================================

const isHost = (room, userId) =>
    String(room.host?._id || room.host) === String(userId);

const isParticipant = (room, userId) =>
    room.participants.some(
        (participant) =>
            String(participant?._id || participant) === String(userId)
    );

const roomResponse = (room, userId) => {

    const host = isHost(room, userId);

    return {
        _id: room._id,
        name: room.name,
        projectId: room.projectId,
        host: room.host,
        language: room.language,
        visibility: room.visibility,
        participants: room.participants,
        participantCount: room.participants.length,
        videoEnabled: room.videoEnabled,
        status: room.status,
        createdAt: room.createdAt,
        updatedAt: room.updatedAt,
        endedAt: room.endedAt,
        isHost: host,
        locked: !!room.locked,
        role:host?"host":room.coHosts?.some(id=>String(id)===String(userId))?"co-host":
            room.viewers?.some(id=>String(id)===String(userId))?"viewer":"editor",

        ...(host && {
            roomCode: room.roomCode,
            joinRequests: room.joinRequests
        })
    };
};


// ==========================================
// CREATE ROOM
// ==========================================

export const createRoom = async (req, res) => {

    try {

        const {
            name,
            projectId,
            visibility = "private",
            videoEnabled = true
        } = req.body;

        const userId = req.user._id;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 80
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid room name"
            });
        }

        if (
            typeof projectId !== "string" ||
            !mongoose.isValidObjectId(projectId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Select a valid project"
            });
        }

        if (
            !["public", "private", "restricted"]
                .includes(visibility)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid room visibility"
            });
        }

        if (typeof videoEnabled !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Invalid video configuration"
            });
        }

        // Only project owners can create rooms for now.

        const project = await Project.findOne({
            _id: projectId,
            owner: userId
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found or access denied"
            });
        }

        // Retry if a generated room code already exists.

        let room;

        for (let attempt = 0; attempt < 5; attempt++) {

            try {

                room = await Room.create({
                    name: name.trim(),
                    roomCode: generateRoomCode(),
                    projectId: project._id,
                    host: userId,
                    language: project.language,
                    visibility,
                    participants: [userId],
                    videoEnabled
                });

                break;

            } catch (error) {

                if (
                    error.code !== 11000 ||
                    !error.keyPattern?.roomCode
                ) {
                    throw error;
                }

            }
        }

        if (!room) {
            return res.status(503).json({
                success: false,
                message: "Unable to generate room code. Try again."
            });
        }

        await activity(userId,"Room","Room created",{room});
        return res.status(201).json({
            success: true,
            message: "Room created successfully",
            room: roomResponse(room, userId)
        });

    } catch (error) {

        console.error("Create room error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to create room"
        });
    }
};


// ==========================================
// GET MY ROOMS
// ==========================================

export const getMyRooms = async (req, res) => {

    try {

        const userId = req.user._id;

        const rooms = await Room.find({
            $or: [
                { host: userId },
                { participants: userId }
            ]
        })
        .select("+roomCode -activity -writers -writeRequests -blocked")
        .sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            count: rooms.length,
            rooms: rooms.map(
                (room) => roomResponse(room, userId)
            )
        });

    } catch (error) {

        console.error("Get rooms error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch rooms"
        });
    }
};


// ==========================================
// GET PUBLIC ROOMS
// ==========================================

export const getPublicRooms = async (req, res) => {

    try {

        const rooms = await Room.find({
            visibility: "public",
            status: "active"
        })
        .select(
            "name language visibility participants videoEnabled status createdAt"
        )
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

        return res.status(200).json({
            success: true,

            rooms: rooms.map((room) => ({
                _id: room._id,
                name: room.name,
                language: room.language,
                visibility: room.visibility,
                participantCount: room.participants?.length ?? 0,
                videoEnabled: room.videoEnabled ?? true,
                status: room.status,
                createdAt: room.createdAt
            }))
        });

    } catch (error) {

        console.error("Public rooms error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch public rooms"
        });
    }
};


// ==========================================
// GET ROOM DETAILS
// ==========================================

export const getRoomById = async (req, res) => {

    try {

        const { roomId } = req.params;

        const userId = req.user._id;

        if (!mongoose.isValidObjectId(roomId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room ID"
            });
        }

        const room = await Room.findOne({
            _id: roomId,

            $or: [
                { host: userId },
                { participants: userId }
            ]
        }).select("+roomCode");

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Room not found or access denied"
            });
        }

        return res.status(200).json({
            success: true,
            room: {
                ...roomResponse(room, userId),
                members: await User.find({
                    _id: { $in: room.participants }
                }).select("_id name").lean()
            }
        });

    } catch (error) {

        console.error("Get room error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to open room"
        });
    }
};


// ==========================================
// JOIN ROOM THROUGH CODE
// ==========================================

export const joinRoom = async (req, res) => {

    try {

        const { roomCode } = req.body;
        const userId = req.user._id;

        if (
            typeof roomCode !== "string" ||
            !/^(?:[A-Z0-9]{8}|[A-F0-9]{32})$/i.test(roomCode.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid room code"
            });
        }

        const code=roomCode.trim().toUpperCase();
        const invite=code.length===32?{inviteHash:createHash("sha256").update(code).digest("hex"),inviteUntil:{$gt:new Date()}}:{roomCode:code};
        const room = await Room.findOne({
            ...invite,
            status: "active"
        }).select("+roomCode");

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Room not found or no longer active"
            });
        }

        // Existing participant can rejoin.

        if (isParticipant(room, userId)) {
            return res.status(200).json({
                success: true,
                status: "joined",
                message: "You are already a room participant",
                room: roomResponse(room, userId)
            });
        }


        if(room.locked || room.blocked.includes(userId)) return res.status(403).json({success:false,message:"This room is locked or access was removed."});

        // Restricted rooms require host approval.

        if (room.visibility === "restricted") {

            const updatedRoom = await Room.findOneAndUpdate(
                {
                    _id: room._id,
                    status: "active",
                    visibility: "restricted", ...invite, locked:{$ne:true}, blocked:{$ne:userId},
                    participants: { $ne: userId }
                },
                {
                    $addToSet: {
                        joinRequests: userId
                    }
                },
                {
                    returnDocument: "after"
                }
            );

            if (!updatedRoom) {
                return res.status(409).json({
                    success: false,
                    message: "Room state changed. Please try again."
                });
            }

            await notify({sender:userId,recipient:room.host,type:"request",title:"Room join request",message:room.name,room:room._id,key:pulse(userId,room._id,"request")});
            return res.status(202).json({
                success: true,
                status: "pending",
                message: "Join request sent to the host",
                roomId: room._id
            });
        }


        // Public or private room with valid code.

        const updatedRoom = await Room.findOneAndUpdate(
            {
                _id: room._id,
                status: "active",
                ...invite, locked:{$ne:true}, blocked:{$ne:userId},
                visibility: {
                    $in: ["public", "private"]
                }
            },
            {
                $addToSet: {
                    participants: userId
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!updatedRoom) {
            return res.status(409).json({
                success: false,
                message: "Room state changed. Please try again."
            });
        }

        await activity(userId,"Room","Joined room",{room:updatedRoom,key:pulse(userId,room._id,"join")});
        await notify({sender:userId,recipient:room.host,type:"membership",title:"New participant",message:room.name,room:room._id,key:pulse(userId,room._id,"join")});
        req.app.locals.workspaceSockets?.refresh(updatedRoom._id);
        return res.status(200).json({
            success: true,
            status: "joined",
            message: "Room joined successfully",
            room: roomResponse(updatedRoom, userId)
        });

    } catch (error) {

        console.error("Join room error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to join room"
        });
    }
};


// ==========================================
// JOIN PUBLIC ROOM WITHOUT CODE
// ==========================================

export const joinPublicRoom = async (req, res) => {

    try {

        const { roomId } = req.params;

        const userId = req.user._id;

        if (!mongoose.isValidObjectId(roomId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room ID"
            });
        }

        const room = await Room.findOneAndUpdate(
            {
                _id: roomId,
                visibility: "public", locked:{$ne:true}, blocked:{$ne:userId},
                status: "active"
            },
            {
                $addToSet: {
                    participants: userId
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Public room is unavailable"
            });
        }

        await activity(userId,"Room","Joined room",{room,key:pulse(userId,room._id,"join")});
        await notify({sender:userId,recipient:room.host,type:"membership",title:"New participant",message:room.name,room:room._id,key:pulse(userId,room._id,"join")});
        req.app.locals.workspaceSockets?.refresh(room._id);
        return res.status(200).json({
            success: true,
            status: "joined",
            message: "Room joined successfully",
            room: roomResponse(room, userId)
        });

    } catch (error) {

        console.error("Public join error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to join public room"
        });
    }
};


// ==========================================
// GET PENDING JOIN REQUESTS
// ==========================================

export const getJoinRequests = async (req, res) => {

    try {

        const { roomId } = req.params;

        if (!mongoose.isValidObjectId(roomId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room ID"
            });
        }

        const room = await Room.findOne({
            _id: roomId,
            host: req.user._id
        }).populate("joinRequests", "name avatar");

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Room not found or access denied"
            });
        }

        return res.status(200).json({
            success: true,
            requests: room.joinRequests
        });

    } catch (error) {

        console.error("Join requests error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch join requests"
        });
    }
};


// ==========================================
// APPROVE JOIN REQUEST
// ==========================================

export const approveJoinRequest = async (req, res) => {

    try {

        const { roomId, userId } = req.params;

        if (
            !mongoose.isValidObjectId(roomId) ||
            !mongoose.isValidObjectId(userId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid room or user ID"
            });
        }

        const room = await Room.findOneAndUpdate(
            {
                _id: roomId,
                host: req.user._id,
                status: "active",
                joinRequests: userId
            },
            {
                $addToSet: {
                    participants: userId
                },

                $pull: {
                    joinRequests: userId
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Pending request not found or access denied"
            });
        }

        req.app.locals.workspaceSockets?.refresh(room._id);
        await notify({sender:req.user._id,recipient:userId,type:"membership",title:"Join request approved",message:room.name,room:room._id});
        await activity(req.user._id,"Room","Join request approved",{room});
        return res.status(200).json({
            success: true,
            message: "Join request approved"
        });

    } catch (error) {

        console.error("Approve request error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to approve request"
        });
    }
};


// ==========================================
// REJECT JOIN REQUEST
// ==========================================

export const rejectJoinRequest = async (req, res) => {

    try {

        const { roomId, userId } = req.params;

        if (
            !mongoose.isValidObjectId(roomId) ||
            !mongoose.isValidObjectId(userId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid room or user ID"
            });
        }

        const room = await Room.findOneAndUpdate(
            {
                _id: roomId,
                host: req.user._id,
                status: "active",
                joinRequests: userId
            },
            {
                $pull: {
                    joinRequests: userId
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Pending request not found or access denied"
            });
        }

        await notify({sender:req.user._id,recipient:userId,type:"membership",title:"Join request rejected",message:room.name,room:room._id});
        await activity(req.user._id,"Room","Join request rejected",{room});
        return res.status(200).json({
            success: true,
            message: "Join request rejected"
        });

    } catch (error) {

        console.error("Reject request error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to reject request"
        });
    }
};


// ==========================================
// END ROOM
// ==========================================

export const endRoom = async (req, res) => {

    try {

        const { roomId } = req.params;

        if (!mongoose.isValidObjectId(roomId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room ID"
            });
        }

        const room = await Room.findOneAndUpdate(
            {
                _id: roomId,
                host: req.user._id,
                status: "active"
            },
            {
                $set: {
                    status: "ended",
                    endedAt: new Date(),
                    joinRequests: []
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Active room not found or access denied"
            });
        }

        await activity(req.user._id,"Room","Room ended",{room});
        req.app.locals.workspaceSockets?.end(room._id);
        return res.status(200).json({
            success: true,
            message: "Room ended successfully"
        });

    } catch (error) {

        console.error("End room error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Unable to end room"
        });
    }
};