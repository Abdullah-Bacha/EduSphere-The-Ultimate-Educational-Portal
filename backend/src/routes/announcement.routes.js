import { Router } from "express";
import Notification from "#models/Notification.js";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ValidationError } from "#utils/apiError.js";
import { sendAnnouncement, getAudienceCounts } from "#services/announcementService.js";

const router = Router();

const BAD_REQUEST_MESSAGES = ["Title and message are required.", "Invalid audience."];

router.use(authenticate, authorize("admin"));

// Announcement history: group notifications by title+message+link, newest first
router.get(
    "/",
    asyncHandler(async (req, res) => {
        const history = await Notification.aggregate([
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: { title: "$title", message: "$message", link: "$link" },
                    sentAt: { $first: "$createdAt" },
                    recipientCount: { $sum: 1 },
                },
            },
            { $sort: { sentAt: -1 } },
            { $limit: 20 },
            {
                $project: {
                    _id: 0,
                    title: "$_id.title",
                    message: "$_id.message",
                    link: "$_id.link",
                    sentAt: 1,
                    recipientCount: 1,
                },
            },
        ]);

        res.json({ success: true, result: history });
    })
);

router.post(
    "/",
    asyncHandler(async (req, res) => {
        let result;
        try {
            result = await sendAnnouncement(req.body);
        } catch (error) {
            if (BAD_REQUEST_MESSAGES.includes(error.message)) throw new ValidationError(error.message);
            throw error;
        }
        res.json({ success: true, result, message: `Announcement sent to ${result.count} user(s).` });
    })
);

router.get(
    "/counts",
    asyncHandler(async (req, res) => {
        const result = await getAudienceCounts();
        res.json({ success: true, result });
    })
);

export default router;
