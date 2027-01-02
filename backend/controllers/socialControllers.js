import mongoose from "mongoose";
import DayNoteModel from "../models/dayNote.js";
import DrinkModel from "../models/drink.js";
import EntryModel from "../models/entry.js";
import UserModel from "../models/user.js";
import { BlockModel, ContestModel, FriendshipModel, TogetherModel } from "../models/social.js";
import { AppError } from "../utils/AppError.js";
import { addDays } from "../utils/contests.js";
import { changeHandle, findByHandle, handleInfo } from "../utils/handles.js";
import { areFriends, leaveContest, pairId, socialOf, toPerson } from "../utils/social.js";
import { withUserLock } from "../utils/userLock.js";
import { handle as handleFormat } from "../validations/social.js";

const MAX_FRIENDS = 200;
const MAX_CONTESTS = 20;

const answer = async (req, res) => res.json(await socialOf(req.userId));

const idParam = (value) => {
  if (!/^[0-9a-f]{24}$/.test(value)) throw new AppError(404, "common.notFound");
  return value;
};

const isBlocked = (a, b) => BlockModel.exists({ _id: { $in: [`${a}>${b}`, `${b}>${a}`] } });

export const getSocial = answer;

export const getHandle = async (req, res) => {
  res.json(await handleInfo(req.userId));
};

export const putHandle = async (req, res) => {
  await changeHandle(req.userId, req.valid.handle);
  const user = await UserModel.findById(req.userId);
  res.json({ user: user.toPublic(), ...(await handleInfo(req.userId)) });
};

// Someone who blocked this user, or is blocked, isn't found: the answer is the same as for a handle nobody has.
const personByHandle = async (me, text) => {
  const parsed = handleFormat.safeParse(text);
  const person = parsed.success && (await findByHandle(parsed.data));
  if (!person || (await isBlocked(me, person._id))) throw new AppError(404, "friends.notFound");
  return person;
};

export const getPerson = async (req, res) => {
  res.json({ person: toPerson(await personByHandle(req.userId, req.params.handle)) });
};

export const inviteFriend = async (req, res) => {
  const person = await personByHandle(req.userId, req.valid.handle);
  if (String(person._id) === String(req.userId)) throw new AppError(400, "friends.self");

  const _id = pairId(req.userId, person._id);
  const existing = await FriendshipModel.findById(_id).lean();
  if (!existing) {
    if ((await FriendshipModel.countDocuments({ users: req.userId })) >= MAX_FRIENDS) throw new AppError(409, "social.tooMany");
    try {
      await FriendshipModel.create({ _id, users: [req.userId, person._id], requestedBy: req.userId });
      return await answer(req, res);
    } catch (error) {
      // They invited each other at the same moment.
      if (error.code !== 11000) throw error;
    }
  }
  // An invitation from the other side already waits: inviting back accepts it.
  await FriendshipModel.updateOne({ _id, requestedBy: person._id }, { $set: { status: "accepted" } });
  await answer(req, res);
};

export const acceptFriend = async (req, res) => {
  const from = idParam(req.params.userId);
  const accepted = await FriendshipModel.updateOne({ _id: pairId(req.userId, from), requestedBy: from }, { $set: { status: "accepted" } });
  if (!accepted.matchedCount) throw new AppError(404, "common.notFound");
  await answer(req, res);
};

const withdrawBetween = async (a, b) => {
  await FriendshipModel.deleteOne({ _id: pairId(a, b) });
  // What wasn't agreed on yet goes too; days already confirmed stay in both calendars.
  await TogetherModel.deleteMany({ users: { $all: [a, b] }, status: "pending" });
  const invitations = await ContestModel.find({
    $or: [
      { creatorId: a, members: { $elemMatch: { userId: b, status: "invited" } } },
      { creatorId: b, members: { $elemMatch: { userId: a, status: "invited" } } },
    ],
    state: { $in: ["pending", "active"] },
  });
  for (const contest of invitations) await leaveContest(contest, String(contest.creatorId) === String(a) ? b : a);
};

// Declines or withdraws an invitation, or ends a friendship.
export const removeFriend = async (req, res) => {
  await withdrawBetween(req.userId, idParam(req.params.userId));
  await answer(req, res);
};

export const blockPerson = async (req, res) => {
  const { userId } = req.valid;
  if (userId === String(req.userId)) throw new AppError(400, "friends.self");
  await BlockModel.updateOne({ _id: `${req.userId}>${userId}` }, { $set: { userId: req.userId, blockedId: userId } }, { upsert: true });
  await withdrawBetween(req.userId, userId);
  await answer(req, res);
};

