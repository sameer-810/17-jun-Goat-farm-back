import { DocumentModel } from "./document.model.js";
import { goatRepository } from "../goat/goat.repository.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES, PERMISSIONS, userHasPermission } from "../../config/roles.js";

const POP = [
  { path: "relatedGoat", select: "goatId name" },
  { path: "uploadedBy", select: "firstName lastName role" },
];

// Sensitive document types only owner/manager (MANAGE_DOCUMENTS) and the
// owning client may read — field staff (worker/vet with VIEW_GOATS) cannot.
const SENSITIVE_TYPES = new Set([
  "agreement",
  "kyc",
  "ownership_certificate",
  "purchase_bill",
]);

class DocumentService {
  /** True if the actor may read a sensitive document of the given doc. */
  async canReadSensitive(doc, actor) {
    if (userHasPermission(actor, PERMISSIONS.MANAGE_DOCUMENTS)) return true;
    if (actor.role === ROLES.CLIENT) {
      const goatIds = (await goatRepository.idsForClient(actor.id)).map(String);
      const ownsClient =
        doc.relatedClient && String(doc.relatedClient) === String(actor.id);
      const ownsGoat =
        doc.relatedGoat &&
        goatIds.includes(String(doc.relatedGoat._id || doc.relatedGoat));
      return Boolean(ownsClient || ownsGoat);
    }
    return false;
  }

  /** Ensure a goat (if linked) actually belongs to the linked client. */
  async assertGoatBelongsToClient(relatedGoat, relatedClient) {
    if (!relatedGoat || !relatedClient) return;
    const goat = await goatRepository.findById(relatedGoat);
    if (!goat) throw new AppError("Related goat not found", 404);
    const ownerId =
      goat.ownership?.clientUserId?._id || goat.ownership?.clientUserId;
    if (
      goat.ownership?.type !== "client" ||
      String(ownerId) !== String(relatedClient)
    ) {
      throw new AppError("Goat does not belong to the specified client", 400);
    }
  }
  async create(payload, actorId) {
    await this.assertGoatBelongsToClient(
      payload.relatedGoat,
      payload.relatedClient,
    );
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
    } else if (!userHasPermission(actor, PERMISSIONS.MANAGE_DOCUMENTS)) {
      // Non-client staff without MANAGE_DOCUMENTS (e.g. worker/vet) must not
      // see sensitive document types in listings.
      query.type = query.type ? query.type : { $nin: [...SENSITIVE_TYPES] };
      // If a sensitive type was explicitly requested, return nothing.
      if (typeof query.type === "string" && SENSITIVE_TYPES.has(query.type)) {
        query.type = { $in: [] };
      }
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

    if (SENSITIVE_TYPES.has(doc.type)) {
      // Sensitive types: only MANAGE_DOCUMENTS holders and the owning client.
      if (!(await this.canReadSensitive(doc, actor))) {
        throw new AppError("Document not found", 404);
      }
    } else if (actor.role === ROLES.CLIENT) {
      // Non-sensitive: clients still scoped to their own docs/goats.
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

  /**
   * Re-point a document's relatedGoat / relatedClient (fix wrong attachment).
   * Validates the resulting goat→client linkage when both are present.
   */
  async move(id, patch) {
    const doc = await DocumentModel.findOne({ _id: id, isDeleted: false });
    if (!doc) throw new AppError("Document not found", 404);

    const nextGoat =
      typeof patch.relatedGoat !== "undefined"
        ? patch.relatedGoat
        : doc.relatedGoat;
    const nextClient =
      typeof patch.relatedClient !== "undefined"
        ? patch.relatedClient
        : doc.relatedClient;

    await this.assertGoatBelongsToClient(nextGoat, nextClient);

    const update = {};
    if (typeof patch.relatedGoat !== "undefined")
      update.relatedGoat = patch.relatedGoat || null;
    if (typeof patch.relatedClient !== "undefined")
      update.relatedClient = patch.relatedClient || null;

    return await DocumentModel.findByIdAndUpdate(id, update, { new: true })
      .populate("relatedGoat", "goatId name")
      .populate("uploadedBy", "firstName lastName role");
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
