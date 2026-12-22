import { callAsUser } from "@/lib/http";
export async function POST(req: Request) {
  const { id } = await req.json().catch(() => ({}));
  return callAsUser("skip_profile", { p_target: id ?? null });
}
