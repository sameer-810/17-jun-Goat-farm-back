/**
 * Seeds a full demo dataset so the app looks alive in a presentation:
 * accounts (one per role), goats (with real photos), staff, tasks, health
 * records, inventory, finance, sales, Ad Pali clients + billing, notifications
 * and documents.
 *
 * Run:           npm run seed:demo
 * Reset + run:   npm run seed:demo -- --force   (wipes demo domain data first)
 *
 * Users and packages are always upserted (never destroyed). All other demo
 * collections are wiped on --force (or when no goats exist yet) and rebuilt so
 * IDs and relationships stay consistent.
 *
 * Everything is seeded into the first farm (created as DEFAULT_FARM_NAME,
 * "Rashtrafarm", if the database has none yet).
 *
 * Goat photos use a fixed set of verified Unsplash goat images, indexed per
 * goat, so every goat gets a real, consistent photo with no asset hosting.
 */
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { connectDb } from "../src/config/db.js";
import { logger } from "../src/config/logger.js";
import { ROLES } from "../src/config/roles.js";
import {
  getNextSequence,
  CounterModel,
  counterKey,
} from "../src/modules/common/counter.model.js";
import { env } from "../src/config/env.js";
import {
  runGlobal,
  runWithFarm,
  currentFarmId,
} from "../src/config/tenantContext.js";
import { FarmModel } from "../src/modules/farm/farm.model.js";
import { farmService } from "../src/modules/farm/farm.service.js";
import { ensureFarms } from "../src/modules/farm/farm.migration.js";

import { UserModel } from "../src/modules/user/user.model.js";
import { GoatModel } from "../src/modules/goat/goat.model.js";
import { TaskModel } from "../src/modules/task/task.model.js";
import { HealthRecordModel } from "../src/modules/health/health.model.js";
import {
  InventoryItemModel,
  StockMovementModel,
} from "../src/modules/inventory/inventory.model.js";
import {
  StaffModel,
  AttendanceModel,
  SalaryRecordModel,
} from "../src/modules/staff/staff.model.js";
import { ClientProfileModel } from "../src/modules/client/client.model.js";
import {
  PackageModel,
  SubscriptionModel,
  InvoiceModel,
  PaymentModel,
} from "../src/modules/billing/billing.model.js";
import { TransactionModel } from "../src/modules/finance/finance.model.js";
import { BuyerModel, SaleModel } from "../src/modules/sales/sales.model.js";
import { NotificationModel } from "../src/modules/notification/notification.model.js";
import { DocumentModel } from "../src/modules/document/document.model.js";

const PASSWORD = "Password123";
const FORCE = process.argv.includes("--force");

// ---------- date helpers ----------
const now = new Date();
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(now.getTime() - n * DAY);
const daysAhead = (n) => new Date(now.getTime() + n * DAY);
const todayAt = (h, m = 0) => {
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
};
const ymd = (d) => d.toISOString().slice(0, 10);
const ym = (d) => d.toISOString().slice(0, 7);
// Verified real goat photos (Unsplash CDN). Indexed by seed for a stable,
// distinct image per goat — no asset hosting required.
const GOAT_PHOTOS = [
  "https://images.unsplash.com/photo-1524024973431-2ad916746881?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1588466585717-f8041aec7875?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1604076150017-48b528308aa3?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1573578160998-4f4c7b023aec?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1550348579-959785e820f7?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1624307297763-2f6e91b38071?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1560819400-434c188f63ef?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1560888126-5c13ad3f9345?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1506076177893-89d54794ef41?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1557431177-d277c24390e5?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1631990206190-8b20560a8d71?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1613846043689-afad9cb6317d?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1593750439808-958d28558592?w=640&q=80&fit=crop",
  "https://images.unsplash.com/photo-1524609864400-829f6a124032?w=640&q=80&fit=crop",
];
const photo = (seed) => GOAT_PHOTOS[(seed - 1) % GOAT_PHOTOS.length];

