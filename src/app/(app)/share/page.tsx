import type { Metadata } from "next";
import { ShareCard } from "@/components/share-card";
import { ButtonLink, Page } from "@/components/ui";
import { requireMe } from "@/lib/supabase";

export const metadata: Metadata = { title: "Share" };

export default async function Share() {
  const me = await requireMe();
  const why = !me.photos.length ? "Add a photo first, so there’s something to rate."
    : !me.photos.some((p) => p.status === "approved") ? "Your photo is still being checked. You can share as soon as it’s approved."
    : me.visibility === "hidden" ? "Your profile is set to nobody. Let people with your link see you first."
    : me.status !== "active" ? "Your profile is hidden right now, so your link won’t work." : null;
  if (why) return (
    <Page className="flex min-h-dvh flex-col justify-end pb-28 md:justify-center">
      <h1 className="text-5xl">Not ready to share</h1>
      <p className="mt-4 mb-8 text-lg text-soft">{why}</p>
      <ButtonLink href="/me" full>Go to your profile</ButtonLink>
    </Page>
  );
  return (
    <Page>
      <h1 className="mb-5 text-[1.75rem]">{me.score !== null ? "Share your score" : "Get your friends to rate you"}</h1>
      <ShareCard path={`/u/${me.username}?r=${me.invite_code}`} score={me.score} version={`${me.score}-${me.shown_total}-${me.photos[0]?.id}-${me.username}`} />
    </Page>
  );
}
