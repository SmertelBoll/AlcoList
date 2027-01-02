import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
const user = { type: ObjectId, ref: "User", required: true };
const options = { timestamps: true, versionKey: false };

// Every handle in use, and every one left less than two weeks ago (`until`): that one still belongs to its owner, who
// may go back to it, and nobody is found by it. The handle is the _id, so two people can never hold the same one.
const HandleSchema = new mongoose.Schema({ _id: String, userId: user, until: { type: Date, default: null } }, options);
// MongoDB removes a handle by itself once its time is over; a null never expires.
HandleSchema.index({ until: 1 }, { expireAfterSeconds: 0 });
HandleSchema.index({ userId: 1 });

// Two people: the _id is made of both, so there is one record however many times they invite each other.
const FriendshipSchema = new mongoose.Schema(
  { _id: String, users: [user], requestedBy: user, status: { type: String, enum: ["pending", "accepted"], default: "pending" } },
  options
);
FriendshipSchema.index({ users: 1 });

// _id: "<who blocked>><whom>".
const BlockSchema = new mongoose.Schema({ _id: String, userId: user, blockedId: user }, options);
BlockSchema.index({ userId: 1 });

// Two friends drank together on a day. Shown in both calendars once the other one agrees. _id: "<date>:<pair>".
const TogetherSchema = new mongoose.Schema(
  { _id: String, date: { type: String, required: true }, users: [user], requestedBy: user, status: { type: String, enum: ["pending", "accepted"], default: "pending" } },
  options
);
TogetherSchema.index({ users: 1 });

export const CONTEST_KINDS = ["most", "least", "sober", "drinking"];

// A battle (who drinks more / less) or a challenge (who lasts longer without alcohol / drinking every day).
const ContestSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: CONTEST_KINDS, required: true },
    creatorId: user,
    members: [{ _id: false, userId: user, status: { type: String, enum: ["invited", "accepted", "declined", "left"], default: "invited" } }],
    // How long: up to a date, a number of days from the start, or (both null) until one is left.
    until: { type: String, default: null },
    days: { type: Number, default: null },
    stake: { type: String, default: "" },
    // pending until the first friend accepts, which sets the start.
    state: { type: String, enum: ["pending", "active", "finished", "cancelled"], default: "pending" },
    start: { type: String, default: null },
    end: { type: String, default: null },
    // Kept when it's over: later edits of the calendar don't change who won.
    results: [{ _id: false, userId: user, score: Number, unknown: Number, out: String }],
    winners: [{ type: ObjectId, ref: "User" }],
    finishedAt: { type: Date, default: null },
  },
  options
);
ContestSchema.index({ "members.userId": 1, state: 1 });
ContestSchema.index({ winners: 1 });

export const HandleModel = mongoose.model("Handle", HandleSchema);
export const FriendshipModel = mongoose.model("Friendship", FriendshipSchema);
export const BlockModel = mongoose.model("Block", BlockSchema);
export const TogetherModel = mongoose.model("Together", TogetherSchema);
export const ContestModel = mongoose.model("Contest", ContestSchema);
