/* global fetch */
/**
 * Multi-farm tests: the migration of an existing single-farm database, sign-up
 * into new or existing farms, and — most importantly — that one farm can never
 * see or change another farm's data.
 *
 * Needs a throwaway MongoDB (the whole database is dropped first):
 *   MONGODB_URI=mongodb://127.0.0.1:27017/rf_multifarm_test npm test
 * GitHub Actions runs this against a MongoDB service container
 * (.github/workflows/test.yml).
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/rf_multifarm_test";
process.env.JWT_ACCESS_SECRET ||= "test-access-secret-multifarm";
process.env.JWT_REFRESH_SECRET ||= "test-refresh-secret-multifarm";

if (!/test/i.test(process.env.MONGODB_URI)) {
  throw new Error(
    "Refusing to run: MONGODB_URI must point at a database with 'test' in its name (it gets dropped).",
  );
}

let mongoose;
let server;
let base;
let migration;
let farmA; // the original farm, created by the migration
const legacy = {}; // ids of the pre-farm records

let tenant; // config/tenantContext.js
let GoatModel;
let FarmModel;
let CounterModel;
let getNextSequence;

const PASSWORD = "Password123";

async function api(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* empty body */
  }
  return { status: res.status, body: json };
}

async function login(email, password = PASSWORD) {
  const res = await api("POST", "/auth/login", { body: { email, password } });
  assert.equal(res.status, 200, `login ${email}: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

async function register(body) {
  return api("POST", "/auth/register", {
    body: { firstName: "Test", lastName: "Person", password: PASSWORD, ...body },
  });
}

before(async () => {
  mongoose = (await import("mongoose")).default;
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.db.dropDatabase();

  // ---- A database as it is today: one farm, no farmId anywhere. ----
  // Written with the raw driver, before any model is loaded.
  const bcrypt = (await import("bcryptjs")).default;
  const { ObjectId } = mongoose.Types;
  const db = mongoose.connection.db;
  const hash = await bcrypt.hash(PASSWORD, 4);
  const now = new Date();
  const user = (fields) => ({
    _id: new ObjectId(),
    lastName: "",
    phone: "",
    passwordHash: hash,
    permissions: [],
    deniedPermissions: [],
    emailVerified: true,
    isActive: true,
    isDeleted: false,
    language: "en",
    createdAt: now,
    updatedAt: now,
    ...fields,
  });
  const ownerA = user({ firstName: "Asha", email: "owner-a@test.local", role: "owner" });
  const clientA = user({ firstName: "Ravi", email: "client-a@test.local", role: "client" });
  await db.collection("users").insertMany([ownerA, clientA]);
  legacy.ownerA = ownerA._id;

  const goat = (n) => ({
    _id: new ObjectId(),
    goatId: `G-000${n}`,
    qrToken: `legacy-qr-${n}`,
    gender: "female",
    ownership: { type: "farm", clientUserId: null },
    status: "active",
    healthStatus: "healthy",
    weightHistory: [],
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  });
  const g1 = goat(1);
  const g2 = goat(2);
  await db.collection("goats").insertMany([g1, g2]);
  legacy.goat1 = g1._id;
  legacy.qr1 = g1.qrToken;
  await db.collection("counters").insertOne({ _id: "goat", seq: 2 });
  // The old global unique index, as the live database has it.
  await db
    .collection("goats")
    .createIndex({ goatId: 1 }, { unique: true, name: "goatId_1" });

  // ---- Now load the app and migrate. ----
  tenant = await import("../src/config/tenantContext.js");
  ({ GoatModel } = await import("../src/modules/goat/goat.model.js"));
  ({ FarmModel } = await import("../src/modules/farm/farm.model.js"));
  ({ CounterModel, getNextSequence } = await import(
    "../src/modules/common/counter.model.js"
  ));
  const { ensureFarms } = await import("../src/modules/farm/farm.migration.js");
  migration = await ensureFarms();
  farmA = await FarmModel.findById(migration.farmId).lean();

  const app = (await import("../src/app.js")).default;
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

// ------------------------------------------------------------------ migration

test("migration puts every existing record into one new farm", async () => {
  assert.equal(migration.migrated, true);
  assert.ok(farmA, "first farm created");
  assert.equal(farmA.name, "Rashtrafarm");
  assert.equal(String(farmA.ownerUserId), String(legacy.ownerA));
  assert.match(farmA.joinCode, /^[A-Z0-9]{6}$/);

  const db = mongoose.connection.db;
  for (const coll of ["users", "goats"]) {
    const without = await db.collection(coll).countDocuments({ farmId: { $exists: false } });
    assert.equal(without, 0, `${coll} all have a farm`);
    const inA = await db.collection(coll).countDocuments({ farmId: farmA._id });
    assert.ok(inA >= 2, `${coll} moved into the first farm`);
  }
});

test("migration keeps a backup copy of the old data", async () => {
  const db = mongoose.connection.db;
  assert.equal(await db.collection("premultifarm_backup_goats").countDocuments(), 2);
  assert.equal(await db.collection("premultifarm_backup_users").countDocuments(), 2);
});

test("migration copies the goat counter and replaces the global unique index", async () => {
  // The old counter stays, so going back to the old code keeps numbering.
  const legacy = await CounterModel.findById("goat").lean();
  assert.equal(legacy.seq, 2);
  const counter = await CounterModel.findById(`${farmA._id}:goat`).lean();
  assert.equal(counter.seq, 2);

  const indexes = await GoatModel.collection.indexes();
  const old = indexes.find((ix) => ix.name === "goatId_1");
  assert.ok(!old || !old.unique, "global unique goatId index is gone");
  assert.ok(
    indexes.some((ix) => ix.unique && ix.key.farmId === 1 && ix.key.goatId === 1),
    "per-farm unique goatId index exists",
  );
});

test("migration is safe to run again", async () => {
  const { ensureFarms } = await import("../src/modules/farm/farm.migration.js");
  const again = await ensureFarms();
  assert.equal(again.migrated, false);
  assert.equal(again.farmId, String(farmA._id));
  assert.equal(await FarmModel.countDocuments(), 1);
});

// --------------------------------------------------------------------- farms

const state = {};

test("existing owner still logs in and sees their farm and join code", async () => {
  const data = await login("owner-a@test.local");
  assert.equal(data.user.role, "owner");
  assert.equal(data.farm.name, "Rashtrafarm");
  assert.equal(data.farm.joinCode, farmA.joinCode);
  state.ownerA = data.accessToken;
});

test("sign-up with a farm name creates a new farm with you as owner", async () => {
  const res = await register({ email: "owner-b@test.local", farmName: "Green Valley Goats" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const { user, farm, accessToken } = res.body.data;
  assert.equal(user.role, "owner");
  assert.equal(farm.name, "Green Valley Goats");
  assert.match(farm.joinCode, /^[A-Z0-9]{6}$/);
  assert.notEqual(farm.id, String(farmA._id));
  assert.equal(user.farmId, farm.id);
  state.ownerB = accessToken;
  state.farmB = farm;

  const stored = await FarmModel.findById(farm.id).lean();
  assert.equal(String(stored.ownerUserId), user.id);
});

test("each farm numbers its goats from 1", async () => {
  const b = await api("POST", "/goats", {
    token: state.ownerB,
    body: { name: "Bella", gender: "female" },
  });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  assert.equal(b.body.data.goatId, "G-0001");
  state.goatB = b.body.data;

  const a = await api("POST", "/goats", {
    token: state.ownerA,
    body: { name: "Moti", gender: "male" },
  });
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(a.body.data.goatId, "G-0003", "farm A continues its own numbering");
});

test("each farm lists only its own goats", async () => {
  const a = await api("GET", "/goats", { token: state.ownerA });
  assert.equal(a.status, 200);
  assert.equal(a.body.meta.total, 3);
  assert.ok(a.body.data.every((g) => g.id !== state.goatB.id));

  const b = await api("GET", "/goats", { token: state.ownerB });
  assert.equal(b.status, 200);
  assert.equal(b.body.meta.total, 1);
  assert.equal(b.body.data[0].id, state.goatB.id);

  const stats = await api("GET", "/goats/stats", { token: state.ownerB });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.data.total, 1);
});

test("a farm can't open, edit, scan or delete another farm's goat", async () => {
  const id = String(legacy.goat1);
  const get = await api("GET", `/goats/${id}`, { token: state.ownerB });
  assert.equal(get.status, 404);

  const patch = await api("PATCH", `/goats/${id}`, {
    token: state.ownerB,
    body: { name: "Stolen" },
  });
  assert.equal(patch.status, 404);

  const scan = await api("GET", `/goats/scan/${legacy.qr1}`, { token: state.ownerB });
  assert.equal(scan.status, 404);

  const del = await api("DELETE", `/goats/${id}`, { token: state.ownerB });
  assert.equal(del.status, 404);

  // Still intact for its own farm.
  const own = await api("GET", `/goats/${id}`, { token: state.ownerA });
  assert.equal(own.status, 200);
  assert.notEqual(own.body.data.name, "Stolen");
});

test("a farm sees only its own people", async () => {
  const b = await api("GET", "/users", { token: state.ownerB });
  assert.equal(b.status, 200, JSON.stringify(b.body));
  const emailsB = b.body.data.map((u) => u.email);
  assert.deepEqual(emailsB, ["owner-b@test.local"]);

  const a = await api("GET", "/users", { token: state.ownerA });
  const emailsA = a.body.data.map((u) => u.email);
  assert.ok(!emailsA.includes("owner-b@test.local"));

  const cross = await api("GET", `/users/${legacy.ownerA}`, { token: state.ownerB });
  assert.equal(cross.status, 404);
});

test("sign-up with a join code joins that farm as a client", async () => {
  const res = await register({ email: "client-b@test.local", joinCode: state.farmB.joinCode.toLowerCase() });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const { user, farm, accessToken } = res.body.data;
  assert.equal(user.role, "client");
  assert.equal(farm.id, state.farmB.id);
  assert.equal(farm.joinCode, undefined, "clients don't get the join code");
  state.clientB = accessToken;

  const goats = await api("GET", "/goats", { token: state.clientB });
  assert.equal(goats.status, 200);
  assert.ok(goats.body.data.every((g) => g.id !== String(legacy.goat1)));
});

test("sign-up rejects a wrong join code, and both choices at once", async () => {
  const wrong = await register({ email: "nobody@test.local", joinCode: "ZZZZZZ" });
  assert.equal(wrong.status, 404);

  const both = await register({
    email: "both@test.local",
    farmName: "Two Ways",
    joinCode: state.farmB.joinCode,
  });
  assert.equal(both.status, 400);
  assert.equal(await FarmModel.countDocuments({ name: "Two Ways" }), 0);
});

test("sign-up can't pick its own role", async () => {
  const res = await register({
    email: "sneaky@test.local",
    joinCode: state.farmB.joinCode,
    role: "owner",
  });
  assert.ok(res.status === 400 || res.body?.data?.user?.role === "client");
});

test("an email can only be used once, across all farms", async () => {
  const res = await register({ email: "owner-a@test.local", farmName: "Copy Farm" });
  assert.equal(res.status, 409);
  assert.equal(await FarmModel.countDocuments({ name: "Copy Farm" }), 0);
});

test("older app versions (no choice sent) still join the original farm", async () => {
  const res = await register({ email: "old-app@test.local" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.user.role, "client");
  assert.equal(res.body.data.farm.id, String(farmA._id));
});

test("the old fixed code 123456 can't verify an email any more", async () => {
  const res = await api("POST", "/auth/verify-email", {
    body: { token: "123456", email: "old-app@test.local" },
  });
  assert.equal(res.status, 400, JSON.stringify(res.body));
});

test("farm settings: only owners rename or reissue the join code", async () => {
  const asClient = await api("PATCH", "/farms/me", {
    token: state.clientB,
    body: { name: "Hacked" },
  });
  assert.equal(asClient.status, 403);

  const renamed = await api("PATCH", "/farms/me", {
    token: state.ownerB,
    body: { name: "Green Valley Farm" },
  });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.data.name, "Green Valley Farm");

  const oldCode = state.farmB.joinCode;
  const reissued = await api("POST", "/farms/me/join-code", { token: state.ownerB });
  assert.equal(reissued.status, 200);
  assert.notEqual(reissued.body.data.joinCode, oldCode);

  const withOld = await register({ email: "late@test.local", joinCode: oldCode });
  assert.equal(withOld.status, 404);

  const me = await api("GET", "/farms/me", { token: state.clientB });
  assert.equal(me.status, 200);
  assert.equal(me.body.data.name, "Green Valley Farm");
  assert.equal(me.body.data.joinCode, undefined);
});

test("every list and report works for a brand-new farm (no server errors)", async () => {
  const paths = [
    "/users/me", "/users", "/activity-logs", "/goats", "/goats/stats", "/tasks",
    "/tasks/stats", "/health/records", "/health/schedule", "/health/alerts",
    "/health/stats", "/inventory/items", "/inventory/alerts", "/inventory/stats",
    "/staff", "/staff/stats", "/clients", "/billing/packages", "/billing/invoices",
    "/billing/stats", "/finance/transactions", "/finance/pnl", "/finance/stats",
    "/sales/buyers", "/sales", "/sales/stats", "/notifications",
    "/notifications/unread-count", "/documents", "/reports/overview",
    "/reports/farm", "/reports/financial", "/reports/operational", "/farms/me",
  ];
  for (const path of paths) {
    for (const [who, token] of [["new farm", state.ownerB], ["old farm", state.ownerA]]) {
      const res = await api("GET", path, { token });
      assert.ok(res.status < 500, `${who} GET ${path} -> ${res.status} ${JSON.stringify(res.body)}`);
    }
  }
});

// ------------------------------------------------------------ the guard itself

test("database calls with no farm context fail instead of leaking", async () => {
  await assert.rejects(() => GoatModel.find({}).exec(), /No farm context/);
  await assert.rejects(() => GoatModel.countDocuments({}).exec(), /No farm context/);
});

test("the guard blocks explicit cross-farm queries and writes", async () => {
  const farmBId = state.farmB.id;
  await tenant.runWithFarm(farmBId, async () => {
    await assert.rejects(
      () => GoatModel.find({ farmId: farmA._id }).exec(),
      /Cross-farm query blocked/,
    );
    await assert.rejects(
      () =>
        GoatModel.create({
          goatId: "G-9999",
          qrToken: "cross-farm",
          gender: "male",
          farmId: farmA._id,
        }),
      /Cross-farm write blocked/,
    );

    // Updates can't move a record to another farm.
    await GoatModel.updateOne({ _id: state.goatB.id }, { $set: { farmId: farmA._id, notes: "x" } });
    const still = await GoatModel.findById(state.goatB.id).lean();
    assert.equal(String(still.farmId), farmBId);

    // Aggregations are narrowed too.
    const rows = await GoatModel.aggregate([{ $group: { _id: null, n: { $sum: 1 } } }]);
    assert.equal(rows[0].n, 1);
  });
});

test("numbering sequences are separate per farm", async () => {
  const b = await tenant.runWithFarm(state.farmB.id, () => getNextSequence("invoice"));
  const a = await tenant.runWithFarm(farmA._id, () => getNextSequence("invoice"));
  assert.equal(b, 1);
  assert.equal(a, 1);
  await assert.rejects(() => getNextSequence("invoice"), /No farm context/);
});
