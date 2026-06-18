import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { upload } from "../../middlewares/upload.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";
import { AppError } from "../../utils/AppError.js";

const router = express.Router();

router.use(authenticate);

/**
 * Generic single-file upload. Returns a public URL under /uploads.
 * Used for goat photos, task proof media, and documents across modules.
 */
router.post(
  "/",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError("No file uploaded", 400);
    const url = `/uploads/${req.file.filename}`;
    sendSuccess(res, {
      statusCode: 201,
      data: {
        url,
        filename: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
    });
  }),
);

export default router;
