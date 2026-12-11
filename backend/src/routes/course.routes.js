import { Router } from "express";
import mongoose from "mongoose";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ApiError, NotFoundError, ValidationError } from "#utils/apiError.js";
import { validateCoursePayload } from "#validations/courseValidation.js";
import Testimonial from "#models/Testimonial.js";
import {
    createCourse,
    getPublishedCourses,
    getCourseById,
    updateCourse,
    deleteCourse,
    getCourseEnrollment,
    setCourseEnrollment,
} from "#services/courseService.js";

const router = Router();

function assertValidId(id) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError("Invalid course ID.", 400);
}

// Public catalogue
router.get(
    "/",
    asyncHandler(async (req, res) => {
        const result = await getPublishedCourses({
            search: req.query.search || "",
            category: req.query.category || "",
            level: req.query.level || "",
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 9,
        });
        res.json({ success: true, result });
    })
);

router.post(
    "/",
    authenticate,
    authorize("admin", "teacher"),
    asyncHandler(async (req, res) => {
        const { valid, errors, payload } = validateCoursePayload(req.body);
        if (!valid) throw new ValidationError("Validation failed.", errors);

        const result = await createCourse(payload);
        res.status(201).json({ success: true, result });
    })
);

router.get(
    "/:id",
    asyncHandler(async (req, res) => {
        assertValidId(req.params.id);
        const course = await getCourseById(req.params.id);
        if (!course || !course.isPublished || course.approvalStatus !== "Approved") {
            throw new NotFoundError("Course not found.");
        }
        res.json({ success: true, result: course });
    })
);

router.put(
    "/:id",
    authenticate,
    authorize("admin", "teacher"),
    asyncHandler(async (req, res) => {
        assertValidId(req.params.id);
        const { valid, errors, payload } = validateCoursePayload(req.body);
        if (!valid) throw new ValidationError("Validation failed.", errors);

        const course = await updateCourse(req.params.id, payload);
        if (!course) throw new NotFoundError("Course not found.");
        res.json({ success: true, result: course });
    })
);

router.delete(
    "/:id",
    authenticate,
    authorize("admin", "teacher"),
    asyncHandler(async (req, res) => {
        assertValidId(req.params.id);
        const deleted = await deleteCourse(req.params.id);
        if (!deleted) throw new NotFoundError("Course not found.");
        res.json({ success: true, message: "Course deleted successfully" });
    })
);

// Public reviews for a course
router.get(
    "/:id/reviews",
    asyncHandler(async (req, res) => {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            throw new ApiError("Invalid course ID", 400);
        }

        const reviews = await Testimonial.find({ course: req.params.id, approved: true })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean();

        const serialized = reviews.map((r) => ({
            _id: r._id.toString(),
            name: r.name,
            content: r.message,
            rating: r.rating,
            createdAt: r.createdAt?.toISOString(),
        }));

        const avgRating = serialized.length
            ? Math.round((serialized.reduce((sum, r) => sum + r.rating, 0) / serialized.length) * 10) / 10
            : 0;

        res.json({
            success: true,
            result: { reviews: serialized, avgRating, totalReviews: serialized.length },
        });
    })
);

// Admin: enrolment management
router.get(
    "/:id/students",
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const result = await getCourseEnrollment(req.params.id);
        if (!result) throw new NotFoundError("Course not found.");
        res.json({ success: true, result });
    })
);

router.put(
    "/:id/students",
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const result = await setCourseEnrollment(req.params.id, req.body?.studentIds);
        res.json({ success: true, message: "Enrollment updated successfully.", result });
    })
);

export default router;
