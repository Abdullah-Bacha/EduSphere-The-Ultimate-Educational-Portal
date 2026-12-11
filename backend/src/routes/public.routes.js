import { Router } from "express";
import NewsletterSubscriber from "#models/NewsletterSubscriber.js";
import { rateLimit } from "#utils/rateLimiter.js";
import { ApiError, ValidationError } from "#utils/apiError.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { validateEmail } from "#validations/commonValidation.js";
import { createContactMessage } from "#services/contactMessageService.js";

// Public, unauthenticated endpoints: contact form and newsletter sign-up.
const router = Router();

router.post(
    "/contact",
    asyncHandler(async (req, res) => {
        const body = req.body || {};
        const name = String(body.name ?? "").trim();
        const email = String(body.email ?? "").trim();
        const subject = String(body.subject ?? "").trim() || "General Inquiry";
        const message = String(body.message ?? "").trim();

        const errors = [];
        if (!name) errors.push("Name is required.");
        if (!email) errors.push("Email is required.");
        if (!message) errors.push("Message is required.");
        if (errors.length > 0) throw new ValidationError("Validation failed.", errors);

        const result = await createContactMessage({ name, email, subject, message });
        res.status(201).json({ success: true, message: "Message sent successfully.", result });
    })
);

router.post(
    "/newsletter",
    asyncHandler(async (req, res) => {
        const normalized = String(req.body?.email || "").trim().toLowerCase();

        const emailValidation = validateEmail(normalized);
        if (!emailValidation.valid) throw new ValidationError(emailValidation.error);

        // 3 subscription attempts per IP per hour
        const clientIp = req.ip || "unknown";
        const limit = rateLimit(`newsletter-${clientIp}`, 3, 60 * 60 * 1000);
        if (limit.limited) {
            throw new ApiError("Too many subscription attempts. Please try again later.", 429);
        }

        const existing = await NewsletterSubscriber.findOne({ email: normalized }).lean();
        if (existing) {
            return res.json({ success: true, message: "You're already subscribed!" });
        }

        await NewsletterSubscriber.create({ email: normalized });
        res.json({ success: true, message: "Thanks for subscribing!" });
    })
);

export default router;
