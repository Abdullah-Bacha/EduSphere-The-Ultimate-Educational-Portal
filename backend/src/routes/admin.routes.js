import { Router } from "express";
import { authenticate, authorize } from "#middleware/auth.js";
import bcrypt from "bcryptjs";
import { getStudentNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotification } from "#services/notificationService.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ApiError, NotFoundError, ValidationError } from "#utils/apiError.js";
import { sanitizeUser } from "#utils/serializeUser.js";
import User from "#models/User.js";
import Course from "#models/Course.js";
import Certificate from "#models/Certificate.js";
import { validateWebsiteSettingPayload } from "#validations/websiteSettingValidation.js";
import { getAllCertificates, getCertificateStats, revokeCertificate } from "#services/adminCertificateService.js";
import { getCoursesForApproval, setCourseApproval } from "#services/courseApprovalService.js";
import { getEnrollmentOverview } from "#services/enrollmentService.js";
import { exportCsv } from "#services/exportService.js";
import { getLeaders, createLeader, updateLeader, deleteLeader } from "#services/leaderService.js";
import { getAssessmentOverview } from "#services/oversightService.js";
import { getProgressOverview } from "#services/adminProgressService.js";
import { globalSearch } from "#services/adminSearchService.js";
import {
    getAllTestimonials,
    createTestimonial,
    updateTestimonial,
    deleteTestimonial,
} from "#services/testimonialService.js";
import { getWebsiteSettings, updateWebsiteSettings } from "#services/websiteSettingService.js";

const router = Router();

// Every route in this file is admin-only.
router.use(authenticate, authorize("admin"));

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

// ---------- Certificates ----------
router.get(
    "/certificates",
    asyncHandler(async (req, res) => {
        const [certificates, stats] = await Promise.all([
            getAllCertificates(req.query.search || ""),
            getCertificateStats(),
        ]);
        res.json({ success: true, result: { certificates, stats } });
    })
);

router.delete(
    "/certificates/:id",
    asyncHandler(async (req, res) => {
        const deleted = await revokeCertificate(req.params.id);
        if (!deleted) throw new NotFoundError("Certificate not found");
        res.json({ success: true });
    })
);

// ---------- Course approvals ----------
router.get(
    "/course-approvals",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getCoursesForApproval() });
    })
);

router.patch(
    "/course-approvals/:id",
    asyncHandler(async (req, res) => {
        let updated;
        try {
            updated = await setCourseApproval(req.params.id, req.body?.status);
        } catch (error) {
            if (error.message === "Invalid status value.") throw new ValidationError(error.message);
            throw error;
        }
        if (!updated) throw new NotFoundError("Course not found");
        res.json({ success: true, result: updated });
    })
);

// ---------- Enrolments, progress, assessments, search ----------
router.get(
    "/enrollments",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getEnrollmentOverview() });
    })
);

router.get(
    "/progress",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getProgressOverview() });
    })
);

router.get(
    "/oversight",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getAssessmentOverview() });
    })
);

router.get(
    "/search",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await globalSearch(req.query.q || "") });
    })
);

// ---------- CSV export ----------
router.get(
    "/export",
    asyncHandler(async (req, res) => {
        let exported;
        try {
            exported = await exportCsv(req.query.type || "");
        } catch (error) {
            if (error.message === "Invalid export type.") throw new ValidationError(error.message);
            throw error;
        }
        res.set({
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${exported.filename}"`,
        });
        res.send(exported.csv);
    })
);

// ---------- Leaders ----------
router.get(
    "/leaders",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getLeaders() });
    })
);

router.post(
    "/leaders",
    asyncHandler(async (req, res) => {
        const body = req.body || {};
        const name = String(body.name ?? "").trim();
        const title = String(body.title ?? "").trim();
        if (!name || !title) throw new ValidationError("Name and title are required.");

        const leader = await createLeader({
            name,
            title,
            quote: String(body.quote ?? "").trim(),
            image: String(body.image ?? "").trim(),
            order: Number(body.order) || 0,
        });
        res.status(201).json({ success: true, result: leader });
    })
);