export const unblockPerson = async (req, res) => {
  await BlockModel.deleteOne({ _id: `${req.userId}>${idParam(req.params.userId)}` });
  await answer(req, res);
};

const assertFriend = async (me, userId) => {
  if (!(await areFriends(me, userId))) throw new AppError(403, "friends.notFriends");
};

// May this user see what the other drank: friends, unless the other turned it off.
export const canSeeCalendar = async (me, ownerId) => {
  if (!(await areFriends(me, ownerId))) return false;
  const owner = await UserModel.findById(ownerId).select("settings").lean();
  return Boolean(owner) && owner.settings?.shareWithFriends !== false;
};

// A friend's calendar. Notes and money are never read from the database here, so they can't slip into the answer.
export const getFriendCalendar = async (req, res) => {
  const userId = idParam(req.params.userId);
  await assertFriend(req.userId, userId);
  if (!(await canSeeCalendar(req.userId, userId))) throw new AppError(403, "friends.private");
  const live = { userId, deletedAt: null };
  const [entries, drinks, sober] = await Promise.all([
    EntryModel.find(live).select("drinkId level volume abv date clientCreatedAt").lean(),
    // Removed ones too: older entries still show them.
    DrinkModel.find(live).select("name iconKind icon color photoId").lean(),
    DayNoteModel.find({ ...live, sober: true }).select("date").lean(),
  ]);
  const withId = ({ _id, ...data }) => ({ id: _id, ...data });
  res.json({ entries: entries.map(withId), drinks: drinks.map(withId), soberDays: sober.map(({ date }) => date) });
};

// Both marking each other is the same as one marking and the other agreeing.
export const markTogether = async (req, res) => {
  const { userId, date } = req.valid;
  await assertFriend(req.userId, userId);
  const _id = `${date}:${pairId(req.userId, userId)}`;
  const agreed = await TogetherModel.updateOne({ _id, requestedBy: userId }, { $set: { status: "accepted" } });
  if (!agreed.matchedCount) {
    await TogetherModel.updateOne({ _id }, { $setOnInsert: { date, users: [req.userId, userId], requestedBy: req.userId, status: "pending" } }, { upsert: true });
  }
  await answer(req, res);
};

export const unmarkTogether = async (req, res) => {
  await TogetherModel.deleteOne({ _id: `${req.params.date}:${pairId(req.userId, idParam(req.params.userId))}` });
  await answer(req, res);
};

export const createContest = async (req, res) => {
  const { friends, today, kind, until, ...data } = req.valid;
  for (const friend of friends) await assertFriend(req.userId, friend);
  // A challenge without alcohol starts tomorrow: today something may have been drunk already.
  if (kind === "sober" && until && until <= today) throw new AppError(400, "contests.tooShort");
  const open = await ContestModel.countDocuments({ creatorId: req.userId, state: { $in: ["pending", "active"] } });
  if (open >= MAX_CONTESTS) throw new AppError(409, "social.tooMany");
  await ContestModel.create({
    ...data,
    kind,
    until,
    creatorId: req.userId,
    members: [{ userId: req.userId, status: "accepted" }, ...friends.map((userId) => ({ userId }))],
  });
  await answer(req, res);
};

const contestOf = async (req, statuses) => {
  const contest = mongoose.isValidObjectId(req.params.id) && (await ContestModel.findOne({ _id: req.params.id, state: { $in: ["pending", "active"] } }));
  const member = contest && contest.members.find(({ userId, status }) => String(userId) === String(req.userId) && statuses.includes(status));
  if (!member) throw new AppError(404, "contests.over");
  return { contest, member };
};

// One at a time per contest: two people answering at once would overwrite each other.
const withContest = (req, fn) => withUserLock(`contest:${req.params.id}`, fn);

// The first one to accept starts it. Those who join later are counted from the same day.
export const acceptContest = async (req, res) => {
  await withContest(req, async () => {
    const { contest, member } = await contestOf(req, ["invited"]);
    member.status = "accepted";
    if (contest.state === "pending") {
      const start = contest.kind === "sober" ? addDays(req.valid.today, 1) : req.valid.today;
      const end = contest.until ?? (contest.days ? addDays(start, contest.days - 1) : null);
      if (end && end < start) throw new AppError(409, "contests.over");
      Object.assign(contest, { state: "active", start, end });
    }
    await contest.save();
  });
  await answer(req, res);
};

// Declines the invitation, withdraws it (its creator, while nobody has accepted), or gives up.
export const quitContest = async (req, res) => {
  await withContest(req, async () => {
    const { contest } = await contestOf(req, ["invited", "accepted"]);
    await leaveContest(contest, req.userId);
  });
  await answer(req, res);
};
