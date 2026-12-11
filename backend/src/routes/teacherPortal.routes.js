import { Router } from "express";
import mongoose from "mongoose";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ApiError, ForbiddenError, NotFoundError, ValidationError } from "#utils/apiError.js";
import { sanitizeUser } from "#utils/serializeUser.js";
import Course from "#models/Course.js";
import User from "#models/User.js";
import Assignment from "#models/Assignment.js";
import AssignmentSubmission from "#models/AssignmentSubmission.js";
import Quiz from "#models/Quiz.js";
import QuizAttempt from "#models/QuizAttempt.js";
import Lesson from "#models/Lesson.js";
import Progress from "#models/Progress.js";
import Message from "#models/Message.js";
import Announcement from "#models/Announcement.js";
import bcrypt from "bcryptjs";
import { notifyUsers, createNotification, getStudentNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotification } from "#services/notificationService.js";
import { sendEmail, gradeNotificationEmail } from "#services/emailService.js";
import { recalculateProgress } from "#services/progressService.js";

// Everything under /api/teacher is for logged-in teachers only.
const router = Router();
router.use(authenticate, authorize("teacher"));

// A teacher owns a course if they are the linked teacher or the instructor name matches.
function ownedBy(teacher) {
    return { $or: [{ teacher: teacher.id }, { instructor: teacher.name }] };
}

async function requireOwnedCourse(teacher, courseId) {
    if (!mongoose.isValidObjectId(courseId)) throw new ApiError("Invalid course ID", 400);
    const course = await Course.findOne({ _id: courseId, ...ownedBy(teacher) });
    if (!course) throw new ForbiddenError("Access denied");
    return course;
}

// ---------- Dashboard ----------
router.get(
    "/dashboard",
    asyncHandler(async (req, res) => {
        const teacher = req.user;
        const courses = await Course.find(ownedBy(teacher)).lean();

        if (courses.length === 0) {
            return res.json({
                success: true,
                data: {
                    name: teacher.name,
                    assignedCourses: 0,
                    totalStudents: 0,
                    pendingAssignments: 0,
                    totalQuizzes: 0,
                    courses: [],
                    allCourses: [],
                    pendingSubmissions: [],
                    recentActivities: [],
                    message: "No courses assigned yet. Create a course to get started!",
                },
            });
        }

        const courseIds = courses.map((c) => c._id);
        const assignmentIds = await Assignment.find({ course: { $in: courseIds } }).distinct("_id");

        const [totalStudents, pendingCount, totalQuizzes, enrollmentCounts, lessonCounts, assignmentCounts, progressData] =
            await Promise.all([
                User.countDocuments({ role: "student", enrolledCourses: { $in: courseIds } }),
                AssignmentSubmission.countDocuments({ assignment: { $in: assignmentIds }, status: "Submitted" }),
                Quiz.countDocuments({ course: { $in: courseIds } }),
                User.aggregate([
                    { $match: { role: "student" } },
                    { $unwind: "$enrolledCourses" },
                    { $group: { _id: "$enrolledCourses", count: { $sum: 1 } } },
                ]),
                Lesson.aggregate([
                    { $match: { course: { $in: courseIds } } },
                    { $group: { _id: "$course", count: { $sum: 1 } } },
                ]),
                Assignment.aggregate([
                    { $match: { course: { $in: courseIds } } },
                    { $group: { _id: "$course", count: { $sum: 1 } } },
                ]),
                Progress.find({ course: { $in: courseIds } }).select("course completionPercentage").lean(),
            ]);

        const enrollmentMap = new Map(enrollmentCounts.map((e) => [e._id.toString(), e.count]));
        const lessonMap = new Map(lessonCounts.map((l) => [l._id.toString(), l.count]));
        const assignmentMap = new Map(assignmentCounts.map((a) => [a._id.toString(), a.count]));

        const progressByCourse = {};
        progressData.forEach((p) => {
            const key = p.course.toString();
            (progressByCourse[key] ||= []).push(p.completionPercentage || 0);
        });

        const courseStats = courses.map((course) => {
            const id = course._id.toString();
            const values = progressByCourse[id] || [];
            return {
                ...course,
                _id: id,
                id,
                studentCount: enrollmentMap.get(id) || 0,
                completion: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0,
                lessonCount: lessonMap.get(id) || 0,
                assignmentCount: assignmentMap.get(id) || 0,
            };
        });

        const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));

        const pendingSubmissions = await AssignmentSubmission.find({
            assignment: { $in: assignmentIds },
            status: "Submitted",
        })
            .populate("assignment", "title dueDate course totalMarks")
            .populate("student", "name")
            .limit(5)
            .lean();

        const submissionsWithCourses = pendingSubmissions.map((sub) => ({
            ...sub,
            _id: sub._id.toString(),
            assignmentTitle: sub.assignment?.title || "Unknown Assignment",
            studentName: sub.student?.name || "Student",
            courseName: courseMap.get(sub.assignment?.course?.toString())?.title || "Unknown Course",
            dueDate: sub.assignment?.dueDate || new Date(),
        }));

        const recentSubmissions = await AssignmentSubmission.find({ assignment: { $in: assignmentIds } })
            .populate("student", "name")
            .populate("assignment", "title course")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean();

        const recentActivities = recentSubmissions.map((sub) => ({
            _id: sub._id.toString(),
            activity: `${sub.student?.name || "Student"} submitted "${sub.assignment?.title || "Assignment"}"`,
            courseName: courseMap.get(sub.assignment?.course?.toString())?.title || "Unknown Course",
            timestamp: sub.createdAt || new Date(),
        }));

        res.json({
            success: true,
            data: {
                name: teacher.name,
                assignedCourses: courses.length,
                totalStudents,
                pendingAssignments: pendingCount,
                totalQuizzes,
                courses: courseStats.slice(0, 3),
                allCourses: courseStats,
                pendingSubmissions: submissionsWithCourses.slice(0, 5),
                recentActivities: recentActivities.slice(0, 5),
            },
        });
    })
);

