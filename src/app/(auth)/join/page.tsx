import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JoinForm } from "@/components/auth-forms";
import { safeNext } from "@/lib/next-path";
import { getUserId } from "@/lib/supabase";

export const metadata: Metadata = { title: "Join" };
export default async function Join({ searchParams }: PageProps<"/join">) {
  const next = safeNext((await searchParams).next);
  if (await getUserId()) redirect(next);
  return <><h1>Join in</h1><JoinForm next={next} /></>;
}