router.put(
    "/leaders/:id",
    asyncHandler(async (req, res) => {
        const body = req.body || {};
        const payload = {};
        if (body.name !== undefined) payload.name = String(body.name).trim();
        if (body.title !== undefined) payload.title = String(body.title).trim();
        if (body.quote !== undefined) payload.quote = String(body.quote).trim();
        if (body.image !== undefined) payload.image = String(body.image).trim();
        if (body.order !== undefined) payload.order = Number(body.order) || 0;

        const leader = await updateLeader(req.params.id, payload);
        if (!leader) throw new NotFoundError("Leader not found.");
        res.json({ success: true, result: leader });
    })
);

router.delete(
    "/leaders/:id",
    asyncHandler(async (req, res) => {
        await deleteLeader(req.params.id);
        res.json({ success: true, message: "Leader deleted." });
    })
);

// ---------- Testimonials ----------
router.get(
    "/testimonials",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getAllTestimonials() });
    })
);

router.post(
    "/testimonials",
    asyncHandler(async (req, res) => {
        const body = req.body || {};
        const name = String(body.name ?? "").trim();
        const message = String(body.message ?? "").trim();
        if (!name || !message) throw new ValidationError("Name and message are required.");

        const testimonial = await createTestimonial({
            name,
            role: String(body.role ?? "Student").trim(),
            message,
            rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
            approved: Boolean(body.approved),
        });
        res.status(201).json({ success: true, result: testimonial });
    })
);

router.put(
    "/testimonials/:id",
    asyncHandler(async (req, res) => {
        const body = req.body || {};
        const payload = {};
        if (body.name !== undefined) payload.name = String(body.name).trim();
        if (body.role !== undefined) payload.role = String(body.role).trim();
        if (body.message !== undefined) payload.message = String(body.message).trim();
        if (body.rating !== undefined) payload.rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
        if (body.approved !== undefined) payload.approved = Boolean(body.approved);

        const testimonial = await updateTestimonial(req.params.id, payload);
        if (!testimonial) throw new NotFoundError("Testimonial not found.");
        res.json({ success: true, result: testimonial });
    })
);

router.delete(
    "/testimonials/:id",
    asyncHandler(async (req, res) => {
        await deleteTestimonial(req.params.id);
        res.json({ success: true, message: "Testimonial deleted." });
    })
);

// ---------- Website settings ----------
router.get(
    "/website-settings",
    asyncHandler(async (req, res) => {
        res.json({ success: true, result: await getWebsiteSettings() });
    })
);

router.put(
    "/website-settings",
    asyncHandler(async (req, res) => {
        const { valid, errors, payload } = validateWebsiteSettingPayload(req.body);
        if (!valid) throw new ValidationError("Validation failed.", errors);

        const settings = await updateWebsiteSettings(payload);
        res.json({ success: true, result: settings, message: "Website settings updated." });
    })
);

// ---------- Trends (last 6 months) ----------
function last6Months() {
    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setDate(1);
        d.setMonth(d.getMonth() - i);
        months.push({
            label: d.toLocaleString("en-US", { month: "short", year: "2-digit" }),
            start: new Date(d.getFullYear(), d.getMonth(), 1),
            end: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59),
        });
    }
    return months;
}

router.get(
    "/trends",
    asyncHandler(async (req, res) => {
        const months = last6Months();
        const count = (Model, field, extra = {}) =>
            Promise.all(
                months.map((m) => Model.countDocuments({ ...extra, [field]: { $gte: m.start, $lte: m.end } }))
            );

        const [students, teachers, courses, certificates] = await Promise.all([
            count(User, "createdAt", { role: "student" }),
            count(User, "createdAt", { role: "teacher" }),
            count(Course, "createdAt"),
            count(Certificate, "issueDate"),
        ]);

        const trend = months.map((m, i) => ({
            month: m.label,
            students: students[i],
            teachers: teachers[i],
            courses: courses[i],
            certificates: certificates[i],
        }));

        res.json({ success: true, result: { trend } });
    })
);

export default router;
