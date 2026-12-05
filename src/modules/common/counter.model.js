import mongoose from "mongoose";
import { currentFarmId } from "../../config/tenantContext.js";

const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // "<farmId>:goat", "<farmId>:invoice" …
  seq: { type: Number, default: 0 },
});

const CounterModel = mongoose.model("Counter", CounterSchema);

/** Counter key for one farm's sequence, e.g. "665f…:goat". */
function counterKey(farmId, name) {
  return `${String(farmId)}:${name}`;
}

/**
 * Atomically increments and returns the next value for a named sequence of
 * the current farm. Used for human-friendly IDs like Goat IDs (G-0001), so
 * every farm's numbering starts at 1.
 */
export async function getNextSequence(name) {
  const farmId = currentFarmId();
  if (!farmId) {
    throw new Error(`No farm context for sequence "${name}"`);
  }
  const doc = await CounterModel.findByIdAndUpdate(
    counterKey(farmId, name),
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return doc.seq;
}

export { CounterModel, counterKey };
