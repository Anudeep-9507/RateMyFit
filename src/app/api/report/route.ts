import { callAsUser } from "@/lib/http";
export async function POST(req: Request) {
  const { id, reason, details } = await req.json().catch(() => ({}));
  return callAsUser("report_profile", { p_target: id ?? null, p_reason: String(reason), p_details: String(details ?? "").slice(0, 300) });
}
