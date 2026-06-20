import { clientRepository } from "./client.repository.js";
import { userService } from "../user/user.service.js";
import { userRepository } from "../user/user.repository.js";
import { goatRepository } from "../goat/goat.repository.js";
import { billingRepository } from "../billing/billing.repository.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

class ClientService {
  /** Onboard a new Ad Pali client: creates the login account + profile. */
  async onboard(payload) {
    const user = await userService.createUser({
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: payload.email,
      phone: payload.phone,
      password: payload.password,
      role: ROLES.CLIENT,
    });
    await userRepository.updateById(user._id, { emailVerified: true });

    const profile = await clientRepository.create({
      userId: user._id,
      kycType: payload.kycType || "",
      kycNumber: payload.kycNumber || "",
      kycDocs: payload.kycDocs || [],
      agreementUrl: payload.agreementUrl || "",
      agreementSignedAt: payload.agreementUrl ? new Date() : null,
      address: payload.address || {},
      notes: payload.notes || "",
    });
    // link back
    await userRepository.updateById(user._id, { clientId: profile._id });
    return await clientRepository.findByUserId(user._id);
  }

  async list() {
    const profiles = await clientRepository.list();
    // attach goat + outstanding counts
    const enriched = [];
    for (const p of profiles) {
      const uid = p.userId?._id || p.userId;
      const [goats, subs] = await Promise.all([
        goatRepository.idsForClient(uid),
        billingRepository.subscriptionsForClient(uid),
      ]);
      enriched.push({
        profile: p,
        goatCount: goats.length,
        subscriptionCount: subs.length,
      });
    }
    return enriched;
  }

  async profile(userId) {
    const profile = await clientRepository.findByUserId(userId);
    if (!profile) throw new AppError("Client not found", 404);
    const [goatIds, subs, invoices] = await Promise.all([
      goatRepository.idsForClient(userId),
      billingRepository.subscriptionsForClient(userId),
      billingRepository.listInvoices({
        page: 1,
        limit: 12,
        clientUserId: userId,
      }),
    ]);
    const goats = [];
    for (const id of goatIds) {
      const g = await goatRepository.findById(id);
      if (g) goats.push(g);
    }
    return { profile, goats, subscriptions: subs, invoices: invoices.items };
  }

  async update(userId, patch) {
    const profile = await clientRepository.findByUserId(userId);
    if (!profile) throw new AppError("Client not found", 404);
    const update = {};
    for (const f of [
      "kycType",
      "kycNumber",
      "kycDocs",
      "agreementUrl",
      "address",
      "notes",
      "status",
    ]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    if (patch.agreementUrl) update.agreementSignedAt = new Date();

    // Keep the login account in sync with the profile status: deactivating a
    // client must also disable their User login (and re-enabling restores it).
    if (
      typeof patch.status !== "undefined" &&
      patch.status !== profile.status
    ) {
      await userRepository.updateById(userId, {
        isActive: patch.status === "active",
      });
    }

    return await clientRepository.updateByUserId(userId, update);
  }

  /** Assign a goat to this client on a monthly package. */
  async assignGoat(clientUserId, { goatId, packageId }) {
    const client = await userRepository.findById(clientUserId);
    if (!client || client.role !== ROLES.CLIENT)
      throw new AppError("Client not found", 404);

    const goat = await goatRepository.findById(goatId);
    if (!goat) throw new AppError("Goat not found", 404);

    const pkg = await billingRepository.findPackage(packageId);
    if (!pkg) throw new AppError("Package not found", 404);

    // Point goat ownership at this client.
    await goatRepository.updateById(goatId, {
      ownership: {
        type: "client",
        clientUserId: client._id,
        clientName: `${client.firstName} ${client.lastName}`.trim(),
      },
    });

    // Replace any existing active subscription for this goat.
    await billingRepository.stopSubscription(goatId);
    const sub = await billingRepository.createSubscription({
      goatId,
      clientUserId: client._id,
      packageId: pkg._id,
      packageName: pkg.name,
      monthlyAmount: pkg.monthlyAmount,
    });
    return sub;
  }

  async unassignGoat(goatId) {
    await billingRepository.stopSubscription(goatId);
    await goatRepository.updateById(goatId, {
      ownership: { type: "farm", clientUserId: null, clientName: "" },
    });
    return { message: "Goat unassigned" };
  }
}

export const clientService = new ClientService();
