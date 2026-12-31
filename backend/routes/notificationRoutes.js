import express from "express";
import { rateLimit } from "express-rate-limit";
import auth from "../middleware/authMiddleware.js";
import {
    inbox,
    settings,
    mutate,
    timeline,
    choices,
    invitations,
} from "../controllers/notificationController.js";
import { invite, decide } from "../controllers/invitationController.js";
const router = express.Router();
const limit = (n) =>
    rateLimit({
        windowMs: 60000,
        limit: n,
        keyGenerator: (req) => String(req.user._id),
        message: { message: "Too many requests. Try again shortly." },
    });
router.use(auth, limit(300), (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.get("/", inbox);
router.get("/activity", timeline);
router.get("/choices", choices);
router.get("/invitations", invitations);
router.post("/invitations", limit(12), invite);
router.post("/invitations/:id", limit(40), decide);
router.patch("/settings", settings);
router.patch("/:id", mutate);
router.delete("/:id", mutate);
router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === 11000)
        return res.status(409).json({ message: "An invitation is already pending." });
    res.status(err.inboxStatus || 500).json({
        message: err.inboxStatus ? err.message : "Inbox temporarily unavailable.",
    });
});
export default router;
