import mongoose from "mongoose";

const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g. "goat"
  seq: { type: Number, default: 0 },
});

const CounterModel = mongoose.model("Counter", CounterSchema);

/**
 * Atomically increments and returns the next value for a named sequence.
 * Used for human-friendly IDs like Goat IDs (G-0001).
 */
export async function getNextSequence(name) {
  const doc = await CounterModel.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return doc.seq;
}

export { CounterModel };
