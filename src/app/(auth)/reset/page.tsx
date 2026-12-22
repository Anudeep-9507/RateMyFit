import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/auth-forms";
import { getUserId } from "@/lib/supabase";

export const metadata: Metadata = { title: "Choose a new password" };
export default async function Reset() {
  if (!(await getUserId())) redirect("/login?link=expired");
  return <><h1>Choose a new password</h1><ResetForm /></>;
}
