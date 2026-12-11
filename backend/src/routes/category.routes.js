import { Router } from "express";
import { authenticate, authorize } from "#middleware/auth.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import { NotFoundError } from "#utils/apiError.js";
import {
    getCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    deleteCategory,
} from "#services/categoryService.js";

const router = Router();

router.use(authenticate, authorize("admin"));

router.get(
    "/",
    asyncHandler(async (req, res) => {
        const categories = await getCategories(req.query.search || "");
        res.json({ success: true, result: categories });
    })
);

router.post(
    "/",
    asyncHandler(async (req, res) => {
        const category = await createCategory(req.body);
        res.json({ success: true, result: category });
    })
);

router.get(
    "/:id",
    asyncHandler(async (req, res) => {
        const category = await getCategoryById(req.params.id);
        if (!category) throw new NotFoundError("Category not found");
        res.json({ success: true, result: category });
    })
);

router.put(
    "/:id",
    asyncHandler(async (req, res) => {
        const category = await updateCategory(req.params.id, req.body);
        if (!category) throw new NotFoundError("Category not found");
        res.json({ success: true, result: category });
    })
);

router.delete(
    "/:id",
    asyncHandler(async (req, res) => {
        const deleted = await deleteCategory(req.params.id);
        if (!deleted) throw new NotFoundError("Category not found");
        res.json({ success: true });
    })
);

export default router;
