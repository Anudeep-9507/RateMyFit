"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { errorCode, errorCopy } from "@/lib/errors";
import { guestLimit } from "@/lib/http";
import { safeNext } from "@/lib/next-path";
import { adminClient, getUserId, requireMe, userClient } from "@/lib/supabase";

export type FormState = { error?: string; field?: string; done?: string } | null;
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const TOO_MANY = { error: "Too many tries. Wait a few minutes, then try again." };

export async function join(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email"), password = String(form.get("password") ?? ""), next = safeNext(text(form, "next"));
  if (!/^\S+@\S+\.\S+$/.test(email)) return { field: "email", error: "Enter an email address, like name@example.com." };
  if (password.length < 8) return { field: "password", error: "Use at least 8 characters." };
  if (!(await guestLimit("join", 10, 3600))) return TOO_MANY;
  const { data, error } = await (await userClient()).auth.signUp({
    email, password,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error?.code === "user_already_exists") return { field: "email", error: "That email already has an account. Log in instead." };
  if (error?.code === "weak_password") return { field: "password", error: "That password is easy to guess. Try a longer one." };
  if (error) return { error: errorCopy("unknown") };
  if (!data.session) return { done: email };
  redirect(`/welcome?next=${encodeURIComponent(next)}`);
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  if (!(await guestLimit("login", 20, 900))) return TOO_MANY;
  const { error } = await (await userClient()).auth.signInWithPassword({ email: text(form, "email"), password: String(form.get("password") ?? "") });
  if (error?.code === "email_not_confirmed") return { error: "Open the link we emailed you first, then log in." };
  if (error?.code === "invalid_credentials") return { error: "That email and password don’t match. Check both and try again." };
  if (error) return { error: errorCopy("unknown") };
  redirect(safeNext(text(form, "next")));
}

export async function forgot(_: FormState, form: FormData): Promise<FormState> {
  if (!(await guestLimit("forgot", 5, 3600))) return TOO_MANY;
  const email = text(form, "email");
  await (await userClient()).auth.resetPasswordForEmail(email, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/reset` });
  return { done: email }; // the same answer whether or not the account exists
}

export async function reset(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { field: "password", error: "Use at least 8 characters." };
  if (!(await getUserId())) return { error: "This link has expired. Ask for a new one." };
  const { error } = await (await userClient()).auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "That’s already your password." : errorCopy("unknown") };
  redirect("/discover");
}

export async function logout() {
  await (await userClient()).auth.signOut({ scope: "local" });
  redirect("/");
}

export async function createProfile(_: FormState, form: FormData): Promise<FormState> {
  const jar = await cookies();
  const date = ["year", "month", "day"].map((k) => text(form, k).padStart(k === "year" ? 4 : 2, "0")).join("-");
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date) return { field: "birthdate", error: errorCopy("bad_birthdate") };
  const { error } = await (await userClient()).rpc("create_profile", {
    p_username: text(form, "username"), p_birthdate: date, p_accept_terms: form.get("terms") === "on",
    p_invite_code: jar.get("rmf_invite")?.value ?? null,
  });
  const code = error && errorCode(error);
  if (code && code !== "profile_exists") {
    return { field: code.includes("username") ? "username" : ["underage", "bad_birthdate"].includes(code) ? "birthdate" : undefined, error: errorCopy(code) };
  }
  jar.delete("rmf_invite");
  redirect(safeNext(text(form, "next")));
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const visibility = text(form, "visibility");
  const { error } = await (await userClient()).rpc("update_profile", {
    p_username: text(form, "username"), p_display_name: text(form, "name").slice(0, 30), p_bio: text(form, "bio").slice(0, 80),
    p_visibility: ["public", "link", "hidden"].includes(visibility) ? visibility : "hidden",
    p_show_score: form.get("show_score") === "on",
  });
  if (error) {
    const code = errorCode(error);
    return { field: code.includes("username") ? "username" : undefined, error: errorCopy(code) };
  }
  revalidatePath("/me");
  return { done: "Saved" };
}

export async function makeCover(photo: string): Promise<FormState> {
  const { error } = await (await userClient()).rpc("make_cover_photo", { p_photo: photo });
  revalidatePath("/me");
  return error ? { error: errorCopy(errorCode(error)) } : { done: "Cover photo changed." };
}

export async function deletePhoto(photo: string): Promise<FormState> {
  const user = await getUserId();
  if (!user) return { error: errorCopy("signed_out") };
  const admin = adminClient();
  const { data: path, error } = await admin.rpc("service_delete_photo", { p_user: user, p_photo: photo });
  if (error) return { error: errorCopy("unknown") };
  if (path) await removeFiles([path]);
  revalidatePath("/me");
  return { done: "Photo deleted." };
}

async function removeFiles(paths: string[]) {
  if (!paths.length) return;
  const { error } = await adminClient().storage.from("photos").remove(paths.flatMap((p) => [`${p}/480.webp`, `${p}/1080.webp`]));
  if (error) throw new Error(`Could not delete files: ${error.message}`);
}

export async function unblock(id: string): Promise<FormState> {
  const { error } = await (await userClient()).rpc("unblock_profile", { p_target: id });
  revalidatePath("/me");
  return error ? { error: errorCopy(errorCode(error)) } : { done: "Unblocked." };
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireMe();
  const user = await getUserId();
  if (text(form, "confirm").toLowerCase().replace(/^@/, "") !== me.username) return { error: `Type ${me.username} to confirm.` };
  // Files first: if this fails the account still exists and they can try again.
  try {
    await removeFiles(me.photos.map((p) => `${user}/${p.id}`));
    const { error } = await adminClient().auth.admin.deleteUser(user!);
    if (error) throw error;
  } catch (e) {
    console.error("deleteAccount", e);
    return { error: errorCopy("unknown") };
  }
  const jar = await cookies();
  for (const c of jar.getAll()) if (c.name.startsWith("sb-")) jar.delete(c.name);
  redirect("/?deleted=1");
}

export async function reviewPhoto(photo: string, approve: boolean, reason?: string): Promise<FormState> {
  const { error } = await (await userClient()).rpc("mod_review_photo", { p_photo: photo, p_approve: approve, p_reason: reason ?? null });
  revalidatePath("/mod");
  return error ? { error: errorCopy(errorCode(error)) } : { done: approve ? "Approved." : "Rejected." };
}

export async function resolveReports(id: string, action: "dismiss" | "suspend"): Promise<FormState> {
  const { error } = await (await userClient()).rpc("mod_resolve_reports", { p_target: id, p_action: action });
  revalidatePath("/mod");
  return error ? { error: errorCopy(errorCode(error)) } : { done: action === "suspend" ? "Suspended." : "Reports dismissed." };
}
