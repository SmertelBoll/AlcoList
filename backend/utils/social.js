import UserModel from "../models/user.js";
import { BlockModel, ContestModel, FriendshipModel, TogetherModel } from "../models/social.js";
import { settleContests, utcToday } from "./contests.js";

const FINISHED_SHOWN = 20;

export const pairId = (a, b) => [String(a), String(b)].sort().join(":");

export const areFriends = (a, b) => FriendshipModel.exists({ _id: pairId(a, b), status: "accepted" });

export const toPerson = ({ _id, name, avatar, handle }) => ({ id: String(_id), name, avatar, handle: handle ?? "" });

const other = (users, me) => String(users.find((id) => String(id) !== me));

// Everything the social screens show, in one answer: each change returns it too, so the app never puts pieces together.
export const socialOf = async (userId) => {
  const me = String(userId);
  const mine = (status) => ({ members: { $elemMatch: { userId, status } } });
  // An invitation nobody took in time.
  await ContestModel.updateMany({ "members.userId": userId, state: "pending", until: { $ne: null, $lt: utcToday(Date.now() - 12 * 3600_000) } }, { $set: { state: "cancelled" } });

  const [friendships, blocks, together, open, finished, wins] = await Promise.all([
    FriendshipModel.find({ users: userId }).sort({ createdAt: 1 }).lean(),
    BlockModel.find({ userId }).lean(),
    TogetherModel.find({ users: userId }).lean(),
    ContestModel.find({ ...mine({ $in: ["invited", "accepted"] }), state: { $in: ["pending", "active"] } }).sort({ createdAt: -1 }).lean(),
    ContestModel.find({ ...mine("accepted"), state: "finished" }).sort({ finishedAt: -1 }).limit(FINISHED_SHOWN).lean(),
    ContestModel.countDocuments({ winners: userId }),
  ]);
  const settled = await settleContests(open);
  const justWon = settled.filter(({ state, winners }) => state === "finished" && winners.some((id) => String(id) === me)).length;
  const contests = [...settled, ...finished];

  const ids = new Set([
    ...friendships.map(({ users }) => other(users, me)),
    ...blocks.map(({ blockedId }) => String(blockedId)),
    ...together.map(({ users }) => other(users, me)),
    ...contests.flatMap(({ members }) => members.map((member) => String(member.userId))),
  ]);
  ids.add(me);
  const people = await UserModel.find({ _id: { $in: [...ids] } }).select("name avatar handle").lean();

  const side = (record) => (record.status === "accepted" ? "accepted" : String(record.requestedBy) === me ? "sent" : "received");
  return {
    people: Object.fromEntries(people.map((person) => [String(person._id), toPerson(person)])),
    friends: friendships.map((friendship) => ({ userId: other(friendship.users, me), status: side(friendship) })),
    blocked: blocks.map(({ blockedId }) => String(blockedId)),
    together: together.map((record) => ({ userId: other(record.users, me), date: record.date, status: side(record) })),
    contests: contests.map((contest) => toContest(contest)),
    wins: wins + justWon,
  };
};

const toContest = ({ _id, kind, creatorId, members, until, days, stake, state, deciding, start, end, results, winners }) => ({
  id: String(_id),
  kind,
  creatorId: String(creatorId),
  members: members
    .filter(({ status }) => status === "invited" || status === "accepted")
    .map(({ userId, status }) => {
      const result = results?.find((item) => String(item.userId) === String(userId));
      return { userId: String(userId), status, score: result?.score ?? 0, unknown: result?.unknown ?? 0, out: result?.out ?? null };
    }),
  until,
  days,
  stake,
  state: deciding ? "deciding" : state,
  start,
  end,
  winners: winners.map(String),
});

// What goes with a person's records. Finished contests stay for the others, with the results they ended on.
export const deleteSocialData = async (userId, { keepAccount }) => {
  await TogetherModel.deleteMany({ users: userId });
  if (keepAccount) return;
  await Promise.all([
    FriendshipModel.deleteMany({ users: userId }),
    BlockModel.deleteMany({ $or: [{ userId }, { blockedId: userId }] }),
  ]);
  const open = await ContestModel.find({ "members.userId": userId, state: { $in: ["pending", "active"] } });
  await Promise.all(open.map((contest) => leaveContest(contest, userId)));
};

// With fewer than two left there is nothing to compete for; without its creator an unanswered invitation is withdrawn.
export const leaveContest = async (contest, userId) => {
  const member = contest.members.find((item) => String(item.userId) === String(userId));
  member.status = member.status === "invited" ? "declined" : "left";
  const count = (...statuses) => contest.members.filter(({ status }) => statuses.includes(status)).length;
  const alive = contest.state === "active" ? count("accepted") >= 2 : member.status !== "left" && count("invited") > 0;
  if (!alive) contest.state = "cancelled";
  await contest.save();
};