// ---------- reference data ----------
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
  // The account given to the Google Play review team in Play Console →
  // App access. It is an owner so a reviewer can open every module in one
  // sign-in, and it carries its own strong password rather than the shared
  // demo one — the credentials are printed in a public store listing form.
  {
    firstName: "Play",
    lastName: "Reviewer",
    email: "demo.reviewer@goatfarm.app",
    role: ROLES.OWNER,
    phone: "+919000000009",
    password: "GoatFarmDemo2026!",
  },
];

async function wipeDemoData() {
  logger.info("Wiping existing demo domain data (users & packages kept)...");
  await Promise.all([
    GoatModel.deleteMany({}),
    TaskModel.deleteMany({}),
    HealthRecordModel.deleteMany({}),
    InventoryItemModel.deleteMany({}),
    StockMovementModel.deleteMany({}),
    StaffModel.deleteMany({}),
    AttendanceModel.deleteMany({}),
    SalaryRecordModel.deleteMany({}),
    ClientProfileModel.deleteMany({}),
    SubscriptionModel.deleteMany({}),
    InvoiceModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    TransactionModel.deleteMany({}),
    BuyerModel.deleteMany({}),
    SaleModel.deleteMany({}),
    NotificationModel.deleteMany({}),
    DocumentModel.deleteMany({}),
    CounterModel.deleteMany({
      _id: {
        $in: ["goat", "sale", "invoice"].map((n) =>
          counterKey(currentFarmId(), n),
        ),
      },
    }),
  ]);
}

async function seedUsersAndPackages() {
  const sharedHash = await bcrypt.hash(PASSWORD, 12);
  const users = {};
  for (const u of DEMO_USERS) {
    // `password` on a user overrides the shared demo password.
    const { password, ...fields } = u;
    let user = await UserModel.findOne({ email: u.email, isDeleted: false });
    if (!user) {
      user = await UserModel.create({
        ...fields,
        passwordHash: password ? await bcrypt.hash(password, 12) : sharedHash,
        emailVerified: true,
        isActive: true,
      });
      logger.info(`Created user: ${u.email} (${u.role})`);
    }
    // The first account for a role wins, so the demo owner stays the one the
    // rest of the seed attributes its records to, not the reviewer account.
    if (!users[u.role]) users[u.role] = user;
  }

  const packages = {};
  for (const p of DEMO_PACKAGES) {
    let pkg = await PackageModel.findOne({ name: p.name, isDeleted: false });
    if (!pkg) {
      pkg = await PackageModel.create(p);
      logger.info(`Created package: ${p.name} (₹${p.monthlyAmount})`);
    }
    packages[p.name] = pkg;
  }
  return { users, packages };
}

async function makeGoat(spec) {
  const seq = await getNextSequence("goat");
  const goatId = `G-${String(seq).padStart(4, "0")}`;
  return GoatModel.create({
    goatId,
    qrToken: randomUUID(),
    earTagNo: `ET-${1000 + seq}`,
    photo: photo(seq),
    weightHistory: (spec.weights || []).map((w, i) => ({
      weightKg: w,
      recordedAt: daysAgo((spec.weights.length - i) * 30),
    })),
    ...spec,
  });
}

