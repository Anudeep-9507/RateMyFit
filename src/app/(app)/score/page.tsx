import type { Metadata } from "next";
import { Share } from "lucide-react";
import { Distribution } from "@/components/distribution";
import { ButtonLink, Numeral, Page } from "@/components/ui";
import { MILESTONES } from "@/lib/score";
import { requireMe, userClient } from "@/lib/supabase";
import type { Activity } from "@/lib/types";

export const metadata: Metadata = { title: "Your score" };

export default async function Score() {
  const me = await requireMe();
  const { data } = await (await userClient()).rpc("get_my_activity");
  const activity = (data ?? []) as Activity;
  const live = me.photos.some((p) => p.status === "approved");
  const next = MILESTONES.find((m) => m > me.total) ?? me.total;
  const last = MILESTONES.filter((m) => m <= me.total).at(-1) ?? 0;

  if (!me.photos.length && !me.total) return (
    <Page className="flex min-h-dvh flex-col justify-end pb-28 md:justify-center">
      <h1 className="text-5xl">No score yet</h1>
      <p className="mt-4 mb-8 text-lg text-soft">Add a photo and people will start rating you, anonymously. Your score unlocks after {me.needed} ratings.</p>
      <ButtonLink href="/me" full>Add a photo</ButtonLink>
    </Page>
  );

  return (
    <Page>
      <h1 className="sr-only">Your score</h1>
      {me.score !== null ? (
        <div className="pt-6 text-center">
          <Numeral value={me.score} className="text-[min(44vw,13rem)]" />
          <p className="mt-7 text-xl">out of 10, from {me.shown_total} ratings</p>
          {me.total > me.shown_total && <p className="mt-1.5 text-soft">{me.total - me.shown_total} more waiting. Your score moves every {me.batch} ratings, so no single vote stands out.</p>}
        </div>
      ) : (
        <div className="pt-8">
          <p className="text-4xl" style={{ fontFamily: "var(--font-display)", fontVariationSettings: '"wdth" 112, "wght" 780', letterSpacing: "-0.03em", lineHeight: 1.05 }}>
            {me.needed - me.total > 0 ? `${me.needed - me.total} more ${me.needed - me.total === 1 ? "rating" : "ratings"} to unlock your score` : "Your score is on its way"}
          </p>
          <div role="img" aria-label={`${me.total} of ${me.needed} ratings`} className="mt-7 flex gap-2">
            {Array.from({ length: me.needed }, (_, i) => <span key={i} className={`h-3 flex-1 rounded-full ${i < me.total ? "bg-ink" : "bg-raised"}`} />)}
          </div>
          <p className="mt-5 text-lg text-soft">{live ? "Friends count too. Send them your link to get there sooner." : me.photos.some((p) => p.status === "pending") ? "Your photo is being checked. Ratings start once it’s approved." : "Add an approved photo to start getting ratings."}</p>
        </div>
      )}

      {live && <ButtonLink href="/share" full className="mt-9"><Share size={20} aria-hidden />{me.score !== null ? "Share your score" : "Share your profile"}</ButtonLink>}

      {me.dist && <section className="mt-14"><h2 className="mb-6 text-2xl">How people voted</h2><Distribution dist={me.dist} /></section>}

      {me.score !== null && (
        <section className="mt-14">
          <h2 className="text-2xl">{next > me.total ? `${next - me.total} to go until ${next}` : `${me.total} ratings`}</h2>
          <div role="progressbar" aria-label={`Progress to ${next} ratings`} aria-valuenow={me.total} aria-valuemin={last} aria-valuemax={next} className="mt-5 h-3 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-ink" style={{ width: `${next > last ? Math.max(3, ((me.total - last) / (next - last)) * 100) : 100}%` }} />
          </div>
        </section>
      )}

      {activity.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-3 text-2xl">Recent ratings</h2>
          <ul className="divide-y divide-line text-lg">
            {activity.slice(0, 7).map((a) => (
              <li key={a.day} className="flex justify-between py-3.5">
                <span>{dayName(a.day)}</span>
                <span className="text-soft">{a.count} {a.count === 1 ? "rating" : "ratings"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}

function dayName(day: string) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
}
