// Rules that must hold in the database itself, whatever the app does.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../scripts/migrate.mjs";

let db;
before(async () => { db = new PGlite(); await migrate(db); });
after(() => db.close());

/** Runs SQL the way the API would: as a role, with that user's identity. */
const as = (role, user, sql, args = []) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user ? { sub: user } : {})]);
  await tx.exec(`set local role ${role}`);
  return (await tx.query(sql, args)).rows;
});
const call = async (user, fn, ...args) => (await as("authenticated", user, `select public.${fn}(${args.map((_, i) => `$${i + 1}`)}) v`, args))[0].v;
const service = async (fn, ...args) => (await as("service_role", null, `select public.${fn}(${args.map((_, i) => `$${i + 1}`)}) v`, args))[0].v;
const own = async (sql, args) => (await db.query(sql, args)).rows;
const fails = (p, code) => assert.rejects(p, (e) => (assert.match(e.message, new RegExp(code)), true));

let n = 0;
async function person({ photo = true } = {}) {
  const name = `user_${++n}`;
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@x.test`]);
  await call(id, "create_profile", name, "1990-01-01", true);
  if (photo) {
    const pid = randomUUID();
    await service("service_add_photo", id, pid, `${id}/${pid}`, 1080, 1440, "data:");
    await db.query("update public.photos set status = 'approved' where id = $1", [pid]);
  }
  return { id, pub: (await own("select public_id from public.profiles where user_id = $1", [id]))[0].public_id, name };
}
async function moderator() {
  const m = await person({ photo: false });
  await db.query("update private.accounts set is_moderator = true where user_id = $1", [m.id]);
  return m;
}
const agg = async (p) => (await own("select * from public.rating_aggregates where user_id = $1", [p.id]))[0];

test("adults only, with terms accepted", async () => {
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, 'kid@x.test')", [id]);
  const almost = (await own("select (current_date - interval '18 years' + interval '1 day')::date::text d"))[0].d;
  const today18 = (await own("select (current_date - interval '18 years')::date::text d"))[0].d;
  await fails(call(id, "create_profile", "teen", almost, true), "underage");
  await fails(call(id, "create_profile", "adult", today18, false), "terms_required");
  await fails(call(id, "create_profile", "a b", today18, true), "bad_username");
  await call(id, "create_profile", "Adult", today18, true);
  assert.equal((await own("select username from public.profiles where user_id = $1", [id]))[0].username, "adult");
});

test("one rating per person, never yourself, only 1 to 10", async () => {
  const [a, b] = [await person(), await person()];
  await call(a.id, "rate_profile", b.pub, 7);
  await fails(call(a.id, "rate_profile", b.pub, 9), "already_rated");
  await fails(call(a.id, "rate_profile", a.pub, 10), "own_profile");
  for (const bad of [0, 11, -1, null]) await fails(call(b.id, "rate_profile", a.pub, bad), "bad_score");
  assert.equal((await agg(b)).total, 1);
  assert.equal((await agg(b)).sum, 7);
});

test("the score stays hidden until the minimum, then moves in batches", async () => {
  const t = await person();
  const raters = await Promise.all(Array.from({ length: 9 }, () => person({ photo: false })));
  const seen = [];
  for (const [i, r] of raters.entries()) seen.push((await call(r.id, "rate_profile", t.pub, i < 5 ? 6 : 10)).score);
  assert.deepEqual(seen.map((s) => (s === null ? null : Number(s))), [null, null, null, null, 6, 6, 6, 7.5, 7.5]);
  const me = await call(t.id, "get_me");
  assert.equal(me.total, 9);
  assert.equal(me.shown_total, 8);
  assert.deepEqual(me.dist, [0, 0, 0, 0, 0, 5, 0, 0, 0, 3]);
});

test("totals always match the ratings, including after accounts are deleted", async () => {
  const t = await person();
  const raters = await Promise.all(Array.from({ length: 8 }, () => person({ photo: false })));
  for (const [i, r] of raters.entries()) await call(r.id, "rate_profile", t.pub, i + 1);
  for (const r of raters.slice(0, 4)) await db.query("delete from auth.users where id = $1", [r.id]);
  const a = await agg(t);
  assert.equal(a.total, 4);
  assert.equal(a.sum, 5 + 6 + 7 + 8);
  assert.equal(a.shown_total, 0, "drops back under the minimum, so hides again");
  await db.query("delete from auth.users where id = $1", [t.id]);
  assert.equal((await own("select count(*)::int c from public.ratings where target_id = $1", [t.id]))[0].c, 0);
});

test("nobody can find out who rated them", async () => {
  const [a, b] = [await person(), await person()];
  await call(a.id, "rate_profile", b.pub, 3);
  assert.equal((await as("authenticated", b.id, "select * from public.ratings")).length, 0);
  assert.equal((await as("authenticated", a.id, "select * from public.ratings")).length, 1);
  const visible = JSON.stringify([await call(b.id, "get_me"), await call(b.id, "get_my_activity"), await service("service_get_profile", b.name, b.id)]);
  for (const secret of [a.id, a.pub, a.name]) assert.ok(!visible.includes(secret));
});

test("clients cannot write to any table or read other people's rows", async () => {
  const [a, b] = [await person(), await person()];
  const denied = "permission denied";
  await fails(as("authenticated", a.id, "insert into public.ratings values ($1, $2, 10)", [a.id, b.id]), denied);
  await fails(as("authenticated", a.id, "update public.profiles set status = 'active'"), denied);
  await fails(as("authenticated", a.id, "update public.photos set status = 'approved'"), denied);
  for (const t of ["rating_aggregates", "impressions", "reports", "referrals"]) await fails(as("authenticated", a.id, `select * from public.${t}`), denied);
  await fails(as("authenticated", a.id, "select * from private.accounts"), denied);
  await fails(as("authenticated", a.id, "select private.leaderboard('top')"), denied);
  assert.equal((await as("authenticated", a.id, "select * from public.profiles")).length, 1);
  assert.equal((await as("authenticated", a.id, "select * from public.photos")).length, 1);
});

test("signed-out callers get nothing, and server functions are server only", async () => {
  const a = await person();
  const tables = await own("select tablename from pg_tables where schemaname = 'public'");
  for (const { tablename } of tables) await fails(as("anon", null, `select * from public.${tablename}`), "permission denied");
  const fns = await own("select p.oid::regprocedure::text sig, proname, has_function_privilege('anon', p.oid, 'execute') anon, has_function_privilege('authenticated', p.oid, 'execute') auth from pg_proc p where pronamespace = 'public'::regnamespace");
  assert.ok(fns.length > 15);
  for (const f of fns) {
    assert.equal(f.anon, false, f.sig);
    assert.equal(f.auth, !f.proname.startsWith("service_"), f.sig);
  }
  await fails(as("authenticated", a.id, "select public.service_photo($1)", [randomUUID()]), "permission denied");
});

test("every table has row level security on", async () => {
  const off = await own("select relname from pg_class where relkind = 'r' and relnamespace in ('public'::regnamespace, 'private'::regnamespace) and not relrowsecurity");
  assert.deepEqual(off, []);
});

test("public profiles carry no private fields", async () => {
  const a = await person();
  const p = await service("service_get_profile", a.name);
  assert.deepEqual(Object.keys(p).sort(), ["bio", "id", "mine", "name", "photos", "rating", "username", "your_score"]);
  assert.ok(!JSON.stringify(p).includes(a.id));
  assert.equal(p.mine, false);
});

test("the deck skips you, people you've rated, skipped or reported, blocks, and unapproved photos", async () => {
  await db.exec("delete from auth.users");
  const [me, rated, skipped, blocked, blocker, hidden, link, fresh, reported] = await Promise.all(Array.from({ length: 9 }, () => person()));
  const none = await person({ photo: false });
  await service("service_add_photo", none.id, randomUUID(), "p", 1, 1, "x"); // still pending
  await call(me.id, "rate_profile", rated.pub, 5);
  await call(me.id, "skip_profile", skipped.pub);
  await call(me.id, "report_profile", reported.pub, "spam", "");
  await call(me.id, "block_profile", blocked.pub);
  await call(blocker.id, "block_profile", me.pub);
  await call(hidden.id, "update_profile", hidden.name, "", "", "hidden", true);
  await call(link.id, "update_profile", link.name, "", "", "link", true);
  const deck = await call(me.id, "get_deck", 12, []);
  assert.deepEqual(deck.map((d) => d.username), [fresh.name]);
  assert.deepEqual(await call(me.id, "get_deck", 12, [fresh.pub]), []);
  // Skips come back after the cooldown. Ratings never do.
  await db.query("update public.impressions set seen_at = now() - interval '8 days'");
  assert.deepEqual((await call(me.id, "get_deck", 12, [])).map((d) => d.username).sort(), [skipped.name, fresh.name].sort());
  // Visibility and blocks hold on direct links too.
  assert.equal(await service("service_get_profile", hidden.name, me.id), null);
  assert.equal(await service("service_get_profile", blocker.name, me.id), null);
  assert.equal((await service("service_get_profile", link.name, me.id)).username, link.name);
  await fails(call(me.id, "rate_profile", hidden.pub, 5), "not_found");
  await fails(call(me.id, "rate_profile", blocker.pub, 5), "not_found");
});

test("the deck deals different people first", async () => {
  await db.exec("delete from auth.users");
  const me = await person();
  await Promise.all(Array.from({ length: 12 }, () => person()));
  const firsts = new Set();
  for (let i = 0; i < 25; i++) firsts.add((await call(me.id, "get_deck", 3, []))[0].username);
  assert.ok(firsts.size > 4, `only ${firsts.size} different openers`);
});

test("photos: approval, privacy, limits and ownership", async () => {
  const [a, b, mod] = [await person({ photo: false }), await person(), await moderator()];
  const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  for (const id of ids) await service("service_add_photo", a.id, id, `${a.id}/${id}`, 1, 1, "x");
  await fails(service("service_add_photo", a.id, randomUUID(), "z", 1, 1, "x"), "too_many_photos");
  await fails(service("service_begin_upload", a.id), "too_many_photos");
  assert.equal(await service("service_photo", ids[0], null), null);
  assert.equal(await service("service_photo", ids[0], b.id), null);
  assert.equal((await service("service_photo", ids[0], a.id)).public, false);
  assert.equal((await service("service_photo", ids[0], mod.id)).public, false);
  await fails(call(b.id, "mod_review_photo", ids[0], true), "not_allowed");
  await fails(call(b.id, "mod_queue"), "not_allowed");
  await call(mod.id, "mod_review_photo", ids[0], true);
  assert.equal((await service("service_photo", ids[0], null)).public, true);
  assert.equal(await service("service_delete_photo", b.id, ids[0]), null);
  await fails(call(b.id, "make_cover_photo", ids[1]), "not_found");
  await call(a.id, "make_cover_photo", ids[2]);
  assert.equal((await call(a.id, "get_me")).photos[0].id, ids[2]);
  assert.equal(await service("service_delete_photo", a.id, ids[0]), `${a.id}/${ids[0]}`);
  assert.equal((await own("select discoverable from public.profiles where user_id = $1", [a.id]))[0].discoverable, false);
});

test("reports hide a profile for review, and suspending removes its votes", async () => {
  const [bad, x, y, z, mod] = [await person(), await person(), await person(), await person(), await moderator()];
  await call(bad.id, "rate_profile", x.pub, 1);
  await call(x.id, "report_profile", bad.pub, "spam", "");
  await call(x.id, "report_profile", bad.pub, "spam", "again");
  await call(y.id, "report_profile", bad.pub, "other", "");
  const status = async () => (await own("select status from public.profiles where user_id = $1", [bad.id]))[0].status;
  assert.equal(await status(), "active", "the same person reporting twice counts once");
  await call(z.id, "report_profile", bad.pub, "harassment", "");
  assert.equal(await status(), "review");
  assert.equal(await service("service_get_profile", bad.name), null);
  assert.equal((await call(mod.id, "mod_queue")).reports.find((r) => r.username === bad.name).count, 3);
  await call(mod.id, "mod_resolve_reports", bad.pub, "suspend");
  assert.equal((await agg(x)).total, 0);
  await fails(call(bad.id, "rate_profile", y.pub, 1), "suspended");
  await call(x.id, "report_profile", y.pub, "underage", "");
  assert.equal(await service("service_get_profile", y.name), null, "one report of a minor is enough");
});

test("hidden scores stay hidden, and invites are credited once", async () => {
  const t = await person();
  await call(t.id, "update_profile", t.name, "", "", "public", false);
  const [r] = [await person()];
  assert.deepEqual(await call(r.id, "rate_profile", t.pub, 8), { visibility: "private", score: null, total: null, needed: 5 });
  const code = (await call(t.id, "get_me")).invite_code;
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, 'inv@x.test')", [id]);
  await call(id, "create_profile", "invited", "1990-01-01", true, code);
  assert.equal((await call(t.id, "get_me")).joined, 1);
});

test("rapid rating is stopped", async () => {
  await db.exec("update private.settings set ratings_per_minute = 2");
  const [a, ...others] = await Promise.all(Array.from({ length: 4 }, () => person()));
  const results = [];
  for (const o of others) results.push(await call(a.id, "rate_profile", o.pub, 5).then(() => "ok", (e) => e.message));
  await db.exec("update private.settings set ratings_per_minute = 40");
  // The minute can roll over mid-test, which allows at most one more.
  assert.ok(results.includes("slow_down") || new Date().getSeconds() < 5, results.join());
});
