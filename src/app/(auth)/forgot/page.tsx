import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset password" };
export default function Forgot() {
  return <><h1>Reset your password</h1><ForgotForm /></>;
}
