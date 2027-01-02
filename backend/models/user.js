import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // null for accounts created through Google only
    passwordHash: { type: String, default: null },
    googleId: { type: String, unique: true, sparse: true },
    name: { type: String, default: "" },
    // What friends find this user by. Who holds which one is decided in the handles collection (utils/handles.js).
    handle: { type: String },
    handleChanges: { type: [Date], default: undefined },
    avatar: {
      icon: { type: String, default: "account" },
      color: { type: String, default: "#ffeb3b" },
    },
    // null until onboarding picks it
    baseCurrency: { type: String, default: null },
    language: { type: String, default: "en" },
    theme: { type: String, enum: ["system", "light", "dark"], default: "system" },
    onboarded: { type: Boolean, default: false },
    settings: {
      // 0 = Sunday ... 6 = Saturday
      firstDayOfWeek: { type: Number, default: 1 },
      // Friends may see the calendar and the totals (never notes or money).
      shareWithFriends: { type: Boolean, default: true },
    },
    // Change counter: every synced write takes the next value, /sync/pull returns everything above the client's
    // cursor.
    syncSeq: { type: Number, default: 0 },
    // Bumped by "delete all data": a client with an older epoch wipes its local copy and pulls from scratch.
    dataEpoch: { type: Number, default: 0 },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

// Everything the client may see. Never spread the document itself: it carries passwordHash.
UserSchema.methods.toPublic = function () {
  return {
    id: this._id,
    email: this.email,
    name: this.name,
    handle: this.handle ?? "",
    avatar: this.avatar,
    baseCurrency: this.baseCurrency,
    language: this.language,
    theme: this.theme,
    onboarded: this.onboarded,
    settings: this.settings,
    dataEpoch: this.dataEpoch,
    hasPassword: Boolean(this.passwordHash),
    hasGoogle: Boolean(this.googleId),
    createdAt: this.createdAt,
  };
};

export default mongoose.model("User", UserSchema);
