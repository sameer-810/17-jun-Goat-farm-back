import mongoose from "mongoose";
import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";
import { runGlobal } from "../../config/tenantContext.js";
import { FarmModel } from "./farm.model.js";
import { farmService } from "./farm.service.js";
import { CounterModel, counterKey } from "../common/counter.model.js";

import { UserModel } from "../user/user.model.js";
import { ActivityLogModel } from "../activity-log/activity-log.model.js";
import { GoatModel } from "../goat/goat.model.js";
import { TaskModel } from "../task/task.model.js";
import { HealthRecordModel } from "../health/health.model.js";
import {
  InventoryItemModel,
  StockMovementModel,
} from "../inventory/inventory.model.js";
import {
  StaffModel,
  AttendanceModel,
  SalaryRecordModel,
} from "../staff/staff.model.js";
import { ClientProfileModel } from "../client/client.model.js";
import {
  PackageModel,
  SubscriptionModel,
  InvoiceModel,
  PaymentModel,
} from "../billing/billing.model.js";
import { TransactionModel } from "../finance/finance.model.js";
import { BuyerModel, SaleModel } from "../sales/sales.model.js";
import { NotificationModel } from "../notification/notification.model.js";
import { DocumentModel } from "../document/document.model.js";

/** Every farm-owned model (the ones using tenantPlugin). */
export const FARM_OWNED_MODELS = [
  UserModel,
  ActivityLogModel,
  GoatModel,
  TaskModel,
  HealthRecordModel,
  InventoryItemModel,
  StockMovementModel,
  StaffModel,
  AttendanceModel,
  SalaryRecordModel,
  ClientProfileModel,
  PackageModel,
  SubscriptionModel,
  InvoiceModel,
  PaymentModel,
  TransactionModel,
  BuyerModel,
  SaleModel,
  NotificationModel,
  DocumentModel,
];

// Unique indexes from before farms existed. Goat and bill numbers are now
// unique per farm, so these global ones must go or a second farm's G-0001
// would clash with the first farm's.
const LEGACY_UNIQUE_INDEXES = [
  { model: GoatModel, name: "goatId_1" },
  { model: SaleModel, name: "invoiceNo_1" },
  { model: InvoiceModel, name: "invoiceNo_1" },
];

const LEGACY_COUNTERS = ["goat", "sale", "invoice"];
const BACKUP_PREFIX = "premultifarm_backup_";

async function collectionExists(name) {
  const found = await mongoose.connection.db
    .listCollections({ name }, { nameOnly: true })
    .toArray();
  return found.length > 0;
}

/**
 * Copies a collection to `premultifarm_backup_<name>` once, before the first
 * migration changes it. Atlas backups are off on the free tier, so this is
 * the way back if anything goes wrong.
 */
async function backupCollection(model) {
  const source = model.collection.collectionName;
  const target = `${BACKUP_PREFIX}${source}`;
  if (await collectionExists(target)) return 0;
  const docs = await model.collection.find({}).toArray();
  if (!docs.length) return 0;
  const dest = mongoose.connection.db.collection(target);
  for (let i = 0; i < docs.length; i += 500) {
    await dest.insertMany(docs.slice(i, i + 500), { ordered: false });
  }
  return docs.length;
}

async function dropLegacyUniqueIndexes() {
  for (const { model, name } of LEGACY_UNIQUE_INDEXES) {
    const coll = model.collection;
    let indexes = [];
    try {
      indexes = await coll.indexes();
    } catch {
      continue; // collection doesn't exist yet
    }
    const legacy = indexes.find((ix) => ix.name === name && ix.unique);
    if (legacy) {
      await coll.dropIndex(name);
      logger.info({ collection: coll.collectionName, name }, "Dropped legacy unique index");
    }
    // Build the per-farm indexes now rather than waiting for autoIndex.
    await model.createIndexes();
  }
}

async function migrateCounters(farmId) {
  for (const name of LEGACY_COUNTERS) {
    const legacy = await CounterModel.findById(name).lean();
    if (!legacy) continue;
    const key = counterKey(farmId, name);
    const existing = await CounterModel.findById(key).lean();
    if (!existing) {
      await CounterModel.create({ _id: key, seq: legacy.seq });
    } else if (existing.seq < legacy.seq) {
      await CounterModel.updateOne({ _id: key }, { seq: legacy.seq });
    }
    // The old counter is kept on purpose: if the server ever had to go back
    // to the code from before farms, its numbering carries on instead of
    // restarting at 1 and clashing with existing goat and bill numbers.
  }
}

/**
 * Brings a database from before farms existed up to date. Safe to run on
 * every start: once everything has a farm it only checks and returns.
 *
 * 1. If any farm-owned record has no farmId: back up those collections,
 *    create the first farm (named DEFAULT_FARM_NAME, "Rashtrafarm"), owned by
 *    the earliest owner account, and put every such record in it.
 * 2. Copy the old global goat/sale/invoice counters to that farm (the old
 *    ones stay, so a rollback to the pre-farm code keeps its numbering).
 * 3. Replace the old global unique indexes with per-farm ones.
 */
export async function ensureFarms() {
  return runGlobal(async () => {
    const missing = [];
    for (const model of FARM_OWNED_MODELS) {
      const count = await model.collection.countDocuments({
        farmId: { $exists: false },
      });
      if (count) missing.push({ model, count });
    }

    let farm = null;
    if (missing.length) {
      logger.info(
        {
          collections: missing.map(
            (m) => `${m.model.collection.collectionName}:${m.count}`,
          ),
        },
        "Records without a farm found; migrating to farms",
      );

      for (const { model } of missing) {
        const copied = await backupCollection(model);
        if (copied) {
          logger.info(
            { collection: model.collection.collectionName, copied },
            "Backed up collection before migration",
          );
        }
      }

      farm = await FarmModel.findOne({ isDeleted: false }).sort({ createdAt: 1 });
      if (!farm) {
        const owner = await UserModel.collection.findOne(
          { role: "owner", isDeleted: { $ne: true } },
          { sort: { createdAt: 1 }, projection: { _id: 1 } },
        );
        farm = await farmService.create({
          name: env.DEFAULT_FARM_NAME,
          ownerUserId: owner?._id || null,
        });
        logger.info(
          { farmId: String(farm._id), name: farm.name },
          "Created the first farm",
        );
      }

      for (const { model } of missing) {
        const res = await model.collection.updateMany(
          { farmId: { $exists: false } },
          { $set: { farmId: farm._id } },
        );
        logger.info(
          { collection: model.collection.collectionName, updated: res.modifiedCount },
          "Assigned records to the first farm",
        );
      }
    }

    if (!farm) {
      farm = await FarmModel.findOne({ isDeleted: false }).sort({ createdAt: 1 });
    }
    if (farm) await migrateCounters(farm._id);

    await dropLegacyUniqueIndexes();
    return { migrated: missing.length > 0, farmId: farm ? String(farm._id) : null };
  });
}
