import { ApiError } from "#utils/apiError.js";

// Last middleware: turns every thrown error into the standard JSON response
//   { success: false, message, errors? }
export function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (error instanceof ApiError) {
        return res.status(error.status).json({
            success: false,
            message: error.message,
            ...(error.errors?.length ? { errors: error.errors } : {}),
        });
    }

    if (error instanceof SyntaxError && "body" in error) {
        return res.status(400).json({ success: false, message: "Request body must be valid JSON" });
    }

    if (error.name === "ValidationError" && error.errors) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: Object.values(error.errors).map((e) => e.message),
        });
    }

    if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ success: false, message: "File too large" });
    }

    console.error("[API Error]", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
}
