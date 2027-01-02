import { api, register, startServer, stopServer } from "./helpers.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

let app;
let http;
let n = 0;
let ann;
let bob;
let contests;
let models;

const today = new Date().toISOString().slice(0, 10);

before(async () => {
  app = await startServer();
  http = api(app);
  contests = await import("../utils/contests.js");
  models = await import("../models/social.js");
});
after(stopServer);

const person = async (name) => {
  const { accessToken, user } = await register(app, `${name}${n}@gmail.com`);
  return { token: accessToken, id: user.id, handle: user.handle };
};
beforeEach(async () => {
  n += 1;
  ann = await person("ann");
  bob = await person("bob");
});

const befriend = async (a, b) => {
  assert.equal((await http.post("/friends", { handle: b.handle }, a.token)).status, 200);
  const res = await http.post(`/friends/${a.id}/accept`, {}, b.token);
  assert.equal(res.body.friends.find(({ userId }) => userId === a.id).status, "accepted");
};
const social = async (who) => (await http.get("/social", who.token)).body;
const drink = (who, patch = {}) =>
  http.put(`/entries/${new mongoose.Types.ObjectId()}`, { drinkId: "beer", level: 3, volume: 500, abv: 5, price: 9000, currency: "UAH", date: today, note: "secret", clientCreatedAt: new Date(), ...patch }, who.token);

describe("handles", () => {
  it("are given to everyone, and capitals become small letters", async () => {
    assert.match(ann.handle, /^[a-z]+_\d+$/);
    const res = await http.put("/me/handle", { handle: ` @Ann_The${n} ` }, ann.token);
    assert.equal(res.body.user.handle, `ann_the${n}`);
    assert.equal((await http.get(`/people/ANN_THE${n}`, bob.token)).body.person.id, ann.id);
  });

  it("refuse what isn't a handle or is taken", async () => {
    for (const handle of ["abcd", "a".repeat(21), "юзер12", "with space", "dot.dot"]) {
      assert.equal((await http.put("/me/handle", { handle }, ann.token)).status, 400, handle);
    }
    for (const handle of [bob.handle, "admin"]) assert.equal((await http.put("/me/handle", { handle }, ann.token)).body.code, "handle.taken");
  });

  it("keep the old one for its owner for two weeks", async () => {
    const old = ann.handle;
    await http.put("/me/handle", { handle: `first_${n}` }, ann.token);
    assert.equal((await http.get(`/people/${old}`, bob.token)).body.code, "friends.notFound");
    assert.equal((await http.put("/me/handle", { handle: old }, bob.token)).body.code, "handle.taken");

    await http.put("/me/handle", { handle: `second_${n}` }, ann.token);
    assert.equal((await http.put("/me/handle", { handle: `third_${n}` }, ann.token)).body.code, "handle.tooOften");
    // Going back is always possible.
    const back = await http.put("/me/handle", { handle: old }, ann.token);
    assert.equal(back.body.handle, old);
    assert.deepEqual(back.body.kept.map(({ handle }) => handle).sort(), [`first_${n}`, `second_${n}`]);
    assert.equal(back.body.changesLeft, 0);

    await models.HandleModel.updateOne({ _id: `first_${n}` }, { $set: { until: new Date(Date.now() - 1000) } });
    assert.equal((await http.put("/me/handle", { handle: `first_${n}` }, bob.token)).status, 200);
  });

  it("go to one of two who want it at once", async () => {
    const results = await Promise.all([ann, bob].map(({ token }) => http.put("/me/handle", { handle: `both_${n}` }, token)));
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  });
});

