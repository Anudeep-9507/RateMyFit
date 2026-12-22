// A small stand-in for Supabase so the app runs on any machine with no Docker
// and no account. It runs the real migrations from supabase/migrations on
// Postgres compiled to WebAssembly, and implements just the Auth, RPC and
// Storage endpoints this app calls. Local development only.
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { migrate } from "./migrate.mjs";
import { seed } from "./seed.mjs";

const PORT = Number(process.env.BACKEND_PORT ?? 54321);
const HOME = process.env.BACKEND_DIR ?? path.join(tmpdir(), "ratemyfit-local");
const SECRET = "local-development-only";
const KEYS = { sb_publishable_local: "anon", sb_secret_local: "service_role" };

if (process.argv.includes("--reset")) await rm(HOME, { recursive: true, force: true });
await mkdir(path.join(HOME, "files"), { recursive: true });
const db = new PGlite(path.join(HOME, "pg"));

// ---------------------------------------------------------------- database

const { rows: [{ ready }] } = await db.query("select to_regclass('public.profiles') is not null as ready");
if (!ready) {
  await migrate(db);
  await seed({ db, hash, savePhoto: (p, data) => saveFile(p, data) });
  console.log("Created the database and sample people.");
}

const signatures = new Map();
for (const r of (await db.query(`
  select p.proname, coalesce(p.proargnames, '{}') names, array(select format_type(t, null) from unnest(p.proargtypes) t) types,
         p.prorettype::regtype::text ret
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)).rows) {
  signatures.set(r.proname, r);
}

async function rpc(name, args, role, claims) {
  const sig = signatures.get(name);
  if (!sig) return [404, { code: "PGRST202", message: `Could not find the function public.${name}` }];
  const names = Object.keys(args);
  const list = names.map((n, i) => {
    const at = sig.names.indexOf(n);
    if (at < 0) throw new Error(`Unknown argument ${n} for ${name}`);
    return `"${n}" => $${i + 1}::${sig.types[at]}`;
  });
  try {
    const value = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims ?? {})]);
      await tx.exec(`set local role ${role}`);
      return (await tx.query(`select public.${name}(${list.join(", ")}) as v`, names.map((n) => args[n]))).rows[0].v;
    });
    return sig.ret === "void" ? [204] : [200, value];
  } catch (e) {
    return [e.code === "42501" ? 403 : 400, { code: e.code, message: e.message, details: null, hint: null }];
  }
}

// ---------------------------------------------------------------- auth

function hash(password, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}
const matches = (password, stored) =>
  timingSafeEqual(Buffer.from(hash(password, stored.split(":")[0])), Buffer.from(stored));

const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const sign = (body) => createHmac("sha256", SECRET).update(body).digest("base64url");
function readToken(token) {
  const [h, p, s] = (token ?? "").split(".");
  if (!s || sign(`${h}.${p}`) !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url"));
  return claims.exp > Date.now() / 1000 ? claims : null;
}
const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, identities: [{ id: u.id }], created_at: u.created_at });
async function session(u) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, role: "authenticated", aud: "authenticated", email: u.email, iat: now, exp: now + 3600, session_id: randomUUID() })}`;
  const refresh = randomBytes(12).toString("hex");
  await db.query("insert into auth.sessions values ($1, $2)", [refresh, u.id]);
  return { access_token: `${body}.${sign(body)}`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: refresh, user: userJson(u) };
}
const oops = (status, code, msg) => [status, { code: status, error_code: code, msg }];

async function auth(route, method, body, url, claims, role) {
  const one = async (sql, args) => (await db.query(sql, args)).rows[0];
  if (route === "signup") {
    if ((body.password ?? "").length < 8) return oops(422, "weak_password", "Password should be at least 8 characters.");
    if (await one("select 1 from auth.users where email = $1", [body.email.toLowerCase()])) return oops(422, "user_already_exists", "User already registered");
    return [200, await session(await one("insert into auth.users (email, password) values ($1, $2) returning *", [body.email.toLowerCase(), hash(body.password)]))];
  }
  if (route === "token" && url.searchParams.get("grant_type") === "password") {
    const u = await one("select * from auth.users where email = $1", [(body.email ?? "").toLowerCase()]);
    if (!u || !matches(body.password ?? "", u.password)) return oops(400, "invalid_credentials", "Invalid login credentials");
    return [200, await session(u)];
  }
  if (route === "token") {
    const u = await one("select u.* from auth.sessions s join auth.users u on u.id = s.user_id where s.token = $1", [body.refresh_token]);
    return u ? [200, await session(u)] : oops(400, "refresh_token_not_found", "Invalid Refresh Token");
  }
  if (route === "recover") {
    const u = await one("select * from auth.users where email = $1", [(body.email ?? "").toLowerCase()]);
    if (u) {
      const token = randomBytes(16).toString("hex");
      await db.query("insert into auth.links values ($1, $2, 'recovery')", [token, u.id]);
      console.log(`Password reset for ${u.email}: http://localhost:3000/auth/confirm?token_hash=${token}&type=recovery`);
    }
    return [200, {}];
  }
  if (route === "verify") {
    const u = await one("with l as (delete from auth.links where token = $1 and type = $2 returning user_id) select u.* from l join auth.users u on u.id = l.user_id", [body.token_hash, body.type]);
    return u ? [200, await session(u)] : oops(403, "otp_expired", "Email link is invalid or has expired");
  }
  if (route.startsWith("admin/users/")) {
    if (role !== "service_role") return oops(403, "not_admin", "User not allowed");
    const id = route.split("/")[2];
    const u = await one("select * from auth.users where id = $1", [id]);
    if (!u) return oops(404, "user_not_found", "User not found");
    if (method === "DELETE") await db.query("delete from auth.users where id = $1", [id]);
    return [200, method === "DELETE" ? {} : userJson(u)];
  }
  const u = claims && (await one("select * from auth.users where id = $1", [claims.sub]));
  if (!u) return oops(403, "user_not_found", "User from sub claim in JWT does not exist");
  if (route === "logout") { await db.query("delete from auth.sessions where user_id = $1", [u.id]); return [204]; }
  if (route === "user" && method === "PUT") {
    if (body.password) await db.query("update auth.users set password = $1 where id = $2", [hash(body.password), u.id]);
    return [200, userJson(u)];
  }
  if (route === "user") return [200, userJson(u)];
  return oops(404, "not_found", `No local handler for ${route}`);
}

// ---------------------------------------------------------------- storage

function filePath(p) {
  const full = path.join(HOME, "files", ...p.split("/"));
  if (!full.startsWith(path.join(HOME, "files"))) throw new Error("bad path");
  return full;
}
async function saveFile(p, data) {
  await mkdir(path.dirname(filePath(p)), { recursive: true });
  await writeFile(filePath(p), data);
}

// ---------------------------------------------------------------- server

createServer(async (req, res) => {
  const send = (status, body) => {
    const raw = Buffer.isBuffer(body);
    res.writeHead(status, { "content-type": raw ? "image/webp" : "application/json" });
    res.end(status === 204 ? undefined : raw ? body : JSON.stringify(body ?? null));
  };
  try {
    const url = new URL(req.url, "http://local");
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const data = Buffer.concat(chunks);
    const json = () => (data.length ? JSON.parse(data) : {});
    const bearer = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    const claims = readToken(bearer);
    const role = claims ? "authenticated" : KEYS[bearer] ?? KEYS[req.headers.apikey];
    if (!role) return send(401, { message: "Invalid API key" });

    if (url.pathname.startsWith("/auth/v1/")) return send(...(await auth(url.pathname.slice(9), req.method, json(), url, claims, role)));
    if (url.pathname.startsWith("/rest/v1/rpc/")) return send(...(await rpc(url.pathname.slice(13), json(), role, claims)));
    if (url.pathname.startsWith("/storage/v1/object/photos")) {
      if (role !== "service_role") return send(403, { message: "new row violates row-level security policy" });
      const p = decodeURIComponent(url.pathname.slice(26));
      if (req.method === "DELETE") {
        await Promise.all(json().prefixes.map((x) => rm(filePath(x), { force: true })));
        return send(200, []);
      }
      if (req.method === "GET") return readFile(filePath(p)).then((f) => send(200, f), () => send(404, { message: "Object not found" }));
      await saveFile(p, data);
      return send(200, { Key: `photos/${p}`, Id: randomUUID() });
    }
    send(404, { message: `No local handler for ${url.pathname}` });
  } catch (e) {
    console.error(e);
    send(500, { message: e.message });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Local backend ready on http://127.0.0.1:${PORT}`));