// ---------- Profile ----------
router.get(
    "/profile",
    asyncHandler(async (req, res) => {
        const user = await User.findById(req.user.id).lean();
        if (!user) throw new NotFoundError("User not found");
        res.json({ success: true, result: sanitizeUser(user) });
    })
);

router.put(
    "/profile",
    asyncHandler(async (req, res) => {
        const { name, phone, gender, dateOfBirth, address, bio, image, currentPassword, newPassword } = req.body || {};

        const user = await User.findById(req.user.id);
        if (!user) throw new NotFoundError("User not found");

        if (newPassword) {
            if (!currentPassword) throw new ApiError("Current password is required to change password", 400);
            const isMatch = await bcrypt.compare(currentPassword, user.password);
            if (!isMatch) throw new ApiError("Incorrect current password", 400);
            user.password = await bcrypt.hash(newPassword, 10);
        }

        if (name) user.name = name;
        if (phone !== undefined) user.phone = phone;
        if (gender !== undefined) user.gender = gender;
        if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;
        if (address !== undefined) user.address = address;
        if (bio !== undefined) user.bio = bio;
        if (image !== undefined) user.image = image;

        await user.save();
        res.json({ success: true, result: sanitizeUser(user), message: "Profile updated successfully" });
    })
);

// ---------- Courses ----------
router.get(
    "/courses",
    asyncHandler(async (req, res) => {
        const search = req.query.search || "";
        const category = req.query.category || "";
        const level = req.query.level || "";
        const archived = req.query.archived === "true";
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;

        const query = { ...ownedBy(req.user), archived: archived ? true : { $ne: true } };
        if (search) query.title = { $regex: search, $options: "i" };
        if (category) query.category = category;
        if (level) query.level = level;

        const [courses, total] = await Promise.all([
            Course.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Course.countDocuments(query),
        ]);

        const enrollmentCounts = await User.aggregate([
            { $match: { role: "student" } },
            { $unwind: "$enrolledCourses" },
            { $group: { _id: "$enrolledCourses", count: { $sum: 1 } } },
        ]);
        const countMap = new Map(enrollmentCounts.map((e) => [e._id.toString(), e.count]));

        res.json({
            success: true,
            result: {
                courses: courses.map((course) => ({
                    ...course,
                    _id: course._id.toString(),
                    id: course._id.toString(),
                    studentCount: countMap.get(course._id.toString()) || 0,
                })),
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    })
);

router.get(
    "/courses/:id",
    asyncHandler(async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError("Invalid Course ID", 400);

        const course = await Course.findOne({ _id: req.params.id, ...ownedBy(req.user) }).lean();
        if (!course) throw new NotFoundError("Course not found or access denied");

        const students = await User.find({ role: "student", enrolledCourses: req.params.id })
            .select("name email phone gender dateOfBirth status")
            .lean();

        res.json({
            success: true,
            result: {
                ...course,
                _id: course._id.toString(),
                id: course._id.toString(),
                students: students.map((s) => ({
                    ...s,
                    _id: s._id.toString(),
                    id: s._id.toString(),
                    dateOfBirth: s.dateOfBirth ? s.dateOfBirth.toISOString() : null,
                })),
            },
        });
    })
);

router.put(
    "/courses/:id",
    asyncHandler(async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError("Invalid Course ID", 400);

        const course = await Course.findOne({ _id: req.params.id, ...ownedBy(req.user) });
        if (!course) throw new NotFoundError("Course not found or access denied");

        const body = req.body || {};
        if (body.title !== undefined) course.title = body.title;
        if (body.description !== undefined) course.description = body.description;
        if (body.level !== undefined) course.level = body.level;
        if (body.duration !== undefined) course.duration = body.duration;
        if (body.thumbnail !== undefined) course.thumbnail = body.thumbnail;
        if (body.isPublished !== undefined) course.isPublished = Boolean(body.isPublished);
        if (body.archived !== undefined) course.archived = Boolean(body.archived);

        await course.save();
        res.json({
            success: true,
            result: { ...course.toObject(), _id: course._id.toString(), id: course._id.toString() },
            message: "Course updated successfully",
        });
    })
);

router.delete(
    "/courses/:id",
    asyncHandler(async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError("Invalid Course ID", 400);

        const course = await Course.findOne({ _id: req.params.id, ...ownedBy(req.user) });
        if (!course) throw new NotFoundError("Course not found or access denied");

        const enrolledCount = await User.countDocuments({ role: "student", enrolledCourses: req.params.id });
        if (enrolledCount > 0) {
            throw new ApiError("This course has enrolled students. Archive it instead of deleting.", 400);
        }

        await Course.deleteOne({ _id: req.params.id });
        res.json({ success: true, message: "Course deleted successfully" });
    })
);

router.post(
    "/courses/:id/duplicate",
    asyncHandler(async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError("Invalid Course ID", 400);

        const course = await Course.findOne({ _id: req.params.id, ...ownedBy(req.user) }).lean();
        if (!course) throw new NotFoundError("Course not found or access denied");

        const duplicate = await Course.create({
            title: `${course.title} (Copy)`,
            description: course.description,
            instructor: course.instructor,
            teacher: course.teacher,
            category: course.category,
            price: course.price,
            thumbnail: course.thumbnail,
            duration: course.duration,
            level: course.level,
            isPublished: false,
            archived: false,
            approvalStatus: course.approvalStatus,
        });

        res.json({
            success: true,
            result: { ...duplicate.toObject(), _id: duplicate._id.toString(), id: duplicate._id.toString() },
            message: "Course duplicated successfully",
        });
    })
);

