import { Router } from "express";
import mongoose from "mongoose";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { NotFoundError, ValidationError } from "#utils/apiError.js";
import User from "#models/User.js";
import Course from "#models/Course.js";
import {
    getTeachers,
    createTeacher,
    getTeacherById,
    updateTeacher,
    deleteTeacher,
} from "#services/teacherService.js";

const router = Router();

// Public-facing teacher profile, with courses matched by teacher id or instructor name
const PROFILE_COURSE_FIELDS =
    "title description category price thumbnail level duration instructor teacher _id isPublished";

function serializeProfile(teacher) {
    return {
        _id: teacher._id?.toString(),
        name: teacher.name || "Unknown",
        email: teacher.email || "",
        phone: teacher.phone || "",
        address: teacher.address || "",
        bio: teacher.bio || "",
        image: teacher.image || "",
        gender: teacher.gender || "",
        dateOfBirth: teacher.dateOfBirth || null,
        status: teacher.status || "Active",
        isFeatured: teacher.isFeatured || false,
        role: teacher.role || "teacher",
    };
}

function serializeCourses(courses) {
    return courses.map((c) => ({
        _id: c._id?.toString() || "",
        title: c.title,
        description: c.description,
        category: c.category,
        price: c.price,
        thumbnail: c.thumbnail,
        level: c.level,
        duration: c.duration,
        instructor: c.instructor,
        isPublished: c.isPublished,
    }));
}

// Public routes (declared before admin middleware)
router.get(
    "/search",
    asyncHandler(async (req, res) => {
        const name = req.query.name;
        if (!name) throw new ValidationError("Teacher name required");

        const teacher = await User.findOne({
            name: { $regex: name, $options: "i" },
            role: "teacher",
        }).lean();
        if (!teacher) throw new NotFoundError("Teacher not found");

        const courses = await Course.find({
            $or: [{ teacher: teacher._id }, { instructor: teacher.name }],
        })
            .select(PROFILE_COURSE_FIELDS)
            .lean();

        res.json({
            success: true,
            result: { ...serializeProfile(teacher), courseCount: courses.length },
            courses: serializeCourses(courses),
        });
    })
);

router.get(
    "/:id/public",
    asyncHandler(async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) throw new NotFoundError("Teacher not found");

        const teacher = await User.findById(req.params.id).lean();
        if (!teacher) throw new NotFoundError("Teacher not found");

        const courses = await Course.find({
            $or: [{ teacher: req.params.id }, { instructor: teacher.name }],
        })
            .select(PROFILE_COURSE_FIELDS)
            .lean();

        res.json({
            success: true,
            result: { ...serializeProfile(teacher), courseCount: courses.length },
            courses: serializeCourses(courses),
        });
    })
);

// Admin routes
router.use(authenticate, authorize("admin"));

router.get(
    "/",
    asyncHandler(async (req, res) => {
        const teachers = await getTeachers(req.query.search || "");
        res.json({ success: true, result: teachers });
    })
);

router.post(
    "/",
    asyncHandler(async (req, res) => {
        const teacher = await createTeacher(req.body);
        res.status(201).json({
            success: true,
            message: "Teacher created successfully",
            result: teacher,
        });
    })
);

router.get(
    "/:id",
    asyncHandler(async (req, res) => {
        const teacher = await getTeacherById(req.params.id);
        if (!teacher) throw new NotFoundError("Teacher not found");
        res.json({ success: true, result: teacher });
    })
);

router.put(
    "/:id",
    asyncHandler(async (req, res) => {
        const teacher = await updateTeacher(req.params.id, req.body);
        if (!teacher) throw new NotFoundError("Teacher not found");
        res.json({ success: true, result: teacher });
    })
);

router.delete(
    "/:id",
    asyncHandler(async (req, res) => {
        const teacher = await deleteTeacher(req.params.id);
        if (!teacher) throw new NotFoundError("Teacher not found");
        res.json({ success: true });
    })
);

export default router;
