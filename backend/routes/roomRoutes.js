import {ownershipWrite} from "../middleware/ownership.js";
import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    createRoom,
    getMyRooms,
    getPublicRooms,
    getRoomById,
    joinRoom,
    joinPublicRoom,
    getJoinRequests,
    approveJoinRequest,
    rejectJoinRequest,
    endRoom
} from "../controllers/roomController.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", ownershipWrite(createRoom));
router.get("/", getMyRooms);
router.get("/public", getPublicRooms);
router.post("/join", joinRoom);
router.get("/:roomId", getRoomById);
router.post("/:roomId/join-public", joinPublicRoom);
router.get("/:roomId/requests", getJoinRequests);
router.patch("/:roomId/requests/:userId/approve", approveJoinRequest);
router.patch("/:roomId/requests/:userId/reject", rejectJoinRequest);
router.patch("/:roomId/end", endRoom);

export default router;
