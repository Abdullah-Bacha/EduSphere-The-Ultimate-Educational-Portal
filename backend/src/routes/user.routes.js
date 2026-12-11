import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "#models/User.js";
import { sanitizeUser, sanitizeUsers } from "#utils/serializeUser.js";
import { ApiError, ForbiddenError, NotFoundError, AuthError } from "#utils/apiError.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { authenticate, authorize } from "#middleware/auth.js";

const router = Router();

// Public self-registration always creates a student. Role is never taken from the body,
// otherwise anyone could POST { role: "admin" } and grant themselves admin access.
router.post(
    "/",
    asyncHandler(async (req, res) => {
        const { name, email, password } = req.body || {};
        if (!name || !email || !password) {
            throw new ApiError("Name, Email and Password are required", 400);
        }

        const existing = await User.findOne({ email });
        if (existing) throw new ApiError("Email already exists", 409);

        const user = await User.create({
            name,
            email,
            password: await bcrypt.hash(password, 10),
            role: "student",
        });

        res.status(201).json({
            success: true,
            message: "Registration Successful",
            result: sanitizeUser(user),
        });
    })
);

router.get(
    "/",
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const users = await User.find().sort({ createdAt: -1 });
        res.json({ success: true, result: sanitizeUsers(users) });
    })
);

router.get(
    "/:id",
    authenticate,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        if (req.user.role !== "admin" && req.user.id !== id) throw new ForbiddenError();

        const user = await User.findById(id).select("-password");
        if (!user) throw new NotFoundError("User not found");

        res.json({ success: true, result: user });
    })
);

router.put(
    "/:id",
    authenticate,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        if (req.user.role !== "admin" && req.user.id !== id) throw new ForbiddenError();

        const body = { ...(req.body || {}) };

        // Only admins may change role or status, so a regular user cannot self-promote.
        if (req.user.role !== "admin") {
            delete body.role;
            delete body.status;
        }

        if (body.password) {
            body.password = await bcrypt.hash(body.password, 10);
        } else {
            delete body.password;
        }

        const user = await User.findByIdAndUpdate(id, body, {
            new: true,
            runValidators: true,
        }).select("-password");

        res.json({ success: true, message: "User Updated Successfully", result: user });
    })
);

router.delete(
    "/:id",
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        await User.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: "User Deleted Successfully" });
    })
);

export default router;
