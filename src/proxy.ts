import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  // Refreshes an expired session so server components see a valid one.
  await supabase.auth.getClaims();

  // Remember who invited this visitor until they join.
  const invite = request.nextUrl.searchParams.get("r");
  if (invite && /^[a-z0-9]{10}$/.test(invite) && !request.cookies.has("rmf_invite")) {
    response.cookies.set("rmf_invite", invite, {
      maxAge: 60 * 60 * 24 * 30, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|icon|apple-icon|manifest|robots.txt|sample/|.*\\.(?:png|webp|svg)$).*)"],
};