describe("friends", () => {
  it("need the other one's agreement", async () => {
    await http.post("/friends", { handle: bob.handle }, ann.token);
    assert.equal((await social(ann)).friends[0].status, "sent");
    assert.equal((await social(bob)).friends[0].status, "received");
    // The one who asked can't accept for the other.
    assert.equal((await http.post(`/friends/${bob.id}/accept`, {}, ann.token)).status, 404);
    assert.equal((await http.get(`/friends/${bob.id}/calendar`, ann.token)).body.code, "friends.notFriends");
    await http.post("/friends", { handle: ann.handle }, bob.token);
    assert.equal((await social(ann)).friends[0].status, "accepted");
    assert.equal((await http.post("/friends", { handle: ann.handle }, ann.token)).body.code, "friends.self");
  });

  it("see the calendar without notes and money, and only while it's shared", async () => {
    await befriend(ann, bob);
    await drink(bob);
    await http.put(`/dayNotes/note-${bob.id}`, { date: today, text: "my secret", sober: true }, bob.token);
    const res = await http.get(`/friends/${bob.id}/calendar`, ann.token);
    assert.equal(res.body.entries.length, 1);
    assert.deepEqual(res.body.soberDays, [today]);
    assert.doesNotMatch(JSON.stringify(res.body), /secret|price|currency|9000|note/);

    await http.patch("/me", { settings: { shareWithFriends: false } }, bob.token);
    assert.equal((await http.get(`/friends/${bob.id}/calendar`, ann.token)).body.code, "friends.private");
    await http.patch("/me", { settings: { shareWithFriends: true } }, bob.token);
    await http.del(`/friends/${ann.id}`, bob.token);
    assert.equal((await http.get(`/friends/${bob.id}/calendar`, ann.token)).status, 403);
  });

  it("who are blocked find nobody", async () => {
    await befriend(ann, bob);
    const res = await http.post("/blocks", { userId: bob.id }, ann.token);
    assert.deepEqual([res.body.friends, res.body.blocked], [[], [bob.id]]);
    assert.equal((await http.get(`/people/${ann.handle}`, bob.token)).body.code, "friends.notFound");
    assert.equal((await http.post("/friends", { handle: ann.handle }, bob.token)).status, 404);
    await http.del(`/blocks/${bob.id}`, ann.token);
    assert.equal((await http.get(`/people/${ann.handle}`, bob.token)).status, 200);
  });

  it("mark days drunk together", async () => {
    assert.equal((await http.post("/together", { userId: bob.id, date: today }, ann.token)).status, 403);
    await befriend(ann, bob);
    await http.post("/together", { userId: bob.id, date: today }, ann.token);
    assert.deepEqual((await social(bob)).together, [{ userId: ann.id, date: today, status: "received" }]);
    await http.post("/together", { userId: bob.id, date: today }, ann.token);
    assert.equal((await social(ann)).together[0].status, "sent");
    await http.post("/together", { userId: ann.id, date: today }, bob.token);
    assert.equal((await social(ann)).together[0].status, "accepted");
    await http.del(`/together/${today}/${ann.id}`, bob.token);
    assert.equal((await social(ann)).together.length, 0);
  });
});

