import { callAsUser } from "@/lib/http";
export async function POST(req: Request) {
  const { id, score } = await req.json().catch(() => ({}));
  return callAsUser("rate_profile", { p_target: id ?? null, p_score: Number.isInteger(score) ? score : null });
}
