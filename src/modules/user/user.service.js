import bcrypt from "bcryptjs";
import { userRepository } from "./user.repository.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";
import { activityLogRepository } from "../activity-log/activity-log.repository.js";
import { runGlobal } from "../../config/tenantContext.js";

class UserService {
  /**
   * Creates a user. Used by self-registration (defaults to client) and by
   * Owner/Manager creating staff/clients with an explicit role.
   */
  async createUser(data) {
    const email = String(data.email).toLowerCase();
    await this.assertEmailAndPhoneFree(email, data.phone);

    const passwordHash = await bcrypt.hash(data.password, 12);

    return await userRepository.create({
      firstName: data.firstName,
      lastName: data.lastName || "",
      email,
      phone: data.phone || "",
      passwordHash,
      role: data.role || ROLES.CLIENT,
      permissions: data.permissions || [],
      deniedPermissions: data.deniedPermissions || [],
      clientId: data.clientId || null,
      staffId: data.staffId || null,
      language: data.language || "en",
      // Sign-up passes the farm explicitly; inside a request the tenant
      // plugin stamps the current farm.
      ...(data.farmId ? { farmId: data.farmId } : {}),
    });
  }

  /**
   * One login = one person, across every farm: email and phone are checked
   * globally, not just inside the current farm.
   */
  async assertEmailAndPhoneFree(email, phone) {
    const existing = await runGlobal(() => userRepository.findByEmail(email));
    if (existing) throw new AppError("Email already in use", 409);

    if (phone) {
      const byPhone = await runGlobal(() => userRepository.findByPhone(phone));
      if (byPhone) throw new AppError("Phone already in use", 409);
    }
  }

  async getById(id) {
    const user = await userRepository.findById(id);
    if (!user) throw new AppError("User not found", 404);
    return user;
  }

  async updateProfile(id, patch) {
    const allowed = ["firstName", "lastName", "phone", "avatar", "language"];
    const update = {};
    for (const key of allowed) {
      if (typeof patch[key] !== "undefined") update[key] = patch[key];
    }
    const user = await userRepository.updateById(id, update);
    if (!user) throw new AppError("User not found", 404);
    return user;
  }

  async changePassword(id, { currentPassword, newPassword }) {
    const user = await userRepository.findById(id);
    if (!user) throw new AppError("User not found", 404);
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw new AppError("Current password is incorrect", 400);
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await userRepository.updateById(id, { passwordHash, refreshToken: null });
    return { message: "Password updated" };
  }

  /**
   * Self-service account deletion (App Store 5.1.1(v), Play's in-app deletion).
   *
   * Takes effect immediately: the login stops working and the person's name,
   * email, phone and password are scrubbed from the user document. The
   * document itself is kept, soft-deleted, because farm records — tasks,
   * payments, activity logs — reference it by id, and those belong to the farm,
   * not to the person (see public/delete-account.html in the app repo).
   *
   * The email is replaced rather than cleared: it is required, and the unique
   * index only covers non-deleted users, so the address is free to register
   * again straight away.
   */
  async deleteMe(id, { password }) {
    const user = await userRepository.findById(id);
    if (!user) throw new AppError("User not found", 404);
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new AppError("Password is incorrect", 400);

    await userRepository.updateById(id, {
      firstName: "Deleted",
      lastName: "user",
      email: `deleted-${id}@deleted.invalid`,
      phone: "",
      passwordHash: "deleted",
      avatar: "",
      refreshToken: null,
      emailVerificationToken: null,
      passwordResetToken: null,
      passwordResetExpires: null,
      otpCode: null,
      otpExpires: null,
      isActive: false,
      isDeleted: true,
      deletedAt: new Date(),
    });
    await activityLogRepository.anonymiseUser(id);
    return { message: "Account deleted" };
  }

  async list(params) {
    return await userRepository.list(params);
  }

  /** Owner/Manager: create a staff or client login account. */
  async adminCreateUser(actor, data) {
    // Managers cannot create owners/managers — only owners can.
    if (
      actor.role !== ROLES.OWNER &&
      [ROLES.OWNER, ROLES.MANAGER].includes(data.role)
    ) {
      throw new AppError("Only an owner can create owners or managers", 403);
    }
    // Privilege-escalation guard: only an owner may attach custom permission
    // overrides. A non-owner creating a user gets exactly the role defaults,
    // so a manager can't mint a worker/client account with elevated rights.
    if (
      actor.role !== ROLES.OWNER &&
      ((data.permissions && data.permissions.length) ||
        (data.deniedPermissions && data.deniedPermissions.length))
    ) {
      throw new AppError("Only an owner can assign custom permissions", 403);
    }
    const user = await this.createUser({ ...data, emailVerified: true });
    if (data.emailVerified) {
      await userRepository.updateById(user._id, { emailVerified: true });
      user.emailVerified = true;
    }
    return user;
  }

  async setActive(actorRole, id, isActive) {
    const user = await userRepository.findById(id);
    if (!user) throw new AppError("User not found", 404);
    if (user.role === ROLES.OWNER) {
      throw new AppError("Owner account cannot be disabled", 403);
    }
    // Only an owner may disable a manager (stops one manager locking out peers).
    if (user.role === ROLES.MANAGER && actorRole !== ROLES.OWNER) {
      throw new AppError("Only an owner can disable a manager", 403);
    }
    return await userRepository.updateById(id, { isActive });
  }

  async updateRoleAndPermissions(id, { role, permissions, deniedPermissions }) {
    const user = await userRepository.findById(id);
    if (!user) throw new AppError("User not found", 404);
    if (user.role === ROLES.OWNER && role && role !== ROLES.OWNER) {
      throw new AppError("Owner role cannot be changed", 403);
    }
    const patch = {};
    if (role) patch.role = role;
    if (permissions) patch.permissions = permissions;
    if (deniedPermissions) patch.deniedPermissions = deniedPermissions;
    return await userRepository.updateById(id, patch);
  }
}

export const userService = new UserService();