// Add or remove a student from one of the teacher's courses
router.post(
    "/courses/:id/students",
    asyncHandler(async (req, res) => {
        const course = await requireOwnedCourse(req.user, req.params.id);

        const email = req.body?.email;
        if (!email) throw new ValidationError("Student email is required");

        const student = await User.findOne({ email: email.toLowerCase().trim(), role: "student" });
        if (!student) throw new NotFoundError("No student found with that email");

        if (student.enrolledCourses.some((c) => c.toString() === course._id.toString())) {
            throw new ApiError("Student is already enrolled in this course", 400);
        }

        student.enrolledCourses.push(course._id);
        await student.save();

        res.json({
            success: true,
            message: `${student.name} enrolled successfully`,
            result: {
                _id: student._id.toString(),
                name: student.name,
                email: student.email,
                phone: student.phone || "",
                gender: student.gender || "",
                status: student.status || "Active",
            },
        });
    })
);

router.delete(
    "/courses/:id/students",
    asyncHandler(async (req, res) => {
        const course = await requireOwnedCourse(req.user, req.params.id);

        const studentId = req.body?.studentId;
        if (!studentId || !mongoose.isValidObjectId(studentId)) {
            throw new ValidationError("Valid studentId is required");
        }

        await User.updateOne({ _id: studentId, role: "student" }, { $pull: { enrolledCourses: course._id } });
        res.json({ success: true, message: "Student removed from course" });
    })
);

// ---------- Announcements ----------
router.get(
    "/announcements",
    asyncHandler(async (req, res) => {
        const courseIds = await Course.find(ownedBy(req.user)).distinct("_id");
        const query = { course: { $in: courseIds } };
        if (req.query.courseId) query.course = req.query.courseId;

        const announcements = await Announcement.find(query)
            .populate("course", "title")
            .sort({ pin: -1, createdAt: -1 })
            .lean();

        res.json({
            success: true,
            data: {
                announcements: announcements.map((a) => ({
                    ...a,
                    _id: a._id.toString(),
                    courseId: a.course?._id?.toString(),
                    courseTitle: a.course?.title || "Unknown Course",
                    teacher: a.teacher.toString(),
                })),
            },
        });
    })
);

router.post(
    "/announcements",
    asyncHandler(async (req, res) => {
        const { title, content, courseId, category, pin } = req.body || {};
        if (!title || !content || !courseId) throw new ApiError("Missing required fields", 400);

        const course = await Course.findOne({ _id: courseId, ...ownedBy(req.user) });
        if (!course) throw new NotFoundError("Course not found or unauthorized");

        const announcement = await Announcement.create({
            course: courseId,
            teacher: req.user.id,
            title,
            content,
            category: category || "general",
            pin: Boolean(pin),
        });

        const students = await User.find({ role: "student", enrolledCourses: courseId }).select("_id").lean();
        await notifyUsers(
            students.map((s) => s._id),
            {
                title: `New announcement: ${title}`,
                message: content.slice(0, 120),
                link: "/dashboard/student/notifications",
            }
        );

        res.json({
            success: true,
            data: { ...announcement.toObject(), _id: announcement._id.toString(), courseId: announcement.course.toString() },
            message: "Announcement created successfully",
        });
    })
);

router.delete(
    "/announcements",
    asyncHandler(async (req, res) => {
        const { id } = req.body || {};
        if (!id) throw new ApiError("Announcement ID required", 400);

        const deleted = await Announcement.findOneAndDelete({ _id: id, teacher: req.user.id });
        if (!deleted) throw new NotFoundError("Announcement not found or unauthorized");
        res.json({ success: true, message: "Announcement deleted successfully" });
    })
);

