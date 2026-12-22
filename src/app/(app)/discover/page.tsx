import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AgeGate } from "@/components/age-gate";
import { Deck, Notice } from "@/components/deck";
import { ButtonLink, Wordmark } from "@/components/ui";
import { guestLimit } from "@/lib/http";
import { adminClient, getMe, getUserId, userClient } from "@/lib/supabase";
import type { Card } from "@/lib/types";

export const metadata: Metadata = { title: "Rate" };

export default async function Discover() {
  const signedIn = !!(await getUserId());
  const me = await getMe();
  if (signedIn && !me) redirect("/welcome");
  if (!me && !(await cookies()).has("rmf_18")) return <AgeGate />;

  let cards: Card[] = [];
  let limited = false;
  if (me) {
    const { data, error } = await (await userClient()).rpc("get_deck", { p_limit: 8, p_exclude: [] });
    if (error?.message === "slow_down" || error?.message === "suspended") limited = true;
    else if (error) throw new Error(`get_deck: ${error.message}`);
    cards = data ?? [];
  } else if (await guestLimit("deck", 20, 3600)) {
    const { data, error } = await adminClient().rpc("service_guest_deck", { p_limit: 6 });
    if (error) throw new Error(`service_guest_deck: ${error.message}`);
    cards = data;
  }

  return (
    <main className={`mx-auto flex h-dvh max-w-[29rem] flex-col px-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] md:py-6 ${me ? "pb-[calc(4.5rem+env(safe-area-inset-bottom))]" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"}`}>
      <h1 className="sr-only">Rate people</h1>
      {!me && (
        <header className="flex items-center justify-between px-3 pt-1 pb-3">
          <Link href="/" className="text-xl"><Wordmark /></Link>
          <Link href="/login?next=/discover" className="py-2 font-semibold text-soft hover:text-ink">Log in</Link>
        </header>
      )}
      {limited ? (
        <Notice title={me?.status === "suspended" ? "Your account is suspended" : "Take a breather"}>
          <p>{me?.status === "suspended" ? "You can’t rate people or appear on RateMyFit. You can still delete your account." : "You’ve loaded a lot of people very quickly. Come back in a few minutes."}</p>
          <ButtonLink href="/score" look="quiet">See your score</ButtonLink>
        </Notice>
      ) : (
        <Deck initial={cards} signedIn={!!me} hasPhoto={!!me?.photos.length} />
      )}
    </main>
  );
}
