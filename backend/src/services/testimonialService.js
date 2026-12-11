import dbConnect from "#config/dbConnect.js";
import Testimonial from "#models/Testimonial.js";
import User from "#models/User.js";
import { ApiError, ValidationError } from "#utils/apiError.js";

const DEFAULT_TESTIMONIALS = [
    {
        name: "Sarah Ahmed",
        role: "Web Development Student",
        message:
            "LMS University gave me the flexibility to learn at my own pace while still having access to expert instructors. The practical projects helped me feel much more confident about my skills.",
        rating: 5,
        approved: true,
    },
    {
        name: "Hamza Ali",
        role: "Data Analytics Student",
        message:
            "The courses are structured really well, and the combination of live classes, quizzes, and practical assignments made learning much easier.",
        rating: 5,
        approved: true,
    },
    {
        name: "Ayesha Khan",
        role: "UI/UX Design Student",
        message:
            "I loved being able to learn from home while following a clear course structure. The instructors were supportive and the learning experience felt very practical.",
        rating: 5,
        approved: true,
    },
];

function serialize(doc) {
    return { ...doc, _id: String(doc._id) };
}

export async function getTestimonials() {
    await dbConnect();

    const count = await Testimonial.countDocuments();
    if (count === 0) {
        await Testimonial.insertMany(DEFAULT_TESTIMONIALS);
    }

    // Homepage testimonials are site-wide only; course reviews belong on their course page.
    const testimonials = await Testimonial.find({ approved: true, course: null })
        .sort({ createdAt: -1 })
        .lean();
    return testimonials.map(serialize);
}

export async function getAllTestimonials() {
    await dbConnect();
    const testimonials = await Testimonial.find().sort({ createdAt: -1 }).lean();
    return testimonials.map(serialize);
}

export async function createTestimonial(data) {
    await dbConnect();
    const testimonial = await Testimonial.create(data);
    return serialize(testimonial.toObject());
}

export async function updateTestimonial(id, data) {
    await dbConnect();
    const testimonial = await Testimonial.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
    return testimonial ? serialize(testimonial) : null;
}

export async function deleteTestimonial(id) {
    await dbConnect();
    await Testimonial.findByIdAndDelete(id);
}

// ---------- Student site-wide feedback (one per student) ----------
// The student page uses content/isActive names. Stored docs use message/approved
// so admin approval and the homepage can read them.
function toStudentFeedback(doc) {
    return {
        _id: String(doc._id),
        content: doc.message,
        rating: doc.rating,
        isActive: doc.approved,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    };
}

export async function getStudentFeedback(studentId) {
    await dbConnect();
    const doc = await Testimonial.findOne({ student: studentId, course: null }).lean();
    return doc ? toStudentFeedback(doc) : null;
}

export async function submitStudentFeedback(studentId, { content, rating }) {
    await dbConnect();

    const message = String(content ?? "").trim();
    if (!message) throw new ValidationError("Feedback content is required");
    if (message.length > 500) throw new ValidationError("Feedback must be 500 characters or less");

    const existing = await Testimonial.findOne({ student: studentId, course: null }).lean();
    if (existing) throw new ApiError("You have already submitted feedback.", 409);

    const user = await User.findById(studentId).select("name").lean();
    if (!user) throw new ApiError("Student not found", 404);

    const numericRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));

    const doc = await Testimonial.create({
        student: studentId,
        course: null,
        name: user.name,
        role: "Student",
        message,
        rating: numericRating,
        approved: false,
    });

    return toStudentFeedback(doc.toObject());
}
