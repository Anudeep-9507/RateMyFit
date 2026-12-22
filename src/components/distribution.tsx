import { SCORES, scoreColor } from "@/lib/score";

/** How many people gave each score. */
export function Distribution({ dist }: { dist: number[] }) {
  const max = Math.max(...dist, 1);
  return (
    <ol aria-label="How many people gave each score" className="flex h-44 items-end gap-1.5">
      {SCORES.map((n) => (
        <li key={n} aria-label={`${n}: ${dist[n - 1]}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <span aria-hidden className={`text-sm font-semibold ${dist[n - 1] ? "text-ink" : "text-transparent"}`}>{dist[n - 1]}</span>
          <span aria-hidden className="w-full rounded-lg" style={{ height: `${Math.max(4, (dist[n - 1] / max) * 100)}%`, background: dist[n - 1] ? scoreColor(n) : "var(--color-surface)" }} />
          <span aria-hidden className="text-sm text-soft">{n}</span>
        </li>
      ))}
    </ol>
  );
}
