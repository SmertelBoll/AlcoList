import { api, register, startServer, stopServer } from "./helpers.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

let app;
let http;
let token;
let userId;
let n = 0;

before(async () => {
  app = await startServer();
  http = api(app);
});
after(stopServer);
beforeEach(async () => {
  n += 1;
  const body = await register(app, `sync${n}@gmail.com`);
  token = body.accessToken;
  userId = body.user.id;
});

const entry = (patch = {}) => ({
  drinkId: "beer",
  level: 3,
  volume: 500,
  abv: 5,
  price: 9000,
  currency: "UAH",
  date: "2026-09-24",
  note: "",
  clientCreatedAt: "2026-09-24T19:00:00.000Z",
  ...patch,
});
const upsert = (collection, id, data) => ({ collection, id, op: "upsert", data });
const push = (changes, epoch = 0, as = token) => http.post("/sync/push", { epoch, changes }, as);
const pull = async (since = 0, epoch = 0, as = token) => (await http.get(`/sync/pull?since=${since}&epoch=${epoch}`, as)).body;

describe("sync", () => {
  it("stores drinks, entries and day notes and gives them back in order", async () => {
    const res = await push([
      upsert("drinks", `d${n}`, { name: "Mead", iconKind: "emoji", icon: "🍯" }),
      upsert("entries", `e${n}`, entry({ drinkId: `d${n}` })),
      upsert("dayNotes", `note-${userId}-2026-09-24`, { date: "2026-09-24", text: "Birthday" }),
    ]);
    assert.deepEqual(res.body.results.map((r) => r.status), ["applied", "applied", "applied"]);

    const changes = await pull();
    assert.deepEqual(changes.changes.map((c) => c.collection), ["drinks", "entries", "dayNotes"]);
    assert.equal(changes.changes[1].data.price, 9000);
    assert.equal(changes.changes[1].data.userId, undefined);
    assert.equal((await pull(changes.cursor)).changes.length, 0);
  });

  it("keeps a day's \"didn't drink\" when an older app saves only its note", async () => {
    const id = `sober-${n}`;
    const day = (data) => push([upsert("dayNotes", id, { date: "2026-09-25", ...data })]);
    const saved = async () => (await pull()).changes.find((change) => change.id === id).data;
    await day({ text: "", sober: true });
    assert.equal((await saved()).sober, true);
    await day({ text: "Tea" });
    assert.deepEqual([(await saved()).sober, (await saved()).text], [true, "Tea"]);
    await day({ text: "Tea", sober: false });
    assert.equal((await saved()).sober, false);
  });

  it("rejects bad records without stopping the rest", async () => {
    const res = await push([
      upsert("entries", `a${n}`, entry({ volume: 0 })),
      upsert("entries", `b${n}`, entry({ level: 4 })),
      upsert("entries", `c${n}`, entry({ abv: 101 })),
      upsert("entries", `f${n}`, entry({ date: "24.09.2026" })),
      upsert("drinks", `g${n}`, { name: "X", iconKind: "photo", photoId: null }),
      upsert("entries", `ok${n}`, entry({ abv: null, price: 0 })),
    ]);
    assert.deepEqual(res.body.results.map((r) => r.status), ["rejected", "rejected", "rejected", "rejected", "rejected", "applied"]);
  });

  it("repeating a batch changes nothing, and a deleted record stays deleted", async () => {
    const change = upsert("entries", `e${n}`, entry());
    await push([change]);
    await push([change]);
    assert.equal((await http.get("/entries", token)).body.items.length, 1);

    await push([{ collection: "entries", id: `e${n}`, op: "delete" }]);
    const late = await push([change]);
    assert.equal(late.body.results[0].code, "sync.deleted");
    assert.equal((await pull()).changes.at(-1).deleted, true);
  });

  it("keeps users apart", async () => {
    await push([upsert("entries", `e${n}`, entry())]);
    const other = await register(app, `other${n}@gmail.com`);
    const stolen = await push([upsert("entries", `e${n}`, entry({ volume: 1 }))], 0, other.accessToken);
    assert.equal(stolen.body.results[0].code, "sync.forbidden");
    assert.equal((await http.get(`/entries/e${n}`, other.accessToken)).status, 404);
    assert.equal((await pull(0, 0, other.accessToken)).changes.length, 0);
  });

  it("deleting all data empties the account and resets other devices", async () => {
    await push([upsert("entries", `e${n}`, entry())]);
    const res = await http.del("/data/all", token);
    assert.equal(res.body.user.dataEpoch, 1);
    assert.equal((await pull()).reset, true);
    assert.equal((await pull(0, 1)).changes.length, 0);
    assert.equal((await push([upsert("entries", `z${n}`, entry())])).body.code, "sync.reset");
  });
});
