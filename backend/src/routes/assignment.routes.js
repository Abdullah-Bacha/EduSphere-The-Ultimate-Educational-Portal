import { Router } from "express";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import Course from "#models/Course.js";
import Assignment from "#models/Assignment.js";

const router = Router();

// Paginated list of assignments across all courses the logged-in teacher owns
router.get(
    "/",
    authenticate,
    authorize("teacher"),
    asyncHandler(async (req, res) => {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;

        const courseIds = await Course.find({
            $or: [{ teacher: req.user.id }, { instructor: req.user.name }],
        }).distinct("_id");

        const query = { course: { $in: courseIds } };
        const [assignments, total] = await Promise.all([
            Assignment.find(query)
                .sort({ dueDate: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Assignment.countDocuments(query),
        ]);

        res.json({
            success: true,
            result: {
                data: assignments.map((a) => ({
                    ...a,
                    _id: a._id.toString(),
                    id: a._id.toString(),
                    course: a.course.toString(),
                    dueDate: a.dueDate ? a.dueDate.toISOString() : null,
                })),
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    })
);

export default router;
