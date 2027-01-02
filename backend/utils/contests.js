import EntryModel from "../models/entry.js";
import { ContestModel } from "../models/social.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Usual strength of the built-in drinks (frontend/src/constants/drinks.ts), for entries saved without one.
const USUAL_ABV = {
  beer: 5, darkBeer: 5, cocktail: 12, cider: 5, revo: 8.5, liqueur: 25, redWine: 13, whiteWine: 12, champagne: 12, tequila: 38,
  vodka: 40, cognac: 40, whiskey: 40, rum: 40, moonshine: 45, absinthe: 70, gin: 40, sambuca: 40,
};

const toMs = (date) => Date.parse(`${date}T00:00:00Z`);
export const addDays = (date, days) => new Date(toMs(date) + days * DAY_MS).toISOString().slice(0, 10);
const daysFrom = (start, end) => Math.round((toMs(end) - toMs(start)) / DAY_MS);
export const utcToday = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

// A day is over for everyone, and the drinks entered offline have had a day to arrive.
const isSettled = (date, now) => now >= toMs(date) + 2 * DAY_MS;

export const isStreak = (kind) => kind === "sober" || kind === "drinking";

// most / least: millilitres of pure alcohol. sober / drinking: days held from the start; `out` is the day it broke on.
// `unknown`: entries whose strength nobody knows, left out of the count.
export const scoreOf = ({ kind, start, end }, entries, now = Date.now()) => {
  const today = utcToday(now);
  const last = end && end < today ? end : today;
  const inside = entries.filter((entry) => entry.date >= start && (!end || entry.date <= end));

  if (!isStreak(kind)) {
    let score = 0;
    let unknown = 0;
    for (const { volume, abv, drinkId } of inside) {
      const strength = abv ?? USUAL_ABV[drinkId];
      if (strength === undefined) unknown += 1;
      else score += (volume * strength) / 100;
    }
    return { score: Math.round(score * 10) / 10, unknown, out: null };
  }

  const dates = new Set(inside.map((entry) => entry.date));
  if (kind === "sober") {
    const out = [...dates].sort()[0] ?? null;
    return { score: Math.max(0, out ? daysFrom(start, out) : daysFrom(start, last) + 1), unknown: 0, out };
  }
  // Where the evening is still going on, its day isn't missed yet.
  const open = utcToday(now - DAY_MS / 2);
  let score = 0;
  for (let date = start; !end || date <= end; date = addDays(date, 1)) {
    if (dates.has(date)) score += 1;
    else return { score, unknown: 0, out: date < open ? date : null };
  }
  return { score, unknown: 0, out: null };
};

// The day a contest ends on; null while an endless one goes on. An endless one is decided when one is left.
const lastDay = (contest, scores) => {
  if (contest.end) return contest.end;
  const outs = scores.map(({ out }) => out).filter(Boolean).sort();
  return outs.length >= scores.length - 1 ? outs[scores.length - 2] : null;
};

// Nobody wins when all are equal.
export const winnersOf = (kind, scores) => {
  const best = (kind === "least" ? Math.min : Math.max)(...scores.map(({ score }) => score));
  const winners = scores.filter(({ score }) => score === best);
  return winners.length === scores.length ? [] : winners.map(({ userId }) => userId);
};

const activeMembers = (contest) => contest.members.filter(({ status }) => status === "accepted");

// Current scores of the contests that are on; the ones whose time is over are closed here. Nothing has to run exactly on
// time, which a sleeping free server couldn't promise.
export const settleContests = async (contests, now = Date.now()) => {
  const running = contests.filter(({ state }) => state === "active");
  if (!running.length) return contests;
  const entries = await EntryModel.find({
    userId: { $in: running.flatMap((contest) => activeMembers(contest).map(({ userId }) => userId)) },
    date: { $gte: running.map(({ start }) => start).sort()[0] },
    deletedAt: null,
  })
    .select("userId date volume abv drinkId")
    .lean();
  const byUser = Map.groupBy(entries, ({ userId }) => String(userId));

  return Promise.all(
    contests.map(async (contest) => {
      if (contest.state !== "active") return contest;
      const scored = (range) => activeMembers(contest).map(({ userId }) => ({ userId, ...scoreOf(range, byUser.get(String(userId)) ?? [], now) }));
      let results = scored(contest);
      const end = lastDay(contest, results);
      if (!end || !isSettled(end, now)) return { ...contest, results, deciding: Boolean(end && end < utcToday(now)) };
      results = scored({ ...contest, end });
      const update = { state: "finished", end, results, winners: winnersOf(contest.kind, results), finishedAt: new Date(now) };
      await ContestModel.updateOne({ _id: contest._id, state: "active" }, { $set: update });
      return { ...contest, ...update };
    })
  );
};
