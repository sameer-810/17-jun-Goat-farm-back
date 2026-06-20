import { GoatModel } from "./goat.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

const PARENT_FIELDS = "goatId name breed gender photo";

class GoatRepository {
  async create(data) {
    return await GoatModel.create(data);
  }

  async findById(id) {
    return await GoatModel.findOne({ _id: id, isDeleted: false })
      .populate("sireId", PARENT_FIELDS)
      .populate("damId", PARENT_FIELDS)
      .populate("ownership.clientUserId", "firstName lastName email phone");
  }

  async findByGoatId(goatId) {
    return await GoatModel.findOne({ goatId, isDeleted: false });
  }

  async findByQrToken(qrToken) {
    return await GoatModel.findOne({ qrToken, isDeleted: false })
      .populate("sireId", PARENT_FIELDS)
      .populate("damId", PARENT_FIELDS)
      .populate("ownership.clientUserId", "firstName lastName email phone");
  }

  async list({
    page,
    limit,
    ownershipType,
    clientUserId,
    gender,
    breed,
    status,
    healthStatus,
    search,
  }) {
    const query = { isDeleted: false };
    if (ownershipType) query["ownership.type"] = ownershipType;
    if (clientUserId) query["ownership.clientUserId"] = clientUserId;
    if (gender) query.gender = gender;
    if (breed) query.breed = { $regex: breed, $options: "i" };
    if (status) query.status = status;
    if (healthStatus) query.healthStatus = healthStatus;
    if (search) {
      query.$or = [
        { goatId: { $regex: search, $options: "i" } },
        { name: { $regex: search, $options: "i" } },
        { earTagNo: { $regex: search, $options: "i" } },
        { breed: { $regex: search, $options: "i" } },
      ];
    }
    return await runPagedQuery({
      model: GoatModel,
      query,
      page,
      limit,
      sortBy: "createdAt",
      sortDir: "desc",
      populate: {
        path: "ownership.clientUserId",
        select: "firstName lastName",
      },
    });
  }

  async idsForClient(clientUserId) {
    const docs = await GoatModel.find(
      { "ownership.clientUserId": clientUserId, isDeleted: false },
      { _id: 1 },
    ).lean();
    return docs.map((d) => d._id);
  }

  async findSick(goatIds) {
    const query = {
      isDeleted: false,
      status: "active",
      healthStatus: { $in: ["under_treatment", "critical"] },
    };
    if (goatIds) query._id = { $in: goatIds };
    return await GoatModel.find(query)
      .select("goatId name photo healthStatus ownership")
      .sort({ updatedAt: -1 })
      .lean();
  }

  async setHealthStatus(id, healthStatus) {
    return await GoatModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { healthStatus },
      { new: true },
    );
  }

  async updateById(id, patch) {
    return await GoatModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      patch,
      {
        new: true,
      },
    )
      .populate("sireId", PARENT_FIELDS)
      .populate("damId", PARENT_FIELDS)
      .populate("ownership.clientUserId", "firstName lastName email phone");
  }

  async addWeight(id, entry) {
    return await GoatModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $push: { weightHistory: entry } },
      { new: true },
    );
  }

  /** Update a single weight entry in-place via the positional operator. */
  async updateWeight(id, weightId, patch) {
    const set = {};
    for (const [k, v] of Object.entries(patch)) {
      set[`weightHistory.$.${k}`] = v;
    }
    return await GoatModel.findOneAndUpdate(
      { _id: id, isDeleted: false, "weightHistory._id": weightId },
      { $set: set },
      { new: true },
    );
  }

  /** Remove a single weight entry. */
  async removeWeight(id, weightId) {
    return await GoatModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $pull: { weightHistory: { _id: weightId } } },
      { new: true },
    );
  }

  /** Lean existence lookup for lineage/relationship validation. */
  async findRefById(id) {
    return await GoatModel.findOne(
      { _id: id, isDeleted: false },
      { _id: 1, gender: 1 },
    ).lean();
  }

  /** Count goats that reference the given goat as a parent (sire or dam). */
  async countChildren(parentId) {
    return await GoatModel.countDocuments({
      isDeleted: false,
      $or: [{ sireId: parentId }, { damId: parentId }],
    });
  }

  async softDelete(id) {
    return await GoatModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date() },
      { new: true },
    );
  }

  async stats(scope = {}) {
    const base = { isDeleted: false, ...scope };
    const [total, farm, client, sick, sold, byGender] = await Promise.all([
      GoatModel.countDocuments(base),
      GoatModel.countDocuments({ ...base, "ownership.type": "farm" }),
      GoatModel.countDocuments({ ...base, "ownership.type": "client" }),
      GoatModel.countDocuments({
        ...base,
        healthStatus: { $in: ["under_treatment", "critical"] },
        status: "active",
      }),
      GoatModel.countDocuments({ ...base, status: "sold" }),
      GoatModel.aggregate([
        { $match: { ...base, status: "active" } },
        { $group: { _id: "$gender", count: { $sum: 1 } } },
      ]),
    ]);
    const genderMap = { male: 0, female: 0 };
    for (const g of byGender) if (g._id) genderMap[g._id] = g.count;
    return { total, farm, client, sick, sold, gender: genderMap };
  }
}

export const goatRepository = new GoatRepository();
