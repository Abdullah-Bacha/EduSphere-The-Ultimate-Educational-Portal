import { Router } from "express";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import * as publicService from "#services/publicService.js";
import * as courseService from "#services/courseService.js";
import * as teacherService from "#services/teacherService.js";
import * as categoryService from "#services/categoryService.js";
import * as contactService from "#services/contactMessageService.js";
import * as dashboardService from "#services/dashboardService.js";
import * as enrollmentService from "#services/enrollmentService.js";
import * as websiteSettingService from "#services/websiteSettingService.js";
import * as leaderService from "#services/leaderService.js";
import * as testimonialService from "#services/testimonialService.js";

// Read endpoints used by the frontend's server components.
// Public ones need no login; admin-only ones are guarded per route.
const router = Router();

// ---------- Public ----------
router.get("/website-settings", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await websiteSettingService.getWebsiteSettings() });
}));

router.get("/leaders", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await leaderService.getLeaders() });
}));

router.get("/testimonials", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await testimonialService.getTestimonials() });
}));

router.get("/public-stats", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await publicService.getPublicStats() });
}));

router.get("/home", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await publicService.getHomePageData() });
}));

router.get("/featured-courses", asyncHandler(async (req, res) => {
    const limit = parseInt(req.query.limit) || 6;
    res.json({ success: true, result: await courseService.getFeaturedCourses(limit) });
}));

router.get("/featured-teachers", asyncHandler(async (req, res) => {
    const limit = parseInt(req.query.limit) || 4;
    res.json({ success: true, result: await teacherService.getFeaturedTeachers(limit) });
}));

router.get("/public-categories", asyncHandler(async (req, res) => {
    const limit = parseInt(req.query.limit) || 8;
    res.json({ success: true, result: await publicService.getPublicCategories(limit) });
}));

router.get("/teachers-with-stats", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await teacherService.getTeachersWithStats(req.query.search || "") });
}));

router.get("/public-teachers", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await publicService.getPublicTeachers(req.query.search || "") });
}));

// ---------- Any logged-in user ----------
router.get("/teacher-names", authenticate, asyncHandler(async (req, res) => {
    res.json({ success: true, result: await teacherService.getTeacherNames() });
}));

router.get("/category-names", authenticate, asyncHandler(async (req, res) => {
    res.json({ success: true, result: await categoryService.getCategoryNames() });
}));

// ---------- Admin only ----------
router.use(authenticate, authorize("admin"));

router.get("/courses", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await courseService.getAllCourses() });
}));

router.get("/recent-courses", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await dashboardService.getRecentCourses() });
}));

router.get("/recent-users", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await dashboardService.getRecentUsers() });
}));

router.get("/revenue", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await enrollmentService.getRevenueReport() });
}));

router.get("/contact-messages", asyncHandler(async (req, res) => {
    res.json({
        success: true,
        result: await contactService.getContactMessages({
            search: req.query.search || "",
            status: req.query.status || "",
        }),
    });
}));

router.get("/contact-stats", asyncHandler(async (req, res) => {
    res.json({ success: true, result: await contactService.getContactMessageStats() });
}));

export default router;
