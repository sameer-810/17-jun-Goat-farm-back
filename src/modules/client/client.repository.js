import { ClientProfileModel } from "./client.model.js";

class ClientRepository {
  async create(data) {
    return await ClientProfileModel.create(data);
  }

  async findByUserId(userId) {
    return await ClientProfileModel.findOne({
      userId,
      isDeleted: false,
    }).populate("userId", "firstName lastName email phone isActive");
  }

  async findById(id) {
    return await ClientProfileModel.findOne({
      _id: id,
      isDeleted: false,
    }).populate("userId", "firstName lastName email phone isActive");
  }

  async list() {
    return await ClientProfileModel.find({ isDeleted: false })
      .populate("userId", "firstName lastName email phone isActive")
      .sort({ createdAt: -1 })
      .lean();
  }

  async updateByUserId(userId, patch) {
    return await ClientProfileModel.findOneAndUpdate(
      { userId, isDeleted: false },
      patch,
      {
        new: true,
      },
    ).populate("userId", "firstName lastName email phone isActive");
  }
}

export const clientRepository = new ClientRepository();
