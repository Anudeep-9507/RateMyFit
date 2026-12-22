"use client";
import { useState, type ReactNode } from "react";
import type { Card } from "@/lib/types";
import { PhotoImage } from "./photo";

/** A person, full bleed: photo, name, one line. Tap the sides to see more photos. */
export function PersonCard({ card, eager, action, children }: { card: Card; eager?: boolean; action?: ReactNode; children?: ReactNode }) {
  const [index, setIndex] = useState(0);
  const many = card.photos.length > 1;
  const step = (by: number) => setIndex((i) => Math.min(card.photos.length - 1, Math.max(0, i + by)));
  return (
    <article aria-label={`@${card.username}`} className="relative size-full overflow-hidden rounded-card bg-surface">
      <PhotoImage photo={card.photos[index]} alt={`Photo ${index + 1} of ${card.photos.length} from @${card.username}`} eager={eager} />
      {many && (
        <>
          <button type="button" tabIndex={-1} aria-hidden onClick={() => step(-1)} className="absolute inset-y-0 left-0 w-2/5" />
          <button type="button" aria-label="Next photo" onClick={() => step(1)} className="absolute inset-y-0 right-0 w-3/5" />
          <div aria-hidden className="pointer-events-none absolute inset-x-6 top-4 flex gap-1.5">
            {card.photos.map((p, i) => <span key={p.id} className={`h-1 flex-1 rounded-full bg-white shadow transition-opacity ${i === index ? "" : "opacity-40"}`} />)}
          </div>
        </>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-6 pt-24 pb-6">
        <p className="text-3xl" style={{ fontFamily: "var(--font-display)", fontVariationSettings: '"wdth" 104, "wght" 760', letterSpacing: "-0.025em" }}>{card.name || card.username}</p>
        <p className="mt-1.5 text-[1.0625rem] text-white/85">@{card.username}</p>
        {card.bio && <p className="mt-1.5 text-[1.0625rem] text-white">{card.bio}</p>}
      </div>
      {children}
      {action && <div className="absolute top-7 right-4">{action}</div>}
    </article>
  );
}
