import { Router } from "express";
import { asyncHandler } from "#utils/asyncHandler.js";
import { getDashboardStats } from "#services/dashboardService.js";
import { authenticate, authorize } from "#middleware/auth.js";

const router = Router();

// Platform-wide totals are admin-only.
router.get(
    "/",
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const stats = await getDashboardStats();
        res.json({ success: true, result: stats });
    })
);

export default router;
