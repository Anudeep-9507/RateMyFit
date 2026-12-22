import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { adminClient, getUserId, userClient } from "./supabase";
import { errorCode } from "./errors";

const STATUS: Record<string, number> = {
  signed_out: 401, no_profile: 403, suspended: 403, not_allowed: 403,
  not_found: 404, already_rated: 409, slow_down: 429, unknown: 500,
};

export function fail(code: string) {
  return Response.json({ error: code }, { status: STATUS[code] ?? 400 });
}

/** Browsers send Origin on every cross-site write, so a mismatch means forgery. */
export async function sameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  return !origin || new URL(origin).host === (h.get("x-forwarded-host") ?? h.get("host"));
}

/** Runs a database function as the signed-in user and turns errors into codes. */
export async function callAsUser(fn: string, args: Record<string, unknown>) {
  if (!(await sameOrigin())) return fail("not_allowed");
  if (!(await getUserId())) return fail("signed_out");
  const { data, error } = await (await userClient()).rpc(fn, args);
  if (error) {
    const code = errorCode(error);
    if (code === "unknown") console.error(fn, error);
    return fail(code);
  }
  return Response.json(data ?? { ok: true });
}

/** Rate limit for signed-out traffic. The IP is hashed before it is stored. */
export async function guestLimit(action: string, max: number, seconds: number) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const key = createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? ""}:${ip}`).digest("hex").slice(0, 32);
  const { data, error } = await adminClient().rpc("service_hit_limit", {
    p_key: `${action}:${key}`, p_max: max, p_seconds: seconds,
  });
  if (error) throw new Error(`service_hit_limit: ${error.message}`);
  return data === true;
}
