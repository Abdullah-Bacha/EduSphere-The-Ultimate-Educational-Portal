import { Router } from "express";
import Notification from "#models/Notification.js";
import { authenticate } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";

const router = Router();

router.get(
    "/unread-count",
    authenticate,
    asyncHandler(async (req, res) => {
        const count = await Notification.countDocuments({ user: req.user.id, isRead: false });
        res.json({ success: true, result: { count } });
    })
);

export default router;
