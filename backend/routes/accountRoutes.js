import express from "express";
import { rateLimit } from "express-rate-limit";
import auth from "../middleware/authMiddleware.js";
import { ownershipWrite } from "../middleware/ownership.js";
import * as account from "../controllers/accountController.js";
const router = express.Router();
const limit = (count) =>
    rateLimit({
        windowMs: 60000,
        limit: count,
        keyGenerator: (req) => String(req.user._id),
        message: { message: "Too many requests. Wait one minute before retrying." },
    });
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
        req.method !== "GET" &&
        req.headers.origin &&
        req.headers.origin !== new URL(process.env.CLIENT_URL).origin
    )
        return res.sendStatus(403);
    next();
});
router.get("/public/:username", rateLimit({ windowMs: 60000, limit: 60 }), account.published);
router.use(auth, limit(120));
router.get("/", account.getAccount);
router.patch("/profile", limit(20), account.update);
router.get("/preferences", account.getPreferences);
router.patch("/preferences", account.settings);
router.get("/stats", account.dashboard);
router.get("/ownership", account.ownership);
router.get("/export", limit(3), account.download);
router.put(
    "/images/:kind",
    limit(8),
    express.raw({ type: ["image/jpeg", "image/webp", "image/png"], limit: "3mb" }),
    account.image,
);
router.delete("/images/:kind", account.image);
router.use(limit(10));
router.post("/password", account.password);
router.post("/email", limit(3), account.requestEmail);
router.post("/email/confirm", account.confirmEmail);
router.post("/unlink", account.unlink);
router.post("/revoke", account.revoke);
router.post("/transfer", ownershipWrite(account.transfer));
router.delete("/", ownershipWrite(account.remove, true));
router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.code === 11000)
        return res.status(409).json({ message: "Username or email is already in use." });
    if (error.type === "entity.too.large")
        return res.status(413).json({ message: "Choose an image under 3 MiB." });
    res.status(error.accountStatus || 500).json({
        message: error.accountStatus ? error.message : "Unable to complete account request.",
    });
});
export default router;
