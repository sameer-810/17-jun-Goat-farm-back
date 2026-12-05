import { resolvePermissions } from "../../config/roles.js";

export function toUserDto(user) {
  return {
    id: String(user._id),
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`.trim(),
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    role: user.role,
    permissions: resolvePermissions(user),
    clientId: user.clientId ? String(user.clientId) : null,
    staffId: user.staffId ? String(user.staffId) : null,
    farmId: user.farmId ? String(user.farmId) : null,
    language: user.language,
    currency: user.currency,
    emailVerified: Boolean(user.emailVerified),
    isActive: Boolean(user.isActive),
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt,
  };
}

export function toUserListDto(users) {
  return users.map(toUserDto);
}
