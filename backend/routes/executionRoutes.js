import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { catalog, history, submit } from "../controllers/executionController.js";

// Mounted after the studio session, membership, active room and viewer checks.
const router = Router({ mergeParams: true });
const submissions = rateLimit({
    windowMs: 60000,
    limit: 12,
    keyGenerator: (req) => String(req.studio.user),
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Execution limit reached. Try again in one minute." },
});
router.get("/languages", catalog);
router.get("/", history);
router.post("/", submissions, submit);
export default router;