// ---------- Analytics ----------
router.get(
    "/analytics",
    asyncHandler(async (req, res) => {
        const courses = await Course.find({ ...ownedBy(req.user), archived: { $ne: true } }).lean();
        const courseIds = courses.map((c) => c._id);

        if (courseIds.length === 0) {
            return res.json({
                success: true,
                data: {
                    gradeDistribution: [],
                    courseCompletion: [],
                    submissionTrend: [],
                    quizPerformance: [],
                    totals: { totalStudents: 0, totalCourses: 0, avgGrade: 0, avgCompletion: 0 },
                },
            });
        }

        const assignments = await Assignment.find({ course: { $in: courseIds } }).lean();
        const assignmentIds = assignments.map((a) => a._id);
        const totalMarksById = new Map(assignments.map((a) => [a._id.toString(), a.totalMarks || 100]));

        const gradedSubmissions = await AssignmentSubmission.find({
            assignment: { $in: assignmentIds },
            marksAwarded: { $ne: null },
        }).lean();

        const buckets = [
            { range: "0-59", min: 0, max: 59, count: 0 },
            { range: "60-69", min: 60, max: 69, count: 0 },
            { range: "70-79", min: 70, max: 79, count: 0 },
            { range: "80-89", min: 80, max: 89, count: 0 },
            { range: "90-100", min: 90, max: 100, count: 0 },
        ];

        let totalPct = 0;
        gradedSubmissions.forEach((sub) => {
            const totalMarks = totalMarksById.get(sub.assignment.toString()) || 100;
            const pct = Math.min(100, Math.round((sub.marksAwarded / totalMarks) * 100));
            totalPct += pct;
            (buckets.find((b) => pct >= b.min && pct <= b.max) || buckets[buckets.length - 1]).count += 1;
        });
        const avgGrade = gradedSubmissions.length ? Math.round(totalPct / gradedSubmissions.length) : 0;

        const progressStats = await Progress.aggregate([
            { $match: { course: { $in: courseIds } } },
            { $group: { _id: "$course", avgCompletion: { $avg: "$completionPercentage" } } },
        ]);
        const enrollmentStats = await User.aggregate([
            { $match: { role: "student" } },
            { $unwind: "$enrolledCourses" },
            { $match: { enrolledCourses: { $in: courseIds } } },
            { $group: { _id: "$enrolledCourses", studentCount: { $sum: 1 } } },
        ]);
        const progressMap = new Map(progressStats.map((p) => [p._id.toString(), Math.round(p.avgCompletion || 0)]));
        const enrollmentMap = new Map(enrollmentStats.map((e) => [e._id.toString(), e.studentCount]));

        const courseCompletion = courses.map((course) => {
            const id = course._id.toString();
            return {
                courseId: id,
                title: course.title,
                completion: progressMap.get(id) || 0,
                studentCount: enrollmentMap.get(id) || 0,
            };
        });

        // Submissions per week for the last 8 weeks
        const now = new Date();
        const weeks = Array.from({ length: 8 }, (_, i) => {
            const start = new Date(now);
            start.setDate(start.getDate() - (7 - i) * 7);
            return start;
        });
        const allSubmissions = await AssignmentSubmission.find({ assignment: { $in: assignmentIds } })
            .select("createdAt")
            .lean();
        const submissionTrend = weeks.map((weekStart, idx) => {
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 7);
            return {
                week: `Wk ${idx + 1}`,
                submissions: allSubmissions.filter((s) => s.createdAt >= weekStart && s.createdAt < weekEnd).length,
            };
        });

        const quizzes = await Quiz.find({ course: { $in: courseIds } }).lean();
        const quizAttemptsStats = await QuizAttempt.aggregate([
            { $match: { quiz: { $in: quizzes.map((q) => q._id) } } },
            {
                $group: {
                    _id: "$quiz",
                    avgScore: { $avg: { $divide: ["$score", "$totalQuestions"] } },
                    attemptCount: { $sum: 1 },
                },
            },
        ]);
        const quizStatsMap = new Map(
            quizAttemptsStats.map((q) => [q._id.toString(), { avgScore: q.avgScore, attempts: q.attemptCount }])
        );
        const quizPerformance = quizzes
            .map((quiz) => {
                const stats = quizStatsMap.get(quiz._id.toString());
                if (!stats) return null;
                return {
                    quizId: quiz._id.toString(),
                    title: quiz.title,
                    avgScore: Math.round(stats.avgScore * 100),
                    attempts: stats.attempts,
                };
            })
            .filter((q) => q && q.attempts > 0);

        const totalStudents = await User.countDocuments({ role: "student", enrolledCourses: { $in: courseIds } });
        const avgCompletion = courseCompletion.length
            ? Math.round(courseCompletion.reduce((sum, c) => sum + c.completion, 0) / courseCompletion.length)
            : 0;

        res.json({
            success: true,
            data: {
                gradeDistribution: buckets.map((b) => ({ range: b.range, count: b.count })),
                courseCompletion,
                submissionTrend,
                quizPerformance,
                totals: { totalStudents, totalCourses: courses.length, avgGrade, avgCompletion },
            },
        });
    })
);

// ---------- Assignments ----------
router.get(
    "/assignments",
    asyncHandler(async (req, res) => {
        const { courseId } = req.query;
        if (!courseId) throw new ApiError("Course ID is required", 400);
        await requireOwnedCourse(req.user, courseId);

        const assignments = await Assignment.find({ course: courseId }).sort({ dueDate: 1 }).lean();
        res.json({
            success: true,
            result: assignments.map((a) => ({
                ...a,
                _id: a._id.toString(),
                id: a._id.toString(),
                course: a.course.toString(),
                dueDate: a.dueDate ? a.dueDate.toISOString() : null,
            })),
        });
    })
);

router.post(
    "/assignments",
    asyncHandler(async (req, res) => {
        const { courseId, title, description, dueDate, totalMarks } = req.body || {};
        if (!courseId || !title || !description || !dueDate) throw new ApiError("All fields are required", 400);

        const course = await requireOwnedCourse(req.user, courseId);

        const assignment = await Assignment.create({
            course: courseId,
            title,
            description,
            dueDate: new Date(dueDate),
            totalMarks: Number(totalMarks) || 100,
        });

        if (assignment.isPublished) {
            const students = await User.find({ role: "student", enrolledCourses: courseId }).select("_id").lean();
            await notifyUsers(
                students.map((s) => s._id),
                {
                    title: "New assignment posted",
                    message: `"${assignment.title}" was added to "${course.title}", due ${assignment.dueDate.toLocaleDateString()}.`,
                    link: "/dashboard/student/assignments",
                }
            );
        }

        res.json({
            success: true,
            result: {
                ...assignment.toObject(),
                _id: assignment._id.toString(),
                id: assignment._id.toString(),
                course: assignment.course.toString(),
                dueDate: assignment.dueDate.toISOString(),
            },
            message: "Assignment created successfully",
        });
    })
);

async function requireOwnedAssignment(teacher, assignmentId) {
    if (!mongoose.isValidObjectId(assignmentId)) throw new ApiError("Invalid Assignment ID", 400);
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) throw new NotFoundError("Assignment not found");
    await requireOwnedCourse(teacher, assignment.course);
    return assignment;
}

router.get(
    "/assignments/:id",
    asyncHandler(async (req, res) => {
        const assignment = await requireOwnedAssignment(req.user, req.params.id);

        const submissions = await AssignmentSubmission.find({ assignment: assignment._id })
            .populate({ path: "student", select: "name email" })
            .lean();

        const enrolledStudents = await User.find({ role: "student", enrolledCourses: assignment.course })
            .select("_id name email")
            .lean();

        res.json({
            success: true,
            result: {
                ...assignment.toObject(),
                _id: assignment._id.toString(),
                id: assignment._id.toString(),
                course: assignment.course.toString(),
                dueDate: assignment.dueDate ? assignment.dueDate.toISOString() : null,
                submissions: submissions.map((s) => ({
                    ...s,
                    _id: s._id.toString(),
                    id: s._id.toString(),
                    assignment: s.assignment.toString(),
                    student: s.student
                        ? { ...s.student, _id: s.student._id.toString(), id: s.student._id.toString() }
                        : null,
                    createdAt: s.createdAt ? s.createdAt.toISOString() : null,
                    updatedAt: s.updatedAt ? s.updatedAt.toISOString() : null,
                })),
                enrolledStudents: enrolledStudents.map((s) => ({
                    _id: s._id.toString(),
                    id: s._id.toString(),
                    name: s.name,
                    email: s.email,
                })),
            },
        });
    })
);

