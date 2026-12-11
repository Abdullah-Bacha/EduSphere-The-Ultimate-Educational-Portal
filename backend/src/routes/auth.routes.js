import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "#models/User.js";
import { generateToken, verifyToken } from "#utils/jwt.js";
import { rateLimit } from "#utils/rateLimiter.js";
import { ValidationError } from "#utils/apiError.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { authenticate } from "#middleware/auth.js";

const router = Router();
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7 * 1000;

function setTokenCookie(res, token) {
    res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: COOKIE_MAX_AGE,
        path: "/",
    });
}

function publicUser(user) {
    return { id: user._id, name: user.name, email: user.email, role: user.role };
}

router.post(
    "/login",
    asyncHandler(async (req, res) => {
        const { email, password } = req.body || {};

        if (!email || !password) {
            throw new ValidationError("Email and password are required");
        }

        // Two limits: per account (guards one email) and per client IP (guards spraying many emails).
        const ipLimit = rateLimit(`ip:${req.ip}`, 30, 15 * 60 * 1000);
        if (ipLimit.limited) {
            return res.status(429).json({ success: false, message: ipLimit.message });
        }
        const limit = rateLimit(`email:${String(email).toLowerCase()}`, 5, 15 * 60 * 1000);
        if (limit.limited) {
            return res.status(429).json({ success: false, message: limit.message });
        }

        const user = await User.findOne({ email }).select("+tokenVersion");
        const isMatch = user ? await bcrypt.compare(password, user.password) : false;

        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Invalid Email or Password" });
        }

        const token = generateToken({
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            tv: user.tokenVersion ?? 0,
        });

        setTokenCookie(res, token);
        res.json({ success: true, message: "Login Successful", token, user: publicUser(user) });
    })
);

router.post(
    "/register",
    asyncHandler(async (req, res) => {
        // Self-registration always creates a student. Role is never taken from the body.
        const { name, email, password } = req.body || {};

        if (!name || !email || !password) {
            throw new ValidationError("Name, email, and password are required");
        }
        if (password.length < 6) {
            throw new ValidationError("Password must be at least 6 characters");
        }

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(400).json({ success: false, message: "Email already registered" });
        }

        const user = new User({
            name,
            email,
            password: await bcrypt.hash(password, 10),
            role: "student",
            status: "Active",
        });
        await user.save();

        const token = generateToken({
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            tv: 0,
        });

        setTokenCookie(res, token);
        res.json({
            success: true,
            message: "Registration successful",
            token,
            user: publicUser(user),
        });
    })
);

router.post(
    "/logout",
    asyncHandler(async (req, res) => {
        // Bump the stored version so this token (and any copy of it) stops working everywhere.
        const decoded = verifyToken(req.cookies?.token);
        if (decoded?.id) {
            await User.updateOne({ _id: decoded.id }, { $inc: { tokenVersion: 1 } });
        }
        res.clearCookie("token", { path: "/" });
        res.json({ success: true, message: "Logged Out Successfully" });
    })
);

router.get("/me", authenticate, (req, res) => {
    res.json({ success: true, result: req.user });
});

router.post(
    "/forgot-password",
    asyncHandler(async (req, res) => {
        const email = String(req.body?.email ?? "").trim().toLowerCase();
        if (!email) {
            return res.status(400).json({ success: false, message: "Email is required." });
        }

        await User.findOne({ email }).select("_id").lean();

        res.json({
            success: true,
            message: "If an account exists for that email, you'll receive password reset instructions shortly.",
        });
    })
);

export default router;
