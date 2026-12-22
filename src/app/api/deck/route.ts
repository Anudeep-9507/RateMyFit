import { callAsUser } from "@/lib/http";
export async function POST(req: Request) {
  const { exclude } = await req.json().catch(() => ({}));
  return callAsUser("get_deck", { p_limit: 8, p_exclude: Array.isArray(exclude) ? exclude.slice(0, 50) : [] });
}
