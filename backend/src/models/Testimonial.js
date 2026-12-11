import mongoose from "mongoose";

const TestimonialSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        role: {
            type: String,
            default: "Student",
            trim: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        rating: {
            type: Number,
            min: 1,
            max: 5,
            default: 5,
        },
        approved: {
            type: Boolean,
            default: false,
        },
        // Set when a student submits feedback. Course reviews also use this field.
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true,
        },
        // null for site-wide feedback; set for a course review.
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

export default mongoose.models.Testimonial || mongoose.model("Testimonial", TestimonialSchema);
