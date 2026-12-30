import express from "express";
import { rateLimit } from "express-rate-limit";
import auth from "../middleware/authMiddleware.js";
import { history, change } from "../controllers/messageController.js";

const router = express.Router({ mergeParams: true });
router.use(auth);
router.use(rateLimit({ windowMs: 60000, limit: 240, keyGenerator: (req) => String(req.user._id) }));
function handle(action) {
    return async (req, res) => {
        const { roomId, id } = req.params;
        const user = String(req.user._id);
        try {
            const result =
                action === "history"
                    ? await history(roomId, user, req.query)
                    : await change(
                          action,
                          roomId,
                          user,
                          { ...req.body, id: id ?? req.body?.id },
                          req.app.locals.chatPublish || (() => {}),
                      );
            res.set("Cache-Control", "no-store").json({ success: true, ...result });
        } catch (error) {
            res.status(error.chatStatus || (error.name === "VersionError" ? 409 : 500)).json({
                success: false,
                message: "Chat request failed.",
            });
        }
    };
}
router.get("/", handle("history"));
router.post("/", handle("send"));
router.post("/read", handle("read"));
router.patch("/:id", handle("edit"));
router.delete("/:id", handle("delete"));
export default router;
