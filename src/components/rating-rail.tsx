"use client";
import { useRef, useState, type PointerEvent } from "react";
import { SCORES, scoreBuild, scoreColor } from "@/lib/score";

/**
 * Press anywhere, slide to a score, let go. One gesture rates and moves on.
 * Sliding well above the rail cancels. Each number is also a real button, so
 * taps, keyboards and screen readers work without the gesture.
 */
export function RatingRail({ onPreview, onRate, disabled }: {
  onPreview: (score: number | null) => void;
  onRate: (score: number) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const current = useRef<number | null>(null);
  const sliding = useRef(false);

  const set = (score: number | null) => {
    if (score === current.current) return;
    current.current = score;
    setActive(score);
    onPreview(score);
    if (score && "vibrate" in navigator) navigator.vibrate(4);
  };
  const at = (e: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    if (e.clientY < box.top - 110 || e.clientY > box.bottom + 80) return null;
    return Math.min(10, Math.max(1, Math.floor(((e.clientX - box.left) / box.width) * 10) + 1));
  };
  const finish = (commit: boolean) => {
    if (!sliding.current) return;
    sliding.current = false;
    const score = current.current;
    set(null);
    if (commit && score) onRate(score);
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Rate from 1 to 10"
      className={`relative flex h-17 touch-none select-none rounded-full bg-surface p-1.5 transition-opacity ${disabled ? "opacity-40" : ""}`}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        sliding.current = true;
        set(at(e));
      }}
      onPointerMove={(e) => sliding.current && set(at(e))}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => finish(false)}
    >
      <span
        aria-hidden
        className="absolute inset-y-1.5 left-1.5 rounded-full transition-[width,opacity] duration-150 ease-out"
        style={{
          width: `calc((100% - 0.75rem) * ${(active ?? 0) / 10})`,
          minWidth: active ? "3.5rem" : 0,
          opacity: active ? 1 : 0,
          background: active ? scoreColor(active) : undefined,
        }}
      />
      {SCORES.map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          aria-label={`Rate ${n} out of 10`}
          // Pointer taps are handled above. detail is 0 for keyboard and assistive clicks.
          onClick={(e) => e.detail === 0 && onRate(n)}
          className="relative grid flex-1 place-items-center rounded-full font-display text-xl transition-colors duration-100"
          style={{ fontVariationSettings: scoreBuild(n), color: active ? (n <= active ? "#17161b" : "var(--color-soft)") : scoreColor(n) }}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