router.put(
    "/assignments/:id",
    asyncHandler(async (req, res) => {
        const body = req.body || {};

        // Grading a submission
        if (body.submissionId) {
            if (!mongoose.isValidObjectId(body.submissionId)) throw new ApiError("Invalid ID", 400);

            const submission = await AssignmentSubmission.findById(body.submissionId).populate("assignment");
            if (!submission) throw new NotFoundError("Submission not found");

            await requireOwnedCourse(req.user, submission.assignment.course);

            submission.marksAwarded = Number(body.marksAwarded);
            submission.feedback = body.feedback || "";
            submission.status = "Graded";
            await submission.save();

            await recalculateProgress(submission.student, submission.assignment.course);

            await notifyUsers([submission.student], {
                title: "Assignment reviewed",
                message: `Your submission for "${submission.assignment.title}" was graded: ${submission.marksAwarded}/${submission.assignment.totalMarks}.`,
                link: "/dashboard/student/assignments",
            });

            const studentUser = await User.findById(submission.student).select("name email").lean();
            if (studentUser?.email) {
                const emailTpl = gradeNotificationEmail({
                    studentName: studentUser.name,
                    assignmentTitle: submission.assignment.title,
                    marksAwarded: submission.marksAwarded,
                    totalMarks: submission.assignment.totalMarks,
                    feedback: submission.feedback,
                });
                sendEmail({ to: studentUser.email, ...emailTpl });
            }

            return res.json({
                success: true,
                result: { ...submission.toObject(), _id: submission._id.toString(), id: submission._id.toString() },
                message: "Submission graded successfully",
            });
        }

        // Editing the assignment itself
        const assignment = await requireOwnedAssignment(req.user, req.params.id);
        if (body.title) assignment.title = body.title;
        if (body.description) assignment.description = body.description;
        if (body.dueDate) assignment.dueDate = new Date(body.dueDate);
        if (body.totalMarks !== undefined) assignment.totalMarks = Number(body.totalMarks);
        await assignment.save();

        res.json({
            success: true,
            result: { ...assignment.toObject(), _id: assignment._id.toString(), id: assignment._id.toString() },
            message: "Assignment updated successfully",
        });
    })
);

router.delete(
    "/assignments/:id",
    asyncHandler(async (req, res) => {
        const assignment = await requireOwnedAssignment(req.user, req.params.id);
        await Assignment.findByIdAndDelete(assignment._id);
        await AssignmentSubmission.deleteMany({ assignment: assignment._id });
        res.json({ success: true, message: "Assignment deleted successfully" });
    })
);

// ---------- Grades ----------
router.get(
    "/grades",
    asyncHandler(async (req, res) => {
        const query = {};
        if (req.query.assignmentId) query.assignment = req.query.assignmentId;

        const submissions = await AssignmentSubmission.find(query)
            .populate("student", "name email")
            .populate("assignment", "title")
            .lean();

        res.json({ success: true, data: { submissions } });
    })
);

router.post(
    "/grades",
    asyncHandler(async (req, res) => {
        const { studentId, assignmentId, grade } = req.body || {};
        if (!studentId || !assignmentId || grade === undefined) throw new ApiError("Missing required fields", 400);

        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) throw new NotFoundError("Assignment not found");
        await requireOwnedCourse(req.user, assignment.course);

        const submission = await AssignmentSubmission.findOneAndUpdate(
            { student: studentId, assignment: assignmentId },
            { marksAwarded: grade, status: "Graded" },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        res.json({ success: true, data: { submission } });
    })
);

// ---------- Lessons ----------
router.get(
    "/lessons",
    asyncHandler(async (req, res) => {
        const { courseId } = req.query;
        if (!courseId) throw new ApiError("Course ID is required", 400);
        await requireOwnedCourse(req.user, courseId);

        const lessons = await Lesson.find({ course: courseId }).sort({ order: 1 }).lean();
        res.json({
            success: true,
            result: lessons.map((l) => ({
                ...l,
                _id: l._id.toString(),
                id: l._id.toString(),
                course: l.course.toString(),
            })),
        });
    })
);

router.post(
    "/lessons",
    asyncHandler(async (req, res) => {
        const { courseId, title, description, videoUrl, content, duration } = req.body || {};
        if (!courseId || !title) throw new ApiError("Course ID and Title are required", 400);

        const course = await requireOwnedCourse(req.user, courseId);
        const count = await Lesson.countDocuments({ course: courseId });

        const lesson = await Lesson.create({
            course: courseId,
            title,
            description: description || "",
            videoUrl: videoUrl || "",
            content: content || "",
            duration: duration || "10 mins",
            order: count,
        });

        if (lesson.isPublished) {
            const students = await User.find({ role: "student", enrolledCourses: courseId }).select("_id").lean();
            await notifyUsers(
                students.map((s) => s._id),
                {
                    title: "New lesson available",
                    message: `A new lesson "${lesson.title}" was added to "${course.title}".`,
                    link: `/dashboard/student/my-courses/${courseId}`,
                }
            );
        }

        res.json({
            success: true,
            result: { ...lesson.toObject(), _id: lesson._id.toString(), id: lesson._id.toString(), course: lesson.course.toString() },
            message: "Lesson created successfully",
        });
    })
);

async function requireOwnedLesson(teacher, lessonId) {
    if (!mongoose.isValidObjectId(lessonId)) throw new ApiError("Invalid Lesson ID", 400);
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) throw new NotFoundError("Lesson not found");
    await requireOwnedCourse(teacher, lesson.course);
    return lesson;
}

