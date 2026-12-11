import { Router } from "express";
import multer from "multer";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { ValidationError } from "#utils/apiError.js";
import { isStorageConfigured, uploadBuffer } from "#services/storageService.js";

const router = Router();

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
    "application/zip",
];

// Files stay in memory and go straight to Cloudinary; nothing is written to disk.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE },
});

router.post(
    "/",
    authenticate,
    authorize("admin", "teacher", "student"),
    upload.single("file"),
    asyncHandler(async (req, res) => {
        const file = req.file;

        if (!file) throw new ValidationError("No file provided");
        if (!ALLOWED_TYPES.includes(file.mimetype)) {
            throw new ValidationError("File type not allowed. Allowed types: PDF, Images, Documents, Zip");
        }
        if (!isStorageConfigured()) {
            throw new ValidationError("File storage is not configured on the server.");
        }

        const stored = await uploadBuffer(file.buffer, { folder: "edusphere/assignments" });

        res.json({
            success: true,
            result: { url: stored.url, name: file.originalname, size: file.size },
        });
    })
);

export default router;
