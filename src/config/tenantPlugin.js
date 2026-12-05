import mongoose from "mongoose";
import { getTenantStore } from "./tenantContext.js";

/**
 * Mongoose plugin that makes a collection farm-owned.
 *
 * - Adds a required, indexed `farmId` to the schema.
 * - Every query (find, update, delete, count, distinct …) is narrowed to the
 *   current farm, so one farm can never read or change another farm's records,
 *   even if a repository forgets to filter.
 * - New documents (create, save, insertMany) are stamped with the current farm.
 * - Aggregation pipelines get a leading `$match` on the current farm.
 * - `farmId` can't be changed by an update.
 *
 * Inside `runGlobal()` nothing is narrowed (login, sign-up, migrations and
 * scheduled jobs that pick a farm themselves). With no farm context at all the
 * plugin throws, so a missed code path fails loudly instead of leaking data.
 */

const QUERY_OPS = [
  "countDocuments",
  "deleteMany",
  "deleteOne",
  "distinct",
  "find",
  "findOne",
  "findOneAndDelete",
  "findOneAndReplace",
  "findOneAndUpdate",
  "replaceOne",
  "updateMany",
  "updateOne",
];

function requireStore(modelName, op) {
  const store = getTenantStore();
  if (!store || (!store.global && !store.farmId)) {
    throw new Error(
      `No farm context for ${modelName}.${op}. Wrap the call in runWithFarm() or runGlobal().`,
    );
  }
  return store;
}

function sameFarm(a, b) {
  return a != null && b != null && String(a) === String(b);
}

function stripFarmIdFromUpdate(update) {
  if (!update || Array.isArray(update)) return;
  delete update.farmId;
  for (const op of ["$set", "$unset", "$setOnInsert", "$rename", "$inc"]) {
    if (update[op] && typeof update[op] === "object") {
      delete update[op].farmId;
    }
  }
}

function tenantPlugin(schema) {
  schema.add({
    farmId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farm",
      required: true,
      index: true,
    },
  });

  schema.pre(QUERY_OPS, { document: false, query: true }, async function () {
    const store = requireStore(this.model.modelName, this.op);
    if (store.global) return;

    const filter = this.getFilter();
    if (Object.prototype.hasOwnProperty.call(filter, "farmId")) {
      if (!sameFarm(filter.farmId, store.farmId)) {
        throw new Error(
          `Cross-farm query blocked on ${this.model.modelName}.${this.op}`,
        );
      }
    } else {
      this.where({ farmId: store.farmId });
    }

    if (typeof this.getUpdate === "function") {
      const update = this.getUpdate();
      if (this.op === "replaceOne" || this.op === "findOneAndReplace") {
        // A replacement is the whole document: keep it in this farm.
        if (update && typeof update === "object") update.farmId = store.farmId;
      } else {
        stripFarmIdFromUpdate(update);
      }
    }
  });

  schema.pre("estimatedDocumentCount", async function () {
    const store = requireStore(this.model.modelName, this.op);
    if (!store.global) {
      throw new Error(
        `estimatedDocumentCount can't be narrowed to one farm (${this.model.modelName}); use countDocuments.`,
      );
    }
  });

  schema.pre("validate", async function () {
    const store = requireStore(this.constructor.modelName, "save");
    if (store.global) return; // must carry an explicit farmId (required)
    if (this.farmId == null) {
      this.farmId = store.farmId;
    } else if (!sameFarm(this.farmId, store.farmId)) {
      throw new Error(
        `Cross-farm write blocked on ${this.constructor.modelName}`,
      );
    }
  });

  // Callback style on purpose: Mongoose passes the docs after `next`.
  schema.pre("insertMany", function (next, docs) {
    try {
      const store = requireStore(this.modelName, "insertMany");
      if (!store.global) {
        const list = Array.isArray(docs) ? docs : [docs];
        for (const doc of list) {
          if (doc.farmId == null) doc.farmId = store.farmId;
          else if (!sameFarm(doc.farmId, store.farmId)) {
            throw new Error(`Cross-farm write blocked on ${this.modelName}`);
          }
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  schema.pre("aggregate", async function () {
    const store = requireStore(this._model?.modelName || "aggregate", "aggregate");
    if (store.global) return;
    this.pipeline().unshift({ $match: { farmId: store.farmId } });
  });
}

export { tenantPlugin };
