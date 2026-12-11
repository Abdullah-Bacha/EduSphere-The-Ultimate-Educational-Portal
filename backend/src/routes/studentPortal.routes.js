import { Router } from "express";
import mongoose from "mongoose";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ApiError, NotFoundError, ValidationError } from "#utils/apiError.js";
import { sanitizeUser } from "#utils/serializeUser.js";
import Course from "#models/Course.js";
import User from "#models/User.js";
import Message from "#models/Message.js";
import Progress from "#models/Progress.js";
import Assignment from "#models/Assignment.js";
import AssignmentSubmission from "#models/AssignmentSubmission.js";
import Quiz from "#models/Quiz.js";
import QuizAttempt from "#models/QuizAttempt.js";
import Testimonial from "#models/Testimonial.js";
import { getStudentFeedback, submitStudentFeedback } from "#services/testimonialService.js";
import bcrypt from "bcryptjs";
import { createNotification, getStudentNotifications, markNotificationAsRead, markAllNotificationsAsRead } from "#services/notificationService.js";
import { getStudentAssignments, submitAssignment } from "#services/assignmentService.js";
import { getStudentCertificates, generateCertificate } from "#services/certificateService.js";
import { getCourseLessons, getStudentProgress, markLessonComplete } from "#services/lessonService.js";
import { getStudentCourses } from "#services/studentCourseService.js";
import { getStudentQuizzes, submitQuiz } from "#services/quizService.js";

// Everything under /api/student is for logged-in students only.
const router = Router();
router.use(authenticate, authorize("student"));

// Maps a service error message to an HTTP status, falling back to 500.
function fail(error, rules) {
    for (const [matches, status] of rules) {
        if (matches(error.message)) throw new ApiError(error.message, status);
    }
    throw error;
}

