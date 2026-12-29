import mongoose from "mongoose";
import { syncedSchema } from "./syncedSchema.js";

// One drink on one day.
const EntrySchema = syncedSchema({
  // A built-in drink's key ("beer") or the id of a record in `drinks`.
  drinkId: { type: String, required: true },
  // How full the glass on the icon is: 1 (a little) to 3 (full).
  level: { type: Number, required: true },
  volume: { type: Number, required: true },
  // Percent; null when not given.
  abv: { type: Number, default: null },
  // Minor units (cents); 0 = nothing spent.
  price: { type: Number, default: 0 },
  currency: { type: String, required: true },
  date: { type: String, required: true },
  note: { type: String, default: "" },
  clientCreatedAt: { type: Date, required: true },
});

export default mongoose.model("Entry", EntrySchema);
