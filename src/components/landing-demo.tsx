"use client";
import { useRef, useState } from "react";
import { RatingRail } from "./rating-rail";
import { ScorePreview } from "./score-overlay";

const ART = ["a", "b", "c"];

/** The real rating control on a drawing, so visitors learn it before they join. */
export function LandingDemo() {
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const [given, setGiven] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = preview ?? given;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-card bg-surface">
        {ART.map((a, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- three small static drawings
          <img key={a} src={`/sample/${a}.webp`} alt={i === index ? "Drawing of a person posing" : ""} width={840} height={1120} fetchPriority={i === 0 ? "high" : "low"} draggable={false}
            className={`absolute inset-0 size-full object-cover object-[50%_20%] transition-opacity duration-300 ${i === index ? "" : "opacity-0"}`} />
        ))}
        {show !== null && <ScorePreview score={show} />}
        {show === null && <p className="absolute inset-x-6 bottom-6 text-center text-lg font-semibold text-white">Slide to a score, then let go</p>}
      </div>
      <RatingRail
        onPreview={setPreview}
        disabled={given !== null}
        onRate={(score) => {
          setGiven(score);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => { setGiven(null); setIndex((i) => (i + 1) % ART.length); }, 700);
        }}
      />
    </div>
  );
}
