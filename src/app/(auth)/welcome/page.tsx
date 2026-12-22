import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeForm } from "@/components/auth-forms";
import { safeNext } from "@/lib/next-path";
import { getMe, getUserId } from "@/lib/supabase";

export const metadata: Metadata = { title: "Set up your profile" };
export default async function Welcome({ searchParams }: PageProps<"/welcome">) {
  const next = safeNext((await searchParams).next);
  if (!(await getUserId())) redirect("/join");
  if (await getMe()) redirect(next);
  return <><h1>Last step</h1><WelcomeForm next={next} /></>;
}
