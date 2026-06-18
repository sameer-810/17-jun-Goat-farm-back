import { UserModel } from "./user.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class UserRepository {
  async create(data) {
    return await UserModel.create(data);
  }

  async findById(id) {
    return await UserModel.findOne({ _id: id, isDeleted: false });
  }

  async findByEmail(email) {
    return await UserModel.findOne({
      email: String(email).toLowerCase(),
      isDeleted: false,
    });
  }

  async findByPhone(phone) {
    return await UserModel.findOne({ phone, isDeleted: false });
  }

  async findByRefreshToken(token) {
    return await UserModel.findOne({ refreshToken: token, isDeleted: false });
  }

  async findByResetToken(token) {
    return await UserModel.findOne({
      passwordResetToken: token,
      isDeleted: false,
    });
  }

  async findByEmailVerificationToken(token) {
    return await UserModel.findOne({
      emailVerificationToken: token,
      isDeleted: false,
    });
  }

  async updateById(id, patch) {
    return await UserModel.findByIdAndUpdate(id, patch, { new: true });
  }

  async list({ page, limit, role, search, isActive }) {
    const query = { isDeleted: false };
    if (role) query.role = role;
    if (typeof isActive === "boolean") query.isActive = isActive;
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }
    return await runPagedQuery({
      model: UserModel,
      query,
      page,
      limit,
      sortBy: "createdAt",
      sortDir: "desc",
    });
  }

  async adminIds() {
    const docs = await UserModel.find(
      { role: { $in: ["owner", "manager"] }, isActive: true, isDeleted: false },
      { _id: 1 },
    ).lean();
    return docs.map((d) => d._id);
  }

  async softDelete(id) {
    return await UserModel.findByIdAndUpdate(
      id,
      { isDeleted: true, deletedAt: new Date(), isActive: false },
      { new: true },
    );
  }
}

export const userRepository = new UserRepository();
