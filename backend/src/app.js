import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import apiRouter from "#routes/index.js";
import { errorHandler } from "#middleware/errorHandler.js";

const app = express();

// API responses only: security headers. The browser never loads the API directly
// (Next.js proxies /api), so the cross-origin resource policy is left off.
app.use(helmet({ crossOriginResourcePolicy: false }));

app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        credentials: true,
    })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// One line per request: method, path, status and duration. Bodies, cookies and query strings are not logged.
app.use((req, res, next) => {
    const started = process.hrtime.bigint();
    res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - started) / 1e6;
        console.log(`${new Date().toISOString()} ${req.method} ${req.path} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    next();
});

app.get("/health", (req, res) => res.json({ success: true, status: "ok" }));

app.use("/api", apiRouter);

app.use((req, res) => {
    res.status(404).json({ success: false, message: "Route not found" });
});

app.use(errorHandler);


export default app;
