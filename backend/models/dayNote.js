import mongoose from "mongoose";
import { syncedSchema } from "./syncedSchema.js";

// The note of a whole day. An emptied note stays as a record with no text, so it can be written again later.
const DayNoteSchema = syncedSchema({
  date: { type: String, required: true },
  text: { type: String, default: "" },
});

export default mongoose.model("DayNote", DayNoteSchema);
