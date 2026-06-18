import express from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
  booleanQuerySchema,
} from "../../utils/validationPrimitives.js";
import { notificationController } from "./notification.controller.js";

const router = express.Router();
router.use(authenticate);

const listSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    unreadOnly: booleanQuerySchema,
  }),
  body: z.object({}),
  params: z.object({}),
});
const idSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: z.object({}),
  body: z.object({}),
});

router.get("/", validateRequest(listSchema), notificationController.list);
router.get("/unread-count", notificationController.unreadCount);
router.patch("/read-all", notificationController.markAllRead);
router.patch(
  "/:id/read",
  validateRequest(idSchema),
  notificationController.markRead,
);
router.delete("/:id", validateRequest(idSchema), notificationController.remove);

export default router;
