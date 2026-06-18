import { DocumentModel } from "./document.model.js";
import { goatRepository } from "../goat/goat.repository.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

const POP = [
  { path: "relatedGoat", select: "goatId name" },
  { path: "uploadedBy", select: "firstName lastName role" },
];

class DocumentService {
  async create(payload, actorId) {
    return await DocumentModel.create({
      title: payload.title,
      type: payload.type || "other",
      url: payload.url,
      mimeType: payload.mimeType || "",
      relatedGoat: payload.relatedGoat || null,
      relatedClient: payload.relatedClient || null,
      notes: payload.notes || "",
      uploadedBy: actorId,
    });
  }

  async list(params, actor) {
    const query = { isDeleted: false };
    if (params.type) query.type = params.type;
    if (params.relatedGoat) query.relatedGoat = params.relatedGoat;
    if (params.relatedClient) query.relatedClient = params.relatedClient;

    // Clients only ever see documents tied to them or their goats.
    if (actor.role === ROLES.CLIENT) {
      const goatIds = await goatRepository.idsForClient(actor.id);
      query.$or = [
        { relatedClient: actor.id },
        { relatedGoat: { $in: goatIds } },
      ];
    }

    return await runPagedQuery({
      model: DocumentModel,
      query,
      page: params.page,
      limit: params.limit,
      sortBy: "createdAt",
      sortDir: "desc",
      populate: POP,
    });
  }

  async getById(id, actor) {
    const doc = await DocumentModel.findOne({ _id: id, isDeleted: false })
      .populate("relatedGoat", "goatId name")
      .populate("uploadedBy", "firstName lastName role");
    if (!doc) throw new AppError("Document not found", 404);
    if (actor.role === ROLES.CLIENT) {
      const goatIds = (await goatRepository.idsForClient(actor.id)).map(String);
      const ownsClient =
        doc.relatedClient && String(doc.relatedClient) === String(actor.id);
      const ownsGoat =
        doc.relatedGoat &&
        goatIds.includes(String(doc.relatedGoat._id || doc.relatedGoat));
      if (!ownsClient && !ownsGoat)
        throw new AppError("Document not found", 404);
    }
    return doc;
  }

  async remove(id) {
    const doc = await DocumentModel.findOne({ _id: id, isDeleted: false });
    if (!doc) throw new AppError("Document not found", 404);
    await DocumentModel.findByIdAndUpdate(id, {
      isDeleted: true,
      deletedAt: new Date(),
    });
    return { message: "Document removed" };
  }
}

export const documentService = new DocumentService();
