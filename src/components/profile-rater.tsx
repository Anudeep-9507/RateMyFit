"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LazyMotion, domMax } from "motion/react";
import { post } from "@/lib/api";
import { errorCopy } from "@/lib/errors";
import { holdRating, type Pending } from "@/lib/pending";
import type { PublicProfile, PublicScore } from "@/lib/types";
import { JoinSheet } from "./join-sheet";
import { PersonCard } from "./person-card";
import { PersonMenu } from "./person-menu";
import { RatingRail } from "./rating-rail";
import { ScorePreview, ScoreReveal } from "./score-overlay";
import { toast } from "./toast";
import { ButtonLink } from "./ui";

/** One person, reached by link. */
export function ProfileRater({ profile: p, signedIn, hasPhoto }: { profile: PublicProfile; signedIn: boolean; hasPhoto: boolean }) {
  const router = useRouter();
  const [preview, setPreview] = useState<number | null>(null);
  const [given, setGiven] = useState<{ score: number; result: PublicScore | null } | null>(p.your_score ? { score: p.your_score, result: p.rating } : null);
  const [reveal, setReveal] = useState(!!p.your_score);
  const [pending, setPending] = useState<Pending | null>(null);

  // Let the photo be seen again after the reveal has had its moment.
  useEffect(() => {
    if (!given?.result || !reveal) return;
    const t = setTimeout(() => setReveal(false), 2600);
    return () => clearTimeout(t);
  }, [given, reveal]);

  async function rate(score: number) {
    if (!signedIn) {
      const held = { id: p.id, username: p.username, score };
      holdRating(held);
      return setPending(held);
    }
    setGiven({ score, result: null });
    setReveal(true);
    const r = await post<PublicScore>("/api/rate", { id: p.id, score });
    if ("data" in r) return setGiven({ score, result: r.data });
    toast(errorCopy(r.error));
    setGiven(null);
    setReveal(false);
  }

  return (
    <LazyMotion features={domMax} strict>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="min-h-0 flex-1">
          <PersonCard card={p} eager action={!p.mine && !reveal ? <PersonMenu card={p} signedIn={signedIn} onGone={() => router.push("/discover")} /> : undefined}>
            {preview !== null && <ScorePreview score={preview} />}
            {reveal && given && <ScoreReveal {...given} username={p.username} />}
          </PersonCard>
        </div>
        {p.mine ? <ButtonLink href="/share" full>Share your profile</ButtonLink>
          : given ? (
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setReveal(true)} className="min-h-13 shrink-0 rounded-full bg-surface px-5 font-semibold">You gave {given.score}</button>
              <ButtonLink href={hasPhoto ? "/discover" : "/me"} full>{hasPhoto ? "Rate more people" : "Get your own score"}</ButtonLink>
            </div>
          ) : <RatingRail onPreview={setPreview} onRate={rate} />}
      </div>
      <JoinSheet pending={pending} next={`/u/${p.username}`} onClose={() => setPending(null)} />
    </LazyMotion>
  );
}