async function seed() {

  // Accounts and packages are upserted on EVERY run, including the early exit
  // below. The docstring promises they are "always upserted", but running
  // before the goat-count check is what actually delivers that: otherwise a
  // newly added login (the Play reviewer account, say) never reaches a server
  // that already has farm data, unless you wipe it — which is not a trade
  // anyone should have to make to add one user.
  const { users, packages } = await seedUsersAndPackages();

  // A farm created by this script gets the demo owner as its owner.
  const farm = await FarmModel.findById(currentFarmId());
  if (farm && !farm.ownerUserId && users[ROLES.OWNER]) {
    await farmService.setOwner(farm._id, users[ROLES.OWNER]._id);
  }

  const goatCount = await GoatModel.countDocuments({});
  if (goatCount > 0 && !FORCE) {
    logger.info(
      `Accounts and packages are up to date. Farm data already present ` +
        `(${goatCount} goats) — re-run with "--force" to rebuild it.`,
    );
    process.exit(0);
  }
  if (FORCE) await wipeDemoData();
  const owner = users[ROLES.OWNER];
  const manager = users[ROLES.MANAGER];
  const worker = users[ROLES.WORKER];
  const vet = users[ROLES.VET];
  const client = users[ROLES.CLIENT];

  // ---------------- Staff ----------------
  const staffSpecs = [
    {
      name: "Wasim Khan",
      designation: "worker",
      phone: "+919000000003",
      salaryAmount: 14000,
      userId: worker._id,
    },
    {
      name: "Vimal Patil",
      designation: "vet",
      phone: "+919000000004",
      salaryAmount: 25000,
      userId: vet._id,
    },
    {
      name: "Ramesh Yadav",
      designation: "helper",
      phone: "+919000000011",
      salaryAmount: 11000,
    },
    {
      name: "Suresh Gowda",
      designation: "guard",
      phone: "+919000000012",
      salaryAmount: 12000,
    },
  ];
  const staff = await StaffModel.insertMany(
    staffSpecs.map((s) => ({ ...s, joinDate: daysAgo(220), status: "active" })),
  );
  // link login accounts to staff profiles
  await UserModel.updateOne({ _id: worker._id }, { staffId: staff[0]._id });
  await UserModel.updateOne({ _id: vet._id }, { staffId: staff[1]._id });

  // attendance (last 5 days) + this month's salary
  const attendance = [];
  for (const s of staff) {
    for (let d = 1; d <= 5; d++) {
      attendance.push({
        staffId: s._id,
        date: ymd(daysAgo(d)),
        status: d === 3 ? "half_day" : "present",
        markedBy: manager._id,
      });
    }
  }
  await AttendanceModel.insertMany(attendance);
  await SalaryRecordModel.insertMany(
    staff.map((s) => ({
      staffId: s._id,
      month: ym(daysAgo(30)),
      amount: staffSpecs.find((x) => x.name === s.name).salaryAmount,
      status: "paid",
      paidDate: daysAgo(28),
      recordedBy: owner._id,
    })),
  );
  logger.info(`Created ${staff.length} staff + attendance + salaries`);

  // ---------------- Client profile ----------------
  const clientProfile = await ClientProfileModel.create({
    userId: client._id,
    kycType: "aadhaar",
    kycNumber: "XXXX-XXXX-4521",
    address: {
      line: "14 Pali Road",
      city: "Jodhpur",
      state: "Rajasthan",
      pincode: "342001",
    },
    status: "active",
    notes: "Ad Pali client — 4 goats under farm care.",
  });
  await UserModel.updateOne(
    { _id: client._id },
    { clientId: clientProfile._id },
  );

  // ---------------- Goats ----------------
  const farmGoatSpecs = [
    {
      name: "Raja",
      breed: "Sirohi",
      color: "Brown/White",
      gender: "male",
      dateOfBirth: daysAgo(540),
      purchasePrice: 9000,
      currentValue: 16000,
      weights: [22, 31, 38],
      healthStatus: "healthy",
    },
    {
      name: "Rani",
      breed: "Beetal",
      color: "Black",
      gender: "female",
      dateOfBirth: daysAgo(620),
      purchasePrice: 8500,
      currentValue: 15000,
      weights: [20, 28, 34],
      healthStatus: "healthy",
    },
    {
      name: "Moti",
      breed: "Jamunapari",
      color: "White",
      gender: "male",
      dateOfBirth: daysAgo(400),
      purchasePrice: 11000,
      currentValue: 18000,
      weights: [26, 35, 44],
      healthStatus: "healthy",
    },
    {
      name: "Champa",
      breed: "Barbari",
      color: "Tan",
      gender: "female",
      dateOfBirth: daysAgo(300),
      purchasePrice: 6000,
      currentValue: 9500,
      weights: [15, 19, 23],
      healthStatus: "under_treatment",
    },
    {
      name: "Bahadur",
      breed: "Boer",
      color: "White/Red",
      gender: "male",
      dateOfBirth: daysAgo(480),
      purchasePrice: 14000,
      currentValue: 24000,
      weights: [30, 42, 55],
      healthStatus: "healthy",
    },
    {
      name: "Gauri",
      breed: "Osmanabadi",
      color: "Black",
      gender: "female",
      dateOfBirth: daysAgo(360),
      purchasePrice: 7000,
      currentValue: 11000,
      weights: [18, 24, 29],
      healthStatus: "recovered",
    },
    {
      name: "Kalu",
      breed: "Black Bengal",
      color: "Black",
      gender: "male",
      dateOfBirth: daysAgo(250),
      purchasePrice: 5000,
      currentValue: 8000,
      weights: [12, 16, 20],
      healthStatus: "healthy",
    },
    {
      name: "Laxmi",
      breed: "Sirohi",
      color: "Brown",
      gender: "female",
      dateOfBirth: daysAgo(700),
      purchasePrice: 9500,
      currentValue: 16500,
      weights: [24, 30, 36],
      healthStatus: "healthy",
    },
  ];
  const clientGoatSpecs = [
    {
      name: "Sultan",
      breed: "Totapuri",
      color: "White",
      gender: "male",
      dateOfBirth: daysAgo(420),
      purchasePrice: 12000,
      currentValue: 20000,
      weights: [28, 38, 47],
      healthStatus: "healthy",
    },
    {
      name: "Heera",
      breed: "Jamunapari",
      color: "Cream",
      gender: "male",
      dateOfBirth: daysAgo(380),
      purchasePrice: 12500,
      currentValue: 21000,
      weights: [27, 37, 46],
      healthStatus: "healthy",
    },
    {
      name: "Noori",
      breed: "Beetal",
      color: "Brown",
      gender: "female",
      dateOfBirth: daysAgo(330),
      purchasePrice: 8000,
      currentValue: 12500,
      weights: [19, 25, 30],
      healthStatus: "healthy",
    },
    {
      name: "Badal",
      breed: "Boer",
      color: "White/Red",
      gender: "male",
      dateOfBirth: daysAgo(290),
      purchasePrice: 15000,
      currentValue: 22000,
      weights: [25, 36, 48],
      healthStatus: "healthy",
    },
  ];

  const farmGoats = [];
  for (const s of farmGoatSpecs) {
    farmGoats.push(
      await makeGoat({
        ...s,
        ownership: { type: "farm", clientUserId: null, clientName: "" },
        status: "active",
      }),
    );
  }
  const clientGoats = [];
  for (const s of clientGoatSpecs) {
    clientGoats.push(
      await makeGoat({
        ...s,
        ownership: {
          type: "client",
          clientUserId: client._id,
          clientName: "Chetan Client",
        },
        status: "active",
      }),
    );
  }
  // one sold goat (farm) for sales history
  const soldGoat = await makeGoat({
    name: "Veeru",
    breed: "Sirohi",
    color: "Brown",
    gender: "male",
    dateOfBirth: daysAgo(560),
    purchasePrice: 8000,
    currentValue: 17000,
    weights: [23, 33, 41],
    healthStatus: "healthy",
    ownership: { type: "farm", clientUserId: null, clientName: "" },
    status: "sold",
  });
  const allGoats = [...farmGoats, ...clientGoats];
  logger.info(
    `Created ${allGoats.length + 1} goats (incl. 1 sold) with photos`,
  );

  // ---------------- Tasks ----------------
  const taskSpecs = [
    // due today, pending  -> "Tasks today"
    {
      title: "Morning feed — Shed A",
      type: "feed_am",
      dueDate: todayAt(8),
      status: "pending",
      priority: "high",
    },
    {
      title: "Refill water troughs",
      type: "water",
      dueDate: todayAt(10),
      status: "pending",
      priority: "normal",
    },
    {
      title: "Evening feed — Shed B",
      type: "feed_pm",
      dueDate: todayAt(18),
      status: "in_progress",
      priority: "normal",
    },
    {
      title: "Weigh new kids",
      type: "weigh",
      dueDate: todayAt(16),
      status: "pending",
      priority: "low",
      goatId: clientGoats[0]._id,
    },
    // submitted -> "To approve"
    {
      title: "Clean Shed A",
      type: "clean",
      dueDate: daysAgo(0),
      status: "submitted",
      priority: "normal",
      workerNote: "Done, photos attached.",
      proof: [{ url: photo(91), type: "image" }],
    },
    {
      title: "Health check — Champa",
      type: "health_check",
      dueDate: daysAgo(0),
      status: "submitted",
      priority: "high",
      goatId: farmGoats[3]._id,
      workerNote: "Looks better today.",
    },
    // approved / rejected / overdue history
    {
      title: "Deworming round",
      type: "medicate",
      dueDate: daysAgo(1),
      status: "approved",
      priority: "normal",
    },
    {
      title: "Yesterday evening feed",
      type: "feed_pm",
      dueDate: daysAgo(1),
      status: "approved",
      priority: "normal",
    },
    {
      title: "Overdue: fix fence",
      type: "other",
      dueDate: daysAgo(2),
      status: "pending",
      priority: "high",
    },
  ];
  const tasks = taskSpecs.map((t) => ({
    description: "",
    assignedTo: worker._id,
    assignedBy: manager._id,
    ...t,
    ...(t.status === "approved"
      ? {
          approvedBy: owner._id,
          approvedAt: daysAgo(0),
          completedAt: daysAgo(0),
        }
      : {}),
  }));
  await TaskModel.insertMany(tasks);
  logger.info(`Created ${tasks.length} tasks (today / to-approve / history)`);

  // ---------------- Health records ----------------
  const health = [
    {
      goatId: farmGoats[3]._id,
      type: "treatment",
      title: "Treated for mild fever",
      medicine: "Meloxicam",
      dosage: "1ml/day x3",
      status: "completed",
      performedAt: daysAgo(3),
      recordedBy: vet._id,
      appliedHealthStatus: "under_treatment",
    },
    {
      goatId: farmGoats[5]._id,
      type: "diagnosis",
      title: "Recovered from foot rot",
      status: "completed",
      performedAt: daysAgo(12),
      recordedBy: vet._id,
      appliedHealthStatus: "recovered",
    },
    {
      goatId: farmGoats[0]._id,
      type: "vaccination",
      title: "PPR vaccine",
      status: "completed",
      performedAt: daysAgo(40),
      recordedBy: vet._id,
    },
    // scheduled (upcoming) — drives reminders / calendar
    {
      goatId: farmGoats[1]._id,
      type: "vaccination",
      title: "PPR booster due",
      status: "scheduled",
      dueDate: daysAhead(6),
      recordedBy: vet._id,
    },
    {
      goatId: clientGoats[0]._id,
      type: "deworming",
      title: "Quarterly deworming due",
      status: "scheduled",
      dueDate: daysAhead(10),
      recordedBy: vet._id,
    },
    {
      goatId: farmGoats[4]._id,
      type: "checkup",
      title: "Routine checkup",
      status: "completed",
      performedAt: daysAgo(7),
      recordedBy: vet._id,
    },
  ];
  await HealthRecordModel.insertMany(health);
  logger.info(`Created ${health.length} health records (incl. scheduled)`);

  // ---------------- Inventory ----------------
  const items = await InventoryItemModel.insertMany([
    {
      name: "Maize feed",
      category: "feed",
      unit: "kg",
      currentStock: 320,
      minStock: 100,
      costPerUnit: 28,
      supplier: "AgroMart",
    },
    {
      name: "Green fodder",
      category: "feed",
      unit: "kg",
      currentStock: 80,
      minStock: 150,
      costPerUnit: 8,
      supplier: "Local",
    }, // low stock
    {
      name: "Mineral mixture",
      category: "mineral",
      unit: "kg",
      currentStock: 18,
      minStock: 10,
      costPerUnit: 120,
      supplier: "VetCare",
    },
    {
      name: "Calcium supplement",
      category: "supplement",
      unit: "litre",
      currentStock: 6,
      minStock: 8,
      costPerUnit: 240,
      supplier: "VetCare",
    }, // low stock
    {
      name: "Dewormer (Albendazole)",
      category: "medicine",
      unit: "dose",
      currentStock: 45,
      minStock: 20,
      costPerUnit: 15,
      supplier: "VetCare",
    },
    {
      name: "PPR vaccine",
      category: "medicine",
      unit: "dose",
      currentStock: 30,
      minStock: 15,
      costPerUnit: 22,
      supplier: "VetCare",
    },
    {
      name: "Water trough",
      category: "equipment",
      unit: "piece",
      currentStock: 12,
      minStock: 4,
      costPerUnit: 650,
      supplier: "FarmTools",
    },
  ]);
  await StockMovementModel.insertMany([
    {
      itemId: items[0]._id,
      type: "in",
      quantity: 400,
      balanceAfter: 400,
      reason: "Monthly purchase",
      performedBy: manager._id,
    },
    {
      itemId: items[0]._id,
      type: "out",
      quantity: -80,
      balanceAfter: 320,
      reason: "Daily feeding",
      performedBy: worker._id,
    },
    {
      itemId: items[1]._id,
      type: "out",
      quantity: -70,
      balanceAfter: 80,
      reason: "Daily feeding",
      performedBy: worker._id,
    },
    {
      itemId: items[4]._id,
      type: "out",
      quantity: -5,
      balanceAfter: 45,
      reason: "Deworming round",
      performedBy: vet._id,
    },
  ]);
  logger.info(`Created ${items.length} inventory items + stock movements`);

  // ---------------- Ad Pali subscriptions + invoices + payments ----------------
  const pkgList = [
    packages.Premium,
    packages.Standard,
    packages.Standard,
    packages.Basic,
  ];
  const subs = [];
  for (let i = 0; i < clientGoats.length; i++) {
    const pkg = pkgList[i];
    subs.push({
      goatId: clientGoats[i]._id,
      clientUserId: client._id,
      packageId: pkg._id,
      packageName: pkg.name,
      monthlyAmount: pkg.monthlyAmount,
      startDate: daysAgo(120),
      status: "active",
    });
  }
  await SubscriptionModel.insertMany(subs);

  const lineItems = clientGoats.map((g, i) => ({
    goatId: g._id,
    goatName: g.name,
    packageName: pkgList[i].name,
    amount: pkgList[i].monthlyAmount,
  }));
  const monthTotal = lineItems.reduce((s, li) => s + li.amount, 0);

  // last month — paid
  const prevSeq = await getNextSequence("invoice");
  const paidInvoice = await InvoiceModel.create({
    invoiceNo: `INV-${String(prevSeq).padStart(4, "0")}`,
    clientUserId: client._id,
    period: ym(daysAgo(30)),
    lineItems,
    subtotal: monthTotal,
    total: monthTotal,
    status: "paid",
    issuedAt: daysAgo(30),
    dueDate: daysAgo(20),
    paidAt: daysAgo(22),
  });
  await PaymentModel.create({
    invoiceId: paidInvoice._id,
    clientUserId: client._id,
    amount: monthTotal,
    method: "upi",
    status: "success",
    paidAt: daysAgo(22),
    recordedBy: manager._id,
  });
  // this month — due
  const curSeq = await getNextSequence("invoice");
  await InvoiceModel.create({
    invoiceNo: `INV-${String(curSeq).padStart(4, "0")}`,
    clientUserId: client._id,
    period: ym(now),
    lineItems,
    subtotal: monthTotal,
    total: monthTotal,
    status: "due",
    issuedAt: daysAgo(3),
    dueDate: daysAhead(7),
  });
  logger.info(
    `Created ${subs.length} subscriptions + 2 invoices (1 paid, 1 due)`,
  );

  // ---------------- Sales ----------------
  const buyer = await BuyerModel.create({
    name: "Imran Qureshi",
    phone: "+919812345678",
    address: "Sojati Gate, Jodhpur",
  });
  const saleSeq = await getNextSequence("sale");
  const salePrice = 19000;
  await SaleModel.create({
    invoiceNo: `SALE-${String(saleSeq).padStart(4, "0")}`,
    goatId: soldGoat._id,
    goatCode: soldGoat.goatId,
    goatName: soldGoat.name,
    buyerId: buyer._id,
    buyerName: buyer.name,
    buyerPhone: buyer.phone,
    salePrice,
    saleDate: daysAgo(8),
    paymentStatus: "paid",
    paymentMethod: "cash",
    wasClientOwned: false,
    purchasePrice: soldGoat.purchasePrice,
    recordedCosts: 2000,
    profit: salePrice - soldGoat.purchasePrice - 2000,
    recordedBy: owner._id,
  });
  logger.info("Created 1 buyer + 1 sale");

  // ---------------- Finance ----------------
  await TransactionModel.insertMany([
    {
      type: "income",
      category: "goat_sale",
      amount: salePrice,
      date: daysAgo(8),
      description: "Sold Veeru (G)",
      relatedGoat: soldGoat._id,
      source: "sale",
      paymentMethod: "cash",
      recordedBy: owner._id,
    },
    {
      type: "income",
      category: "adpali_fee",
      amount: monthTotal,
      date: daysAgo(22),
      description: "Ad Pali fees — last month",
      relatedClient: client._id,
      source: "adpali",
      paymentMethod: "upi",
      recordedBy: manager._id,
    },
    {
      type: "expense",
      category: "feed",
      amount: 11200,
      date: daysAgo(6),
      description: "Maize feed restock",
      paymentMethod: "bank",
      recordedBy: manager._id,
    },
    {
      type: "expense",
      category: "salary",
      amount: 62000,
      date: daysAgo(28),
      description: "Staff salaries",
      source: "salary",
      paymentMethod: "bank",
      recordedBy: owner._id,
    },
    {
      type: "expense",
      category: "medicine",
      amount: 3400,
      date: daysAgo(12),
      description: "Vaccines & dewormer",
      paymentMethod: "cash",
      recordedBy: vet._id,
    },
    {
      type: "expense",
      category: "transport",
      amount: 1800,
      date: daysAgo(8),
      description: "Goat delivery transport",
      paymentMethod: "cash",
      recordedBy: worker._id,
    },
    {
      type: "expense",
      category: "utilities",
      amount: 2200,
      date: daysAgo(15),
      description: "Electricity & water",
      paymentMethod: "bank",
      recordedBy: manager._id,
    },
  ]);
  logger.info("Created finance transactions (income + expenses)");

  // ---------------- Notifications ----------------
  await NotificationModel.insertMany([
    {
      userId: owner._id,
      type: "low_stock",
      title: "Low stock: Green fodder",
      message: "Green fodder is below its reorder level (80/150 kg).",
      priority: "high",
    },
    {
      userId: owner._id,
      type: "task_update",
      title: "2 tasks awaiting approval",
      message: "Clean Shed A and Health check — Champa are submitted.",
      priority: "normal",
    },
    {
      userId: owner._id,
      type: "health_reminder",
      title: "Vaccination due soon",
      message: "PPR booster for Rani is due in 6 days.",
      priority: "normal",
    },
    {
      userId: client._id,
      type: "payment_reminder",
      title: "Invoice due",
      message: `Your invoice for ${ym(now)} (₹${monthTotal}) is due in 7 days.`,
      priority: "high",
    },
  ]);
  logger.info("Created notifications");

  // ---------------- Documents ----------------
  await DocumentModel.insertMany([
    {
      title: "Ad Pali Agreement — Chetan",
      type: "agreement",
      url: "https://www.africau.edu/images/default/sample.pdf",
      mimeType: "application/pdf",
      relatedClient: client._id,
      uploadedBy: manager._id,
    },
    {
      title: "Vaccination Certificate — Raja",
      type: "vaccination_certificate",
      url: "https://www.africau.edu/images/default/sample.pdf",
      mimeType: "application/pdf",
      relatedGoat: farmGoats[0]._id,
      uploadedBy: vet._id,
    },
  ]);
  logger.info("Created documents");

  logger.info("\n========================================");
  logger.info("  Demo data seeded successfully.");
  logger.info(`  Login password for all accounts: ${PASSWORD}`);
  logger.info(
    "  owner@goatfarm.app / manager@goatfarm.app / worker@goatfarm.app",
  );
  logger.info("  vet@goatfarm.app / client@goatfarm.app");
  logger.info("========================================\n");
  process.exit(0);
}

async function main() {
  await connectDb();
  // Bring an older single-farm database up to date first.
  await ensureFarms();
  const farm = await runGlobal(
    async () =>
      (await FarmModel.findOne({ isDeleted: false }).sort({ createdAt: 1 })) ||
      (await farmService.create({ name: env.DEFAULT_FARM_NAME })),
  );
  logger.info(`Seeding into farm "${farm.name}" (${farm._id})`);
  await runWithFarm(farm._id, seed);
}

main().catch((err) => {
  logger.error(err, "Seed failed");
  process.exit(1);
});
