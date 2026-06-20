import express from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
} from "../../utils/validationPrimitives.js";
import { DOCUMENT_TYPES } from "./document.model.js";
import { documentController } from "./document.controller.js";

const router = express.Router();
const empty = z.object({});

const createSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2),
    type: z.enum(DOCUMENT_TYPES).optional(),
    url: z.string().min(1),
    mimeType: z.string().optional(),
    relatedGoat: objectIdSchema.optional().nullable(),
    relatedClient: objectIdSchema.optional().nullable(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});
const listSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    type: z.enum(DOCUMENT_TYPES).optional(),
    relatedGoat: objectIdSchema.optional(),
    relatedClient: objectIdSchema.optional(),
  }),
  body: empty,
  params: empty,
});
const idSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});
const moveSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      relatedGoat: objectIdSchema.optional().nullable(),
      relatedClient: objectIdSchema.optional().nullable(),
    })
    .refine(
      (b) =>
        typeof b.relatedGoat !== "undefined" ||
        typeof b.relatedClient !== "undefined",
      { message: "Provide relatedGoat and/or relatedClient" },
    ),
  query: empty,
});

router.use(authenticate);

const READ = requirePermission(
  PERMISSIONS.MANAGE_DOCUMENTS,
  PERMISSIONS.VIEW_GOATS,
  PERMISSIONS.VIEW_OWN_PORTAL,
);
const WRITE = requirePermission(PERMISSIONS.MANAGE_DOCUMENTS);

router.get("/", READ, validateRequest(listSchema), documentController.list);
router.get("/:id", READ, validateRequest(idSchema), documentController.getById);
router.post(
  "/",
  WRITE,
  validateRequest(createSchema),
  documentController.create,
);
router.patch(
  "/:id/move",
  WRITE,
  validateRequest(moveSchema),
  documentController.move,
);
router.delete(
  "/:id",
  WRITE,
  validateRequest(idSchema),
  documentController.remove,
);

export default router;