// ---------- Dashboard ----------
router.get(
    "/dashboard",
    asyncHandler(async (req, res) => {
        const studentId = req.user.id;

        const user = await User.findById(studentId)
            .populate({ path: "enrolledCourses", select: "title thumbnail category duration instructor level" })
            .lean();
        if (!user) throw new NotFoundError("Student not found");

        const enrolledCourseIds = user.enrolledCourses.map((c) => c._id);

        const progressRecords = await Progress.find({
            student: studentId,
            course: { $in: enrolledCourseIds },
        }).lean();

        const completedLessonsCount = progressRecords.reduce(
            (acc, curr) => acc + (curr.completedLessons?.length || 0),
            0
        );

        const publishedAssignmentIds = await Assignment.find({
            course: { $in: enrolledCourseIds },
            isPublished: true,
        }).distinct("_id");

        const totalAssignmentsCount = publishedAssignmentIds.length;
        const submittedAssignmentsCount = await AssignmentSubmission.countDocuments({
            student: studentId,
            assignment: { $in: publishedAssignmentIds },
        });

        const totalQuizzesCount = await Quiz.countDocuments({
            course: { $in: enrolledCourseIds },
            isPublished: true,
        });
        const completedQuizzesCount = progressRecords.reduce(
            (acc, curr) => acc + (curr.completedQuizzes?.length || 0),
            0
        );

        // Continue learning: most recently accessed course, else first enrolled course
        let continueCourse = null;
        if (progressRecords.length > 0) {
            const sorted = [...progressRecords].sort(
                (a, b) => new Date(b.lastAccessed) - new Date(a.lastAccessed)
            );
            const targetId = sorted[0].course.toString();
            continueCourse = user.enrolledCourses.find((c) => c._id.toString() === targetId);
        } else if (user.enrolledCourses.length > 0) {
            continueCourse = user.enrolledCourses[0];
        }

        const courses = user.enrolledCourses.map((c) => ({
            ...c,
            _id: c._id.toString(),
            id: c._id.toString(),
        }));

        res.json({
            success: true,
            data: {
                name: user.name,
                enrolledCourses: enrolledCourseIds.length,
                completedLessons: completedLessonsCount,
                pendingAssignments: totalAssignmentsCount - submittedAssignmentsCount,
                pendingQuizzes: totalQuizzesCount - completedQuizzesCount,
                courses,
                continueCourse: continueCourse
                    ? {
                          ...continueCourse,
                          _id: continueCourse._id.toString(),
                          id: continueCourse._id.toString(),
                          progress:
                              progressRecords.find((p) => p.course.toString() === continueCourse._id.toString())
                                  ?.completionPercentage || 0,
                      }
                    : null,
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
            if (!currentPassword) {
                throw new ApiError("Current password is required to change password", 400);
            }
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
    "/my-courses",
    asyncHandler(async (req, res) => {
        const result = await getStudentCourses(req.user.id, {
            search: req.query.search || "",
            category: req.query.category || "",
            level: req.query.level || "",
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 10,
        });
        res.json({ success: true, result });
    })
);

router.get(
    "/my-courses/:id",
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) throw new ApiError("Invalid Course ID", 400);

        const user = await User.findById(req.user.id);
        const isEnrolled = user.enrolledCourses.some((courseId) => courseId.toString() === id);
        if (!isEnrolled) throw new ApiError("You are not enrolled in this course", 403);

        const course = await Course.findById(id).lean();
        if (!course) throw new NotFoundError("Course not found");

        res.json({
            success: true,
            result: { ...course, _id: course._id.toString(), id: course._id.toString() },
        });
    })
);

router.get(
    "/courses/:courseId/lessons",
    asyncHandler(async (req, res) => {
        try {
            const lessons = await getCourseLessons(req.user.id, req.params.courseId);
            res.json({ success: true, result: lessons });
        } catch (error) {
            fail(error, [[(m) => m === "Not enrolled in this course", 403]]);
        }
    })
);

// ---------- Progress ----------
router.get(
    "/progress",
    asyncHandler(async (req, res) => {
        const progressList = await Progress.find({ student: req.user.id })
            .populate({ path: "course", select: "title thumbnail category duration instructor" })
            .lean();

        const serialized = progressList.map((p) => ({
            ...p,
            _id: p._id.toString(),
            id: p._id.toString(),
            student: p.student.toString(),
            course: p.course
                ? { ...p.course, _id: p.course._id.toString(), id: p.course._id.toString() }
                : null,
            completedLessons: p.completedLessons.map((id) => id.toString()),
            completedQuizzes: p.completedQuizzes.map((id) => id.toString()),
            lastAccessed: p.lastAccessed ? p.lastAccessed.toISOString() : null,
        }));

        const totalEnrolled = serialized.length;
        const totalCompleted = serialized.filter((p) => p.completionPercentage === 100).length;

        res.json({
            success: true,
            result: {
                progressList: serialized,
                stats: {
                    totalEnrolled,
                    totalCompleted,
                    totalIncomplete: totalEnrolled - totalCompleted,
                    averageProgress:
                        totalEnrolled > 0
                            ? Math.round(serialized.reduce((acc, c) => acc + c.completionPercentage, 0) / totalEnrolled)
                            : 0,
                },
            },
        });
    })
);

router.get(
    "/progress/:courseId",
    asyncHandler(async (req, res) => {
        const progress = await getStudentProgress(req.user.id, req.params.courseId);
        res.json({ success: true, result: progress });
    })
);

router.post(
    "/progress/:courseId",
    asyncHandler(async (req, res) => {
        const { lessonId } = req.body || {};
        if (!lessonId) throw new ValidationError("Lesson ID is required");

        try {
            const completedLessons = await markLessonComplete(req.user.id, req.params.courseId, lessonId);
            res.json({ success: true, result: completedLessons, message: "Lesson marked as complete" });
        } catch (error) {
            fail(error, [[(m) => m === "Not enrolled in this course", 403]]);
        }
    })
);

// ---------- Assignments ----------
router.get(
    "/assignments",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getStudentAssignments(req.user.id) });
    })
);

