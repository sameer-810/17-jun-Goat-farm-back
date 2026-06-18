/**
 * Seeds one verified account per role for testing Phase 1.
 * Run: npm run seed:demo
 */
import bcrypt from "bcryptjs";
import { connectDb } from "../src/config/db.js";
import { logger } from "../src/config/logger.js";
import { UserModel } from "../src/modules/user/user.model.js";
import { PackageModel } from "../src/modules/billing/billing.model.js";
import { ROLES } from "../src/config/roles.js";

const DEMO_PACKAGES = [
  {
    name: "Basic",
    monthlyAmount: 3500,
    description: "Standard rearing & care",
  },
  {
    name: "Standard",
    monthlyAmount: 4000,
    description: "Enhanced feed & monitoring",
  },
  {
    name: "Premium",
    monthlyAmount: 4500,
    description: "Premium feed, priority vet care",
  },
];

const PASSWORD = "Password123";

const DEMO_USERS = [
  {
    firstName: "Owner",
    lastName: "Admin",
    email: "owner@goatfarm.app",
    role: ROLES.OWNER,
    phone: "+919000000001",
  },
  {
    firstName: "Manish",
    lastName: "Manager",
    email: "manager@goatfarm.app",
    role: ROLES.MANAGER,
    phone: "+919000000002",
  },
  {
    firstName: "Wasim",
    lastName: "Worker",
    email: "worker@goatfarm.app",
    role: ROLES.WORKER,
    phone: "+919000000003",
  },
  {
    firstName: "Vimal",
    lastName: "Vet",
    email: "vet@goatfarm.app",
    role: ROLES.VET,
    phone: "+919000000004",
  },
  {
    firstName: "Chetan",
    lastName: "Client",
    email: "client@goatfarm.app",
    role: ROLES.CLIENT,
    phone: "+919000000005",
  },
];

async function seed() {
  await connectDb();
  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  for (const u of DEMO_USERS) {
    const existing = await UserModel.findOne({
      email: u.email,
      isDeleted: false,
    });
    if (existing) {
      logger.info(`Exists: ${u.email} (${u.role})`);
      continue;
    }
    await UserModel.create({
      ...u,
      passwordHash,
      emailVerified: true,
      isActive: true,
    });
    logger.info(`Created: ${u.email} (${u.role})`);
  }

  for (const p of DEMO_PACKAGES) {
    const exists = await PackageModel.findOne({
      name: p.name,
      isDeleted: false,
    });
    if (exists) {
      logger.info(`Package exists: ${p.name}`);
      continue;
    }
    await PackageModel.create(p);
    logger.info(`Created package: ${p.name} (₹${p.monthlyAmount})`);
  }

  logger.info(`\nDemo password for all accounts: ${PASSWORD}`);
  process.exit(0);
}

seed().catch((err) => {
  logger.error(err, "Seed failed");
  process.exit(1);
});
