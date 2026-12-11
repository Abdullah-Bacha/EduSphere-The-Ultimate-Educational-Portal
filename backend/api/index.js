// Vercel serverless entry point for the Express API.
// Vercel invokes this handler per request, so the database connection is
// established lazily (connectDB caches the connection between invocations).
import app from "../src/app.js";
import { connectDB } from "../src/config/db.js";

let dbReady = null;

export default async function handler(req, res) {
    try {
        dbReady ??= connectDB();
        await dbReady;
    } catch (error) {
        dbReady = null;
        console.error("Database connection failed:", error.message);
        return res.status(503).json({ success: false, message: "Database unavailable" });
    }

    return app(req, res);
}
