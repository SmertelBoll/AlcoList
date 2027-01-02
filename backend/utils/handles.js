import crypto from "crypto";
import UserModel from "../models/user.js";
import { HandleModel } from "../models/social.js";
import { AppError } from "./AppError.js";
import { withUserLock } from "./userLock.js";

const KEEP_MS = 14 * 24 * 60 * 60 * 1000;
// New handles per two weeks; going back to an own one isn't counted. Otherwise one person could hold any number.
const MAX_CHANGES = 2;
const RESERVED = new Set(["admin", "administrator", "support", "alcolist", "moderator", "system"]);

// Nothing of the name or the email: whoever finds the handle would learn them.
const WORDS = ["beer", "cider", "mojito", "tequila", "whiskey", "sangria", "spritz", "negroni", "merlot", "brandy", "punch", "stout"];
const randomHandle = () => `${WORDS[crypto.randomInt(WORDS.length)]}_${crypto.randomInt(1000, 1_000_000)}`;

// Takes the handle if it's free, was this user's own, or its two weeks are over. The _id decides between two at once.
const claim = async (handle, userId) => {
  const taken = await HandleModel.findOneAndUpdate(
    { _id: handle, $or: [{ userId }, { until: { $ne: null, $lte: new Date() } }] },
    { $set: { userId, until: null } }
  ).lean();
  if (taken) return true;
  try {
    await HandleModel.create({ _id: handle, userId });
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
};

// Everyone has a handle from the start; accounts older than handles get one when the app next talks to the server.
export const ensureHandle = (user) =>
  user.handle
    ? user
    : withUserLock(user._id, async () => {
        const saved = await UserModel.findById(user._id).select("handle").lean();
        let handle = saved?.handle;
        while (!handle) {
          const next = randomHandle();
          if (await claim(next, user._id)) handle = next;
        }
        await UserModel.updateOne({ _id: user._id }, { $set: { handle } });
        user.handle = handle;
        return user;
      });

const recentChanges = (user) => (user.handleChanges ?? []).filter((at) => at.getTime() > Date.now() - KEEP_MS);

export const handleInfo = async (userId) => {
  const user = await UserModel.findById(userId).select("handle handleChanges").lean();
  if (!user) throw new AppError(404, "user.notFound");
  const kept = await HandleModel.find({ userId, until: { $gt: new Date() } }).sort({ until: -1 }).lean();
  return {
    handle: user.handle,
    kept: kept.map(({ _id, until }) => ({ handle: _id, until })),
    changesLeft: Math.max(0, MAX_CHANGES - recentChanges(user).length),
  };
};

export const changeHandle = (userId, handle) =>
  withUserLock(userId, async () => {
    const user = await UserModel.findById(userId).select("handle handleChanges").lean();
    if (!user) throw new AppError(404, "user.notFound");
    if (handle === user.handle) return;
    if (RESERVED.has(handle)) throw new AppError(409, "handle.taken");

    const goingBack = await HandleModel.exists({ _id: handle, userId, until: { $gt: new Date() } });
    const changes = recentChanges(user);
    if (!goingBack && changes.length >= MAX_CHANGES) throw new AppError(429, "handle.tooOften");
    if (!(await claim(handle, userId))) throw new AppError(409, "handle.taken");

    await UserModel.updateOne({ _id: userId }, { $set: { handle, handleChanges: goingBack ? changes : [...changes, new Date()] } });
    await HandleModel.updateOne({ _id: user.handle, userId }, { $set: { until: new Date(Date.now() + KEEP_MS) } });
  });

// Only by the handle someone has now.
export const findByHandle = async (handle) => {
  const owner = await HandleModel.findOne({ _id: handle, until: null }).lean();
  return owner && UserModel.findById(owner.userId).select("name avatar handle").lean();
};
