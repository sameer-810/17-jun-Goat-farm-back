import { AsyncLocalStorage } from "node:async_hooks";
import mongoose from "mongoose";

/**
 * Which farm the current piece of work belongs to.
 *
 * Every authenticated request runs inside `runWithFarm(user.farmId, …)`, and
 * the tenant plugin (tenantPlugin.js) reads the farm from here to scope every
 * query, insert and aggregate on farm-owned collections. Code that must work
 * across farms on purpose (login, sign-up, the Razorpay webhook, scheduled
 * jobs choosing which farm to run for) uses `runGlobal(…)`.
 *
 * Anything that touches a farm-owned collection outside of either is a bug,
 * and the plugin throws rather than guessing.
 */
const storage = new AsyncLocalStorage();

function toObjectId(id) {
  if (id instanceof mongoose.Types.ObjectId) return id;
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
    throw new Error(`Invalid farm id: ${id}`);
  }
  return new mongoose.Types.ObjectId(String(id));
}

function runWithFarm(farmId, fn) {
  return storage.run({ farmId: toObjectId(farmId), global: false }, fn);
}

function runGlobal(fn) {
  return storage.run({ farmId: null, global: true }, fn);
}

function getTenantStore() {
  return storage.getStore() || null;
}

function currentFarmId() {
  return storage.getStore()?.farmId || null;
}

export { runWithFarm, runGlobal, getTenantStore, currentFarmId, toObjectId };
