import { documentService } from "./document.service.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

function toDocumentDto(d) {
  const g = d.relatedGoat;
  const u = d.uploadedBy;
  return {
    id: String(d._id),
    title: d.title,
    type: d.type,
    url: d.url,
    mimeType: d.mimeType,
    relatedGoat:
      g && typeof g === "object" && g._id
        ? { id: String(g._id), goatId: g.goatId, name: g.name }
        : g
          ? { id: String(g) }
          : null,
    relatedClient: d.relatedClient ? String(d.relatedClient) : null,
    notes: d.notes,
    uploadedBy:
      u && typeof u === "object" && u._id
        ? { id: String(u._id), name: `${u.firstName} ${u.lastName}`.trim() }
        : null,
    createdAt: d.createdAt,
  };
}

const documentController = {
  create: asyncHandler(async (req, res) => {
    const doc = await documentService.create(req.validated.body, req.user.id);
    activityLogService.record(req, {
      action: "document.create",
      entityType: "Document",
      entityId: doc._id,
      description: `${doc.type}: ${doc.title}`,
    });
    sendSuccess(res, { statusCode: 201, data: toDocumentDto(doc) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await documentService.list(req.validated.query, req.user);
    sendSuccess(res, {
      data: result.items.map(toDocumentDto),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const doc = await documentService.getById(
      req.validated.params.id,
      req.user,
    );
    sendSuccess(res, { data: toDocumentDto(doc) });
  }),

  move: asyncHandler(async (req, res) => {
    const doc = await documentService.move(
      req.validated.params.id,
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "document.move",
      entityType: "Document",
      entityId: doc._id,
      description: `Re-pointed ${doc.title}`,
    });
    sendSuccess(res, { data: toDocumentDto(doc) });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await documentService.remove(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),
};

export { documentController };