router.put(
    "/lessons/:id",
    asyncHandler(async (req, res) => {
        const lesson = await requireOwnedLesson(req.user, req.params.id);
        const body = req.body || {};

        if (body.title) lesson.title = body.title;
        if (body.description !== undefined) lesson.description = body.description;
        if (body.videoUrl !== undefined) lesson.videoUrl = body.videoUrl;
        if (body.content !== undefined) lesson.content = body.content;
        if (body.duration) lesson.duration = body.duration;
        if (body.order !== undefined) lesson.order = Number(body.order);

        await lesson.save();
        res.json({
            success: true,
            result: { ...lesson.toObject(), _id: lesson._id.toString(), id: lesson._id.toString(), course: lesson.course.toString() },
            message: "Lesson updated successfully",
        });
    })
);

router.delete(
    "/lessons/:id",
    asyncHandler(async (req, res) => {
        const lesson = await requireOwnedLesson(req.user, req.params.id);
        await Lesson.findByIdAndDelete(lesson._id);
        res.json({ success: true, message: "Lesson deleted successfully" });
    })
);

// ---------- Quizzes ----------
router.get(
    "/quizzes",
    asyncHandler(async (req, res) => {
        const { courseId } = req.query;
        if (!courseId) throw new ApiError("Course ID is required", 400);
        await requireOwnedCourse(req.user, courseId);

        const quizzes = await Quiz.find({ course: courseId }).sort({ createdAt: -1 }).lean();
        res.json({
            success: true,
            result: quizzes.map((q) => ({ ...q, _id: q._id.toString(), id: q._id.toString(), course: q.course.toString() })),
        });
    })
);

router.post(
    "/quizzes",
    asyncHandler(async (req, res) => {
        const { courseId, title, description, timeLimit, questions } = req.body || {};
        if (!courseId || !title || !Array.isArray(questions)) {
            throw new ValidationError("Course ID, Title, and Questions list are required");
        }

        const course = await requireOwnedCourse(req.user, courseId);

        const quiz = await Quiz.create({
            course: courseId,
            title,
            description: description || "",
            timeLimit: Number(timeLimit) || 15,
            questions,
        });

        if (quiz.isPublished) {
            const students = await User.find({ role: "student", enrolledCourses: courseId }).select("_id").lean();
            await notifyUsers(
                students.map((s) => s._id),
                {
                    title: "New quiz available",
                    message: `"${quiz.title}" was added to "${course.title}".`,
                    link: "/dashboard/student/quizzes",
                }
            );
        }

        res.json({
            success: true,
            result: { ...quiz.toObject(), _id: quiz._id.toString(), id: quiz._id.toString(), course: quiz.course.toString() },
            message: "Quiz created successfully",
        });
    })
);

async function requireOwnedQuiz(teacher, quizId) {
    if (!mongoose.isValidObjectId(quizId)) throw new ApiError("Invalid Quiz ID", 400);
    const quiz = await Quiz.findById(quizId);
    if (!quiz) throw new NotFoundError("Quiz not found");
    await requireOwnedCourse(teacher, quiz.course);
    return quiz;
}

router.get(
    "/quizzes/:id",
    asyncHandler(async (req, res) => {
        const quiz = await requireOwnedQuiz(req.user, req.params.id);

        const attempts = await QuizAttempt.find({ quiz: quiz._id })
            .populate({ path: "student", select: "name email" })
            .lean();

        res.json({
            success: true,
            result: {
                ...quiz.toObject(),
                _id: quiz._id.toString(),
                id: quiz._id.toString(),
                course: quiz.course.toString(),
                attempts: attempts.map((a) => ({
                    ...a,
                    _id: a._id.toString(),
                    id: a._id.toString(),
                    quiz: a.quiz.toString(),
                    student: a.student
                        ? { ...a.student, _id: a.student._id.toString(), id: a.student._id.toString() }
                        : null,
                    createdAt: a.createdAt ? a.createdAt.toISOString() : null,
                })),
            },
        });
    })
);

router.put(
    "/quizzes/:id",
    asyncHandler(async (req, res) => {
        const quiz = await requireOwnedQuiz(req.user, req.params.id);
        const body = req.body || {};

        if (body.title) quiz.title = body.title;
        if (body.description !== undefined) quiz.description = body.description;
        if (body.timeLimit) quiz.timeLimit = Number(body.timeLimit);
        if (Array.isArray(body.questions)) quiz.questions = body.questions;
        if (body.isPublished !== undefined) quiz.isPublished = Boolean(body.isPublished);

        await quiz.save();
        res.json({
            success: true,
            result: { ...quiz.toObject(), _id: quiz._id.toString(), id: quiz._id.toString() },
            message: "Quiz updated successfully",
        });
    })
);

router.delete(
    "/quizzes/:id",
    asyncHandler(async (req, res) => {
        const quiz = await requireOwnedQuiz(req.user, req.params.id);
        await Quiz.findByIdAndDelete(quiz._id);
        await QuizAttempt.deleteMany({ quiz: quiz._id });
        res.json({ success: true, message: "Quiz deleted successfully" });
    })
);