router.post(
    "/assignments/:id/submit",
    asyncHandler(async (req, res) => {
        const { content, fileUrl, fileName } = req.body || {};
        if (!content?.trim() && !fileUrl) {
            throw new ApiError("Please provide a text answer or upload a file", 400);
        }

        try {
            const submission = await submitAssignment(req.user.id, req.params.id, content || "", fileUrl || "", fileName || "");
            res.json({ success: true, result: submission, message: "Assignment submitted successfully" });
        } catch (error) {
            fail(error, [[(m) => m.includes("Not enrolled"), 403]]);
        }
    })
);

// ---------- Quizzes ----------
router.get(
    "/quizzes",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getStudentQuizzes(req.user.id) });
    })
);

router.post(
    "/quizzes/:id/submit",
    asyncHandler(async (req, res) => {
        const answers = req.body?.answers;
        if (!Array.isArray(answers)) throw new ValidationError("Valid answers array is required");

        try {
            const attempt = await submitQuiz(req.user.id, req.params.id, answers);
            res.json({ success: true, result: attempt, message: "Quiz submitted successfully" });
        } catch (error) {
            fail(error, [[(m) => m.includes("Quiz already attempted"), 409]]);
        }
    })
);

// ---------- Certificates ----------
router.get(
    "/certificates",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getStudentCertificates(req.user.id) });
    })
);

router.post(
    "/certificates",
    asyncHandler(async (req, res) => {
        const { courseId } = req.body || {};
        if (!courseId) throw new ValidationError("Course ID is required");

        try {
            const certificate = await generateCertificate(req.user.id, courseId);
            res.json({ success: true, result: certificate, message: "Certificate generated successfully" });
        } catch (error) {
            fail(error, [[(m) => m.includes("not fully completed"), 400]]);
        }
    })
);

// ---------- Site-wide feedback (one per student, reviewed by admin) ----------
router.get(
    "/testimonials",
    asyncHandler(async (req, res) => {
        const feedback = await getStudentFeedback(req.user.id);
        res.json({ success: true, result: feedback });
    })
);

router.post(
    "/testimonials",
    asyncHandler(async (req, res) => {
        const feedback = await submitStudentFeedback(req.user.id, req.body || {});
        res.status(201).json({
            success: true,
            message: "Thank you! Your feedback was submitted for review.",
            result: feedback,
        });
    })
);

// ---------- Course review (one per student per course) ----------
// Stored using the Testimonial model fields (message/approved). The API returns
// content/isActive, which the student UI expects.
function toCourseReview(doc) {
    return {
        _id: String(doc._id),
        content: doc.message,
        rating: doc.rating,
        isActive: doc.approved,
        student: doc.student ? String(doc.student) : null,
        course: doc.course ? String(doc.course) : null,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    };
}

router.get(
    "/courses/:courseId/review",
    asyncHandler(async (req, res) => {
        const { courseId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(courseId)) throw new ApiError("Invalid course ID", 400);

        const review = await Testimonial.findOne({ student: req.user.id, course: courseId }).lean();
        res.json({ success: true, result: review ? toCourseReview(review) : null });
    })
);

router.post(
    "/courses/:courseId/review",
    asyncHandler(async (req, res) => {
        const { courseId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(courseId)) throw new ApiError("Invalid course ID", 400);

        const { content, rating } = req.body || {};
        if (!content?.trim()) throw new ValidationError("Review content is required");

        const user = await User.findById(req.user.id).select("enrolledCourses name").lean();
        const enrolled = user?.enrolledCourses?.some((id) => id.toString() === courseId);
        if (!enrolled) throw new ApiError("You must be enrolled in this course to review it", 403);

        const review = await Testimonial.findOneAndUpdate(
            { student: req.user.id, course: courseId },
            {
                student: req.user.id,
                course: courseId,
                name: user.name,
                role: "Student",
                message: content.trim(),
                rating: Math.min(5, Math.max(1, Number(rating) || 5)),
                approved: false,
            },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        ).lean();

        res.json({
            success: true,
            result: toCourseReview(review),
            message: "Review submitted for approval.",
        });
    })
);

