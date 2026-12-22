import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { Me } from "./types";

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

/** Acts as the signed-in user. Row level security applies. */
export async function userClient() {
  const jar = await cookies();
  return createServerClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Server components can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Full access. Only call this after checking who is asking. */
export const adminClient = cache(() =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }),
);

/** The verified user id, or null. Checks the token rather than trusting the cookie. */
export const getUserId = cache(async () => {
  const { data } = await (await userClient()).auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
});

export const getMe = cache(async (): Promise<Me | null> => {
  if (!(await getUserId())) return null;
  const { data, error } = await (await userClient()).rpc("get_me");
  if (error) throw new Error(`get_me: ${error.message}`);
  return data as Me | null;
});

/** For pages that need a finished profile. */
export async function requireMe(): Promise<Me> {
  if (!(await getUserId())) redirect("/login");
  const me = await getMe();
  if (!me) redirect("/welcome");
  return me;
}