// ---------- Students ----------
router.get(
    "/students",
    asyncHandler(async (req, res) => {
        const search = req.query.search || "";
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;

        const courseIds = await Course.find(ownedBy(req.user)).distinct("_id");

        const query = { role: "student", enrolledCourses: { $in: courseIds } };
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
                { phone: { $regex: search, $options: "i" } },
            ];
        }

        const [students, total] = await Promise.all([
            User.find(query).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
            User.countDocuments(query),
        ]);

        const allProgress = await Progress.find({
            student: { $in: students.map((s) => s._id) },
            course: { $in: courseIds },
        })
            .populate("course", "title")
            .lean();

        const progressByStudent = new Map();
        allProgress.forEach((p) => {
            const key = p.student.toString();
            if (!progressByStudent.has(key)) progressByStudent.set(key, []);
            progressByStudent.get(key).push(p);
        });

        res.json({
            success: true,
            result: {
                students: students.map((student) => ({
                    ...student,
                    _id: student._id.toString(),
                    id: student._id.toString(),
                    coursesProgress: (progressByStudent.get(student._id.toString()) || []).map((p) => ({
                        courseId: p.course?._id?.toString(),
                        courseTitle: p.course?.title,
                        completionPercentage: p.completionPercentage,
                        completedLessonsCount: p.completedLessons?.length || 0,
                    })),
                })),
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    })
);

router.get(
    "/students/:id",
    asyncHandler(async (req, res) => {
        const courseIds = await Course.find(ownedBy(req.user)).distinct("_id");

        const student = await User.findOne({
            _id: req.params.id,
            role: "student",
            enrolledCourses: { $in: courseIds },
        }).lean();
        if (!student) throw new NotFoundError("Student not found in your courses");

        const progressRecords = await Progress.find({ student: student._id, course: { $in: courseIds } })
            .populate("course", "title")
            .lean();

        const coursesProgress = progressRecords.map((p) => ({
            courseId: p.course?._id?.toString(),
            courseTitle: p.course?.title || "Untitled Course",
            completionPercentage: p.completionPercentage || 0,
            completedLessonsCount: p.completedLessons?.length || 0,
            lastAccessed: p.lastAccessed,
        }));

        const assignmentIds = await Assignment.find({ course: { $in: courseIds } }).distinct("_id");
        const submissions = await AssignmentSubmission.find({
            student: student._id,
            assignment: { $in: assignmentIds },
        })
            .populate("assignment", "title dueDate totalMarks course")
            .sort({ createdAt: -1 })
            .lean();

        const submissionList = submissions.map((sub) => ({
            _id: sub._id.toString(),
            assignmentTitle: sub.assignment?.title || "Unknown Assignment",
            status: sub.status,
            marksAwarded: sub.marksAwarded,
            totalMarks: sub.assignment?.totalMarks || 100,
            feedback: sub.feedback || "",
            submittedAt: sub.createdAt,
        }));

        const graded = submissionList.filter((s) => s.marksAwarded != null);
        const assignmentAvg = graded.length
            ? Math.round(graded.reduce((sum, s) => sum + (s.marksAwarded / s.totalMarks) * 100, 0) / graded.length)
            : 0;
        const avgCompletion = coursesProgress.length
            ? Math.round(coursesProgress.reduce((sum, c) => sum + c.completionPercentage, 0) / coursesProgress.length)
            : 0;

        res.json({
            success: true,
            data: {
                student: {
                    _id: student._id.toString(),
                    name: student.name,
                    email: student.email,
                    phone: student.phone || "",
                    gender: student.gender || "",
                    status: student.status || "Active",
                    createdAt: student.createdAt,
                },
                coursesProgress,
                submissions: submissionList,
                stats: {
                    assignmentAvg,
                    avgCompletion,
                    totalSubmissions: submissionList.length,
                    pendingSubmissions: submissionList.filter((s) => s.status === "Submitted").length,
                },
            },
        });
    })
);

// Student performance overview with alerts
router.get(
    "/students-performance",
    asyncHandler(async (req, res) => {
        const query = { ...ownedBy(req.user) };
        if (req.query.courseId) query._id = req.query.courseId;

        const courses = await Course.find(query).lean();
        const courseIds = courses.map((c) => c._id);

        const students = await User.find({ role: "student", enrolledCourses: { $in: courseIds } }).lean();

        const assignments = await Assignment.find({ course: { $in: courseIds } }).lean();
        const assignmentIds = assignments.map((a) => a._id);
        const totalMarksById = new Map(assignments.map((a) => [a._id.toString(), a.totalMarks || 100]));

        const quizIds = (await Quiz.find({ course: { $in: courseIds } }).distinct("_id"));

        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

        const performance = await Promise.all(
            students.map(async (student) => {
                const submissions = await AssignmentSubmission.find({
                    student: student._id,
                    assignment: { $in: assignmentIds },
                    marksAwarded: { $ne: null },
                }).lean();

                const assignmentAvg = submissions.length
                    ? Math.round(
                          submissions.reduce((sum, sub) => {
                              const total = totalMarksById.get(sub.assignment.toString()) || 100;
                              return sum + (sub.marksAwarded / total) * 100;
                          }, 0) / submissions.length
                      )
                    : 0;

                const quizAttempts = await QuizAttempt.find({ student: student._id, quiz: { $in: quizIds } }).lean();
                const quizAvg = quizAttempts.length
                    ? Math.round(
                          quizAttempts.reduce((sum, a) => sum + (a.score / a.totalQuestions) * 100, 0) / quizAttempts.length
                      )
                    : 0;

                const progressRecords = await Progress.find({ student: student._id, course: { $in: courseIds } }).lean();
                const completionScore = progressRecords.length
                    ? Math.round(
                          progressRecords.reduce((sum, p) => sum + (p.completionPercentage || 0), 0) / progressRecords.length
                      )
                    : 0;

                // Trend: last 30 days vs the 30 days before
                const pct = (subs) =>
                    subs.length
                        ? subs.reduce(
                              (sum, s) => sum + (s.marksAwarded / (totalMarksById.get(s.assignment.toString()) || 100)) * 100,
                              0
                          ) / subs.length
                        : null;
                const recentPct = pct(submissions.filter((s) => s.createdAt >= thirtyDaysAgo));
                const priorPct = pct(submissions.filter((s) => s.createdAt >= sixtyDaysAgo && s.createdAt < thirtyDaysAgo));
                const trend = recentPct != null && priorPct != null ? Math.round(recentPct - priorPct) : 0;

                const alerts = [];
                if (assignmentAvg < 70) alerts.push("Low assignment scores");
                if (quizAvg < 70) alerts.push("Low quiz performance");
                if (completionScore < 60) alerts.push("Low course completion");
                if (submissions.length === 0 && quizAttempts.length === 0) alerts.push("No submissions yet");

                return {
                    id: student._id.toString(),
                    name: student.name,
                    email: student.email,
                    assignmentAvg,
                    quizAvg,
                    completionScore,
                    trend,
                    alerts,
                };
            })
        );

        res.json({
            success: true,
            data: { students: performance, totalStudents: performance.length, courseCount: courseIds.length },
        });
    })
);

// ---------- Messages with students ----------
router.get(
    "/messages",
    asyncHandler(async (req, res) => {
        const teacherId = req.user.id;
        const courseIds = await Course.find(ownedBy(req.user)).distinct("_id");

        const students = await User.find({ role: "student", enrolledCourses: { $in: courseIds } })
            .select("name email")
            .lean();
        const studentIds = students.map((s) => s._id);

        const messages = await Message.find({
            $or: [
                { sender: teacherId, recipient: { $in: studentIds } },
                { recipient: teacherId, sender: { $in: studentIds } },
            ],
        })
            .sort({ createdAt: -1 })
            .lean();

        const contacts = students.map((student) => {
            const thread = messages.filter(
                (m) => m.sender.toString() === student._id.toString() || m.recipient.toString() === student._id.toString()
            );
            const last = thread[0] || null;
            return {
                _id: student._id.toString(),
                name: student.name,
                email: student.email,
                lastMessage: last
                    ? {
                          content: last.content,
                          createdAt: last.createdAt,
                          fromMe: last.sender.toString() === teacherId,
                      }
                    : null,
                unreadCount: thread.filter((m) => m.recipient.toString() === teacherId && !m.isRead).length,
            };
        });

        contacts.sort((a, b) => {
            if (!a.lastMessage && !b.lastMessage) return a.name.localeCompare(b.name);
            if (!a.lastMessage) return 1;
            if (!b.lastMessage) return -1;
            return new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt);
        });

        res.json({ success: true, data: { contacts } });
    })
);

