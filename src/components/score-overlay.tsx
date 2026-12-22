"use client";
import * as m from "motion/react-m";
import { scoreBuild, scoreColor } from "@/lib/score";
import type { PublicScore } from "@/lib/types";

/** The number that grows over the photo while a thumb is on the rail. */
export function ScorePreview({ score }: { score: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="absolute inset-0 mix-blend-multiply transition-colors duration-150" style={{ background: scoreColor(score), opacity: 0.55 }} />
      <span
        className="numeral relative text-white transition-[font-variation-settings] duration-150 ease-out"
        style={{ fontVariationSettings: scoreBuild(score), fontSize: score === 10 ? "min(48vw, 15rem)" : "min(74vw, 23rem)" }}
      >
        {score}
      </span>
    </div>
  );
}

function verdict(r: PublicScore, username: string) {
  if (r.visibility === "private") return `@${username} keeps their score private.`;
  const left = r.needed - (r.total ?? 0);
  return left > 0 ? `Score unlocks after ${left} more ${left === 1 ? "rating" : "ratings"}.` : "Score unlocks shortly.";
}

/** The payoff: your number next to everyone else's. */
export function ScoreReveal({ score, result, username }: { score: number; result: PublicScore | null; username: string }) {
  const shown = result?.visibility === "shown" && result.score !== null;
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }} className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-night/75 px-6" role="status">
      <div className="flex w-full items-end justify-center gap-8">
        <m.div layout transition={{ type: "spring", stiffness: 420, damping: 34 }} className="text-center">
          <span className="numeral block text-[5.5rem]" style={{ fontVariationSettings: scoreBuild(score), color: scoreColor(score) }}>{score}</span>
          <span className="mt-5 block text-lg font-semibold">You</span>
        </m.div>
        {shown && (
          <m.div initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 420, damping: 34 }} className="text-center">
            <span className="numeral block text-[5.5rem]" style={{ fontVariationSettings: scoreBuild(result.score!), color: scoreColor(result.score!) }}>{result.score!.toFixed(1)}</span>
            <span className="mt-5 block text-lg font-semibold">Everyone</span>
          </m.div>
        )}
      </div>
      <p className="mt-6 min-h-7 text-center text-lg text-ink">
        {shown ? `${result.total} ratings` : result ? verdict(result, username) : ""}
      </p>
    </m.div>
  );
}