// ---------- Messages with teachers of enrolled courses ----------
async function teacherForStudent(studentId, enrolledCourses, teacherId) {
    if (!mongoose.isValidObjectId(teacherId)) return null;

    const courses = await Course.find({ _id: { $in: enrolledCourses || [] } }).lean();
    const teacherIds = courses.map((c) => c.teacher?.toString()).filter(Boolean);
    if (!teacherIds.includes(teacherId)) return null;

    return User.findOne({ _id: teacherId, role: "teacher" }).select("name email").lean();
}

router.get(
    "/messages",
    asyncHandler(async (req, res) => {
        const studentId = req.user.id;
        const courses = await Course.find({ _id: { $in: req.user.enrolledCourses || [] } }).lean();
        const teacherIds = [...new Set(courses.map((c) => c.teacher?.toString()).filter(Boolean))];

        const teachers = await User.find({ _id: { $in: teacherIds }, role: "teacher" })
            .select("name email")
            .lean();

        const messages = await Message.find({
            $or: [
                { sender: studentId, recipient: { $in: teacherIds } },
                { recipient: studentId, sender: { $in: teacherIds } },
            ],
        })
            .sort({ createdAt: -1 })
            .lean();

        const contacts = teachers.map((teacher) => {
            const thread = messages.filter(
                (m) =>
                    m.sender.toString() === teacher._id.toString() ||
                    m.recipient.toString() === teacher._id.toString()
            );
            const last = thread[0] || null;
            return {
                _id: teacher._id.toString(),
                name: teacher.name,
                email: teacher.email,
                lastMessage: last
                    ? {
                          content: last.content,
                          createdAt: last.createdAt,
                          fromMe: last.sender.toString() === studentId,
                      }
                    : null,
                unreadCount: thread.filter((m) => m.recipient.toString() === studentId && !m.isRead).length,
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

router.get(
    "/messages/:teacherId",
    asyncHandler(async (req, res) => {
        const { teacherId } = req.params;
        const teacher = await teacherForStudent(req.user.id, req.user.enrolledCourses, teacherId);
        if (!teacher) throw new NotFoundError("Teacher not found for your courses");

        const messages = await Message.find({
            $or: [
                { sender: req.user.id, recipient: teacherId },
                { sender: teacherId, recipient: req.user.id },
            ],
        })
            .sort({ createdAt: 1 })
            .lean();

        await Message.updateMany({ sender: teacherId, recipient: req.user.id, isRead: false }, { isRead: true });

        res.json({
            success: true,
            data: {
                teacher: { _id: teacher._id.toString(), name: teacher.name, email: teacher.email },
                messages: messages.map((m) => ({
                    _id: m._id.toString(),
                    content: m.content,
                    fromMe: m.sender.toString() === req.user.id,
                    createdAt: m.createdAt,
                })),
            },
        });
    })
);

router.post(
    "/messages/:teacherId",
    asyncHandler(async (req, res) => {
        const { teacherId } = req.params;
        const teacher = await teacherForStudent(req.user.id, req.user.enrolledCourses, teacherId);
        if (!teacher) throw new NotFoundError("Teacher not found for your courses");

        const content = req.body?.content;
        if (!content || !content.trim()) throw new ValidationError("Message content is required");

        const message = await Message.create({
            sender: req.user.id,
            recipient: teacherId,
            content: content.trim(),
        });

        await createNotification({
            userId: teacherId,
            title: `New message from ${req.user.name}`,
            message: content.trim().slice(0, 120),
            link: "/dashboard/teacher/messages",
        });

        res.json({
            success: true,
            data: {
                _id: message._id.toString(),
                content: message.content,
                fromMe: true,
                createdAt: message.createdAt,
            },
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

export default router;
