import { config } from "../config.js";
import SessionModel from "../models/session.js";
import PhotoModel from "../models/photo.js";
import DrinkModel from "../models/drink.js";
import { SYNCED_MODELS } from "../utils/syncEngine.js";
import { destroyImage } from "../utils/cloudinary.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const TOMBSTONE_DAYS = 30;
const RUN_EVERY_MS = 6 * 60 * 60 * 1000;

// Revoked sessions are kept a month for the security log context; idle ones go after the inactivity limit.
const cleanSessions = () =>
  SessionModel.deleteMany({
    $or: [
      { revokedAt: { $lt: new Date(Date.now() - TOMBSTONE_DAYS * DAY_MS) } },
      { lastActiveAt: { $lt: new Date(Date.now() - config.refreshIdleDays * DAY_MS) } },
    ],
  });

// Soft-deleted records exist so other devices learn about the deletion. After 30 days they (and the pictures of deleted
// drinks) are removed for good.
const purgeTombstones = async () => {
  const cutoff = new Date(Date.now() - TOMBSTONE_DAYS * DAY_MS);

  const deletedDrinks = await DrinkModel.find({ deletedAt: { $lt: cutoff }, photoId: { $ne: null } }).select("userId photoId").lean();
  for (const { userId, photoId } of deletedDrinks) {
    const photo = await PhotoModel.findOne({ _id: photoId, userId }).lean();
    if (!photo) continue;
    await destroyImage(photo.publicId);
    await PhotoModel.deleteOne({ _id: photo._id });
  }

  await Promise.all(Object.values(SYNCED_MODELS).map((Model) => Model.deleteMany({ deletedAt: { $lt: cutoff } })));
};

export const startCleanupJob = () => {
  const run = () =>
    Promise.all([cleanSessions(), purgeTombstones()]).catch((error) => console.log("cleanup job error:", error));
  run();
  setInterval(run, RUN_EVERY_MS).unref();
};
