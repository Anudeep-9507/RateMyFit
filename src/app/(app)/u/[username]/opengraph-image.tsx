import { cardImage } from "@/lib/card-image";
import { adminClient } from "@/lib/supabase";
import type { PublicProfile } from "@/lib/types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A RateMyFit profile card";

// What a link looks like in a chat. Uses only what a signed-out visitor may see.
export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { data } = await adminClient().rpc("service_get_profile", { p_username: (await params).username });
  const p = data as PublicProfile | null;
  return cardImage(
    { username: p?.username ?? "ratemyfit", score: p?.rating.score ?? null, total: p?.rating.total ?? null, photo: p?.photos[0]?.id ?? null },
    "wide", { "cache-control": "public, max-age=300, s-maxage=300" },
  );
}
