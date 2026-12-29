import mongoose from "mongoose";
import { syncedSchema } from "./syncedSchema.js";

// A drink type the user added. The built-in ones (beer, wine...) live in the app: frontend/src/constants/drinks.ts.
const DrinkSchema = syncedSchema({
  name: { type: String, required: true },
  // How its icon is made: a glass from the app's list, an emoji or an uploaded picture.
  iconKind: { type: String, enum: ["glass", "emoji", "photo"], required: true },
  // The glass's key or the emoji.
  icon: { type: String, default: "" },
  // Colour of the liquid in a glass.
  color: { type: String, default: null },
  photoId: { type: String, default: null },
  // Removed by the user but still used by entries: not offered any more, the entries keep its name and icon.
  hidden: { type: Boolean, default: false },
});

export default mongoose.model("Drink", DrinkSchema);
