import { Router } from "express";
import authRoutes from "#routes/auth.routes.js";
import categoryRoutes from "#routes/category.routes.js";
import courseRoutes from "#routes/course.routes.js";
import dashboardRoutes from "#routes/dashboard.routes.js";
import teacherRoutes from "#routes/teacher.routes.js";
import studentRoutes from "#routes/student.routes.js";
import studentPortalRoutes from "#routes/studentPortal.routes.js";
import teacherPortalRoutes from "#routes/teacherPortal.routes.js";
import assignmentRoutes from "#routes/assignment.routes.js";
import userRoutes from "#routes/user.routes.js";
import announcementRoutes from "#routes/announcement.routes.js";
import adminRoutes from "#routes/admin.routes.js";
import notificationRoutes from "#routes/notification.routes.js";
import publicRoutes from "#routes/public.routes.js";
import uploadRoutes from "#routes/upload.routes.js";
import dataRoutes from "#routes/data.routes.js";

// All routes are mounted under /api.
const router = Router();

// Public and shared
router.use("/auth", authRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/courses", courseRoutes);
router.use("/categories", categoryRoutes);
router.use("/upload", uploadRoutes);
router.use("/data", dataRoutes);
router.use("/notifications", notificationRoutes);
router.use("/users", userRoutes);
router.use("/", publicRoutes); // /api/contact, /api/newsletter

// Role portals
router.use("/admin", adminRoutes);
router.use("/teacher", teacherPortalRoutes);
router.use("/student", studentPortalRoutes);
router.use("/assignments", assignmentRoutes);
router.use("/announcements", announcementRoutes);

// Admin management of people
router.use("/students", studentRoutes);
router.use("/teachers", teacherRoutes);

export default router;
