import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { safeNext } from "@/lib/next-path";
import { getUserId } from "@/lib/supabase";

export const metadata: Metadata = { title: "Log in" };
export default async function Login({ searchParams }: PageProps<"/login">) {
  const q = await searchParams;
  const next = safeNext(q.next);
  if (await getUserId()) redirect(next);
  return <><h1>Log in</h1><LoginForm next={next} expired={q.link === "expired"} /></>;
}
