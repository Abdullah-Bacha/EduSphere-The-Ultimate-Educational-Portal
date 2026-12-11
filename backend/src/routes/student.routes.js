import { Router } from "express";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ApiError, NotFoundError, ValidationError } from "#utils/apiError.js";
import { validateArray, validateObjectId } from "#validations/commonValidation.js";
import {
    getStudents,
    createStudent,
    getStudentById,
    updateStudent,
    deleteStudent,
    enrollCourses,
    bulkStudentAction,
} from "#services/studentService.js";

const router = Router();
const ALLOWED_BULK_ACTIONS = ["activate", "deactivate", "delete"];

// Student self-enrolment in one course. Declared before the admin guard below.
router.post(
    "/:id/enroll",
    authenticate,
    authorize("student"),
    asyncHandler(async (req, res) => {
        await enrollCourses(req.user.id, [req.params.id]);
        res.json({ success: true, message: "Enrolled successfully" });
    })
);

router.use(authenticate, authorize("admin"));

router.get(
    "/",
    asyncHandler(async (req, res) => {
        const students = await getStudents(req.query.search || "");
        res.json({ success: true, result: students });
    })
);

router.post(
    "/",
    asyncHandler(async (req, res) => {
        const student = await createStudent(req.body);
        res.status(201).json({
            success: true,
            message: "Student created successfully",
            result: student,
        });
    })
);

// Bulk actions must be declared before "/:id" so "bulk" is not read as an id.
router.post(
    "/bulk",
    asyncHandler(async (req, res) => {
        const { ids, action } = req.body || {};

        if (!ids || !action) {
            throw new ValidationError("Missing required fields: ids and action");
        }

        const idsValidation = validateArray(ids, "ids", 500);
        if (!idsValidation.valid) throw new ValidationError(idsValidation.error);

        if (!ALLOWED_BULK_ACTIONS.includes(action)) {
            throw new ValidationError(`Invalid action. Must be one of: ${ALLOWED_BULK_ACTIONS.join(", ")}`);
        }

        for (const id of ids) {
            const check = validateObjectId(id, "Student ID");
            if (!check.valid) throw new ValidationError(check.error);
        }

        const result = await bulkStudentAction(ids, action);
        res.json({
            success: true,
            result,
            message: `${result.modified} student(s) updated.`,
        });
    })
);

router.get(
    "/:id",
    asyncHandler(async (req, res) => {
        const student = await getStudentById(req.params.id);
        if (!student) throw new NotFoundError("Student not found");
        res.json({ success: true, result: student });
    })
);

router.put(
    "/:id",
    asyncHandler(async (req, res) => {
        const student = await updateStudent(req.params.id, req.body);
        if (!student) throw new NotFoundError("Student not found");
        res.json({ success: true, result: student });
    })
);

router.delete(
    "/:id",
    asyncHandler(async (req, res) => {
        const student = await deleteStudent(req.params.id);
        if (!student) throw new NotFoundError("Student not found");
        res.json({ success: true });
    })
);

// Admin assigns a set of courses to a student
router.put(
    "/:id/enroll",
    asyncHandler(async (req, res) => {
        const student = await enrollCourses(req.params.id, req.body?.courseIds);
        res.json({ success: true, message: "Courses assigned successfully", student });
    })
);

export default router;