// Bulk message must be declared before "/messages/:studentId"
router.post(
    "/messages/bulk",
    asyncHandler(async (req, res) => {
        const { courseId, content } = req.body || {};
        if (!content || !content.trim()) throw new ValidationError("Message content is required");

        const courseQuery = ownedBy(req.user);
        if (courseId) courseQuery._id = courseId;

        const courseIds = await Course.find(courseQuery).distinct("_id");
        if (courseIds.length === 0) throw new NotFoundError("No matching course found");

        const students = await User.find({ role: "student", enrolledCourses: { $in: courseIds } })
            .select("_id")
            .lean();
        if (students.length === 0) throw new NotFoundError("No students found to message");

        const trimmed = content.trim();
        await Message.insertMany(
            students.map((s) => ({ sender: req.user.id, recipient: s._id, content: trimmed }))
        );

        await notifyUsers(
            students.map((s) => s._id),
            {
                title: `New message from ${req.user.name}`,
                message: trimmed.slice(0, 120),
                link: "/dashboard/student/messages",
            }
        );

        res.json({
            success: true,
            message: `Message sent to ${students.length} student${students.length !== 1 ? "s" : ""}`,
        });
    })
);

async function teacherHasStudent(teacher, studentId) {
    if (!mongoose.isValidObjectId(studentId)) return null;
    const courseIds = await Course.find(ownedBy(teacher)).distinct("_id");
    return User.findOne({ _id: studentId, role: "student", enrolledCourses: { $in: courseIds } }).lean();
}

router.get(
    "/messages/:studentId",
    asyncHandler(async (req, res) => {
        const { studentId } = req.params;
        const teacherId = req.user.id;

        const student = await teacherHasStudent(req.user, studentId);
        if (!student) throw new NotFoundError("Student not found in your courses");

        const messages = await Message.find({
            $or: [
                { sender: teacherId, recipient: studentId },
                { sender: studentId, recipient: teacherId },
            ],
        })
            .sort({ createdAt: 1 })
            .lean();

        await Message.updateMany({ sender: studentId, recipient: teacherId, isRead: false }, { isRead: true });

        res.json({
            success: true,
            data: {
                student: { _id: student._id.toString(), name: student.name, email: student.email },
                messages: messages.map((m) => ({
                    _id: m._id.toString(),
                    content: m.content,
                    fromMe: m.sender.toString() === teacherId,
                    createdAt: m.createdAt,
                })),
            },
        });
    })
);

router.post(
    "/messages/:studentId",
    asyncHandler(async (req, res) => {
        const { studentId } = req.params;

        const student = await teacherHasStudent(req.user, studentId);
        if (!student) throw new NotFoundError("Student not found in your courses");

        const content = req.body?.content;
        if (!content || !content.trim()) throw new ValidationError("Message content is required");

        const message = await Message.create({
            sender: req.user.id,
            recipient: studentId,
            content: content.trim(),
        });

        await createNotification({
            userId: studentId,
            title: `New message from ${req.user.name}`,
            message: content.trim().slice(0, 120),
            link: "/dashboard/student/messages",
        });

        res.json({
            success: true,
            data: { _id: message._id.toString(), content: message.content, fromMe: true, createdAt: message.createdAt },
        });
    })
);

// ---------- Notifications ----------
router.get(
    "/notifications",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getStudentNotifications(req.user.id) });
    })
);

router.put(
    "/notifications",
    asyncHandler(async (req, res) => {
        const { notificationId, markAll } = req.body || {};

        if (markAll) {
            const result = await markAllNotificationsAsRead(req.user.id);
            return res.json({ success: true, result, message: "All notifications marked as read" });
        }

        if (!notificationId) throw new ValidationError("Notification ID is required");

        const notification = await markNotificationAsRead(req.user.id, notificationId);
        res.json({ success: true, result: notification, message: "Notification marked as read" });
    })
);

router.delete(
    "/notifications",
    asyncHandler(async (req, res) => {
        const { notificationId } = req.body || {};
        if (!notificationId) throw new ValidationError("Notification ID is required");

        const result = await deleteNotification(req.user.id, notificationId);
        res.json({ success: true, result, message: "Notification deleted" });
    })
);

export default router;
