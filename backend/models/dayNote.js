import mongoose from "mongoose";
import { syncedSchema } from "./syncedSchema.js";

// What is known about a whole day besides its drinks: a note, and that nothing was drunk. An emptied one stays as a
// record, so it can be written again later.
const DayNoteSchema = syncedSchema({
  date: { type: String, required: true },
  text: { type: String, default: "" },
  // "Didn't drink" was pressed. Entries on the same day outweigh it.
  sober: { type: Boolean, default: false },
});

export default mongoose.model("DayNote", DayNoteSchema);
