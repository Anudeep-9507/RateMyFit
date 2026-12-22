import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/next-path";
import { userClient } from "@/lib/supabase";

// Where the links in confirmation and reset emails land.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const auth = (await userClient()).auth;
  const code = q.get("code"), token = q.get("token_hash"), type = q.get("type") as EmailOtpType | null;
  const result = code ? await auth.exchangeCodeForSession(code) : token && type ? await auth.verifyOtp({ token_hash: token, type }) : null;
  const to = !result || result.error ? "/login?link=expired" : type === "recovery" ? "/reset" : safeNext(q.get("next"));
  return NextResponse.redirect(new URL(to, request.url));
}
