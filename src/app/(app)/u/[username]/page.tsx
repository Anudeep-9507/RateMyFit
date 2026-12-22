import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AgeGate } from "@/components/age-gate";
import { ProfileRater } from "@/components/profile-rater";
import { Wordmark } from "@/components/ui";
import { guestLimit } from "@/lib/http";
import { adminClient, getMe, getUserId } from "@/lib/supabase";
import type { PublicProfile } from "@/lib/types";

const load = cache(async (username: string) => {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return null;
  const { data, error } = await adminClient().rpc("service_get_profile", { p_username: username, p_viewer: await getUserId() });
  if (error) throw new Error(`service_get_profile: ${error.message}`);
  return data as PublicProfile | null;
});

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const p = await load((await params).username);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  const title = `Rate @${p.username}`;
  return { title, description: "Slide to a score from 1 to 10. It’s anonymous.", robots: { index: false }, openGraph: { title, siteName: "RateMyFit", url: `/u/${p.username}` }, twitter: { card: "summary_large_image", title } };
}

export default async function Profile({ params }: PageProps<"/u/[username]">) {
  const p = await load((await params).username);
  if (!p || !p.photos.length) notFound();
  const me = await getMe();
  if (!me && !(await cookies()).has("rmf_18")) return <AgeGate who={p.username} />;
  // One open per visitor per day, so refreshing doesn't inflate the count.
  if (!p.mine && (await guestLimit(`open:${p.id}`, 1, 86400))) await adminClient().rpc("service_record_visit", { p_username: p.username });

  return (
    <main className={`mx-auto flex h-dvh max-w-[29rem] flex-col px-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] md:py-6 ${me ? "pb-[calc(4.5rem+env(safe-area-inset-bottom))]" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"}`}>
      <h1 className="sr-only">@{p.username}</h1>
      {!me && (
        <header className="flex items-center justify-between px-3 pt-1 pb-3">
          <Link href="/" className="text-xl"><Wordmark /></Link>
          <Link href={`/login?next=/u/${p.username}`} className="py-2 font-semibold text-soft hover:text-ink">Log in</Link>
        </header>
      )}
      <ProfileRater key={p.your_score} profile={p} signedIn={!!me} hasPhoto={!!me?.photos.length} />
    </main>
  );
}
