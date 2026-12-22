import { cardImage } from "@/lib/card-image";
import { fail } from "@/lib/http";
import { getMe } from "@/lib/supabase";

// Your own card. It shows your score even if your profile keeps it private,
// because you are the one choosing to send it.
export async function GET(req: Request) {
  const me = await getMe();
  if (!me) return fail("signed_out");
  const square = new URL(req.url).searchParams.get("size") === "square";
  return cardImage(
    { username: me.username, score: me.score, total: me.shown_total, photo: me.photos.find((p) => p.status === "approved")?.id ?? null },
    square ? "square" : "story",
    { "cache-control": "private, no-store" },
  );
}