describe("contests", () => {
  const create = (patch = {}) => http.post("/contests", { kind: "most", friends: [bob.id], days: 7, today, ...patch }, ann.token);

  it("start when a friend accepts and count pure alcohol", async () => {
    assert.equal((await create()).body.code, "friends.notFriends");
    await befriend(ann, bob);
    const made = await create({ stake: "Pizza" });
    const { id, state, stake } = made.body.contests[0];
    assert.deepEqual([state, stake], ["pending", "Pizza"]);

    const { body } = await http.post(`/contests/${id}/accept`, { today }, bob.token);
    assert.deepEqual([body.contests[0].start, body.contests[0].end], [today, contests.addDays(today, 6)]);
    await drink(ann);
    // No strength given: the usual one of vodka; an own drink's isn't known.
    await drink(bob, { drinkId: "vodka", volume: 50, abv: null });
    await drink(bob, { drinkId: "own", abv: null });
    const members = Object.fromEntries((await social(ann)).contests[0].members.map((member) => [member.userId, member]));
    assert.deepEqual([members[ann.id].score, members[bob.id].score, members[bob.id].unknown], [25, 20, 1]);
  });

  it("close with a winner once late entries had a day to arrive", async () => {
    await befriend(ann, bob);
    const { id } = (await create({ kind: "least", until: today, days: null })).body.contests[0];
    await http.post(`/contests/${id}/accept`, { today }, bob.token);
    await drink(ann, { date: "2026-01-05" });
    await models.ContestModel.updateOne({ _id: id }, { $set: { start: "2026-01-01", end: "2026-01-07" } });
    const closed = await social(bob);
    assert.deepEqual([closed.contests[0].state, closed.contests[0].winners, closed.wins], ["finished", [bob.id], 1]);
    // Later entries don't change it.
    await drink(bob, { date: "2026-01-05", volume: 5000 });
    assert.deepEqual([(await social(bob)).contests[0].winners, (await social(bob)).wins], [[bob.id], 1]);
  });

  it("end when given up, declined or withdrawn", async () => {
    await befriend(ann, bob);
    const one = (await create()).body.contests[0].id;
    await http.del(`/contests/${one}`, bob.token);
    assert.equal((await social(ann)).contests.length, 0);
    const two = (await create()).body.contests[0].id;
    await http.post(`/contests/${two}/accept`, { today }, bob.token);
    await http.del(`/contests/${two}`, ann.token);
    assert.equal((await social(bob)).contests.length, 0);
    assert.equal((await http.post(`/contests/${two}/accept`, { today }, bob.token)).body.code, "contests.over");
  });

  it("need a length, except who lasts longer", async () => {
    await befriend(ann, bob);
    assert.equal((await create({ days: null })).status, 400);
    assert.equal((await create({ until: today })).status, 400);
    assert.equal((await create({ kind: "sober", days: null })).status, 200);
    assert.equal((await create({ kind: "sober", days: null, until: today })).body.code, "contests.tooShort");
  });

  it("count days held", () => {
    const now = Date.parse("2026-03-10T12:00:00Z");
    const on = (...dates) => dates.map((date) => ({ date: `2026-03-${date}`, volume: 1, abv: 1 }));
    const range = { start: "2026-03-05", end: null };
    const score = (kind, entries, end = null) => contests.scoreOf({ kind, ...range, end }, entries, now);
    assert.deepEqual(score("sober", on("04")), { score: 6, unknown: 0, out: null });
    assert.deepEqual(score("sober", on("08", "07")), { score: 2, unknown: 0, out: "2026-03-07" });
    assert.deepEqual(score("drinking", on("05", "06", "07", "08", "09")), { score: 5, unknown: 0, out: null });
    assert.deepEqual(score("drinking", on("05", "07")), { score: 1, unknown: 0, out: "2026-03-06" });
    assert.deepEqual(score("drinking", on("05", "06"), "2026-03-06"), { score: 2, unknown: 0, out: null });
    assert.deepEqual(contests.winnersOf("most", [{ userId: 1, score: 2 }, { userId: 2, score: 2 }]), []);
  });

  it("without an end go on until one is left", async () => {
    await befriend(ann, bob);
    const { id } = (await create({ kind: "sober", days: null })).body.contests[0];
    await http.post(`/contests/${id}/accept`, { today }, bob.token);
    await models.ContestModel.updateOne({ _id: id }, { $set: { start: "2026-01-01" } });
    assert.equal((await social(ann)).contests[0].state, "active");
    await drink(ann, { date: "2026-01-10" });
    const { state, end, winners, members } = (await social(ann)).contests[0];
    assert.deepEqual([state, end, winners], ["finished", "2026-01-10", [bob.id]]);
    assert.deepEqual(members.map(({ score }) => score).sort(), [10, 9]);
  });
});

it("a deleted account leaves nothing behind", async () => {
  await befriend(ann, bob);
  await http.post("/together", { userId: bob.id, date: today }, ann.token);
  await http.post("/contests", { kind: "most", friends: [bob.id], days: 7, today }, ann.token);
  await http.del("/me", ann.token);
  const { friends, together, contests: left, people } = await social(bob);
  assert.deepEqual([friends, together, left, Object.keys(people)], [[], [], [], [bob.id]]);
  assert.equal((await http.put("/me/handle", { handle: ann.handle }, bob.token)).status, 200);
});
