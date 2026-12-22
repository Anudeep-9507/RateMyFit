import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { scoreBuild, scoreColor } from "@/lib/score";

const BUTTON = {
  primary: "bg-ink text-night hover:bg-white",
  quiet: "bg-raised text-ink hover:bg-line",
  plain: "text-soft hover:text-ink",
  danger: "bg-raised text-alert hover:bg-line",
} as const;
type Look = { look?: keyof typeof BUTTON; full?: boolean };

export function buttonClass({ look = "primary", full }: Look = {}) {
  return `inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-[1.0625rem] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 ${BUTTON[look]} ${full ? "w-full" : ""}`;
}
export function Button({ look, full, className = "", ...props }: ComponentProps<"button"> & Look) {
  return <button type="button" {...props} className={`${buttonClass({ look, full })} ${className}`} />;
}
export function ButtonLink({ look, full, className = "", ...props }: ComponentProps<typeof Link> & Look) {
  return <Link {...props} className={`${buttonClass({ look, full })} ${className}`} />;
}

/** A score, set in its own colour and its own weight and width. */
export function Numeral({ value, className = "", tone = true }: { value: number; className?: string; tone?: boolean }) {
  return (
    <span className={`numeral ${className}`} style={{ fontVariationSettings: scoreBuild(value), color: tone ? scoreColor(value) : undefined }}>
      {value}
    </span>
  );
}

/** The name, bulking up from left to right. */
export function Wordmark({ className = "" }: { className?: string }) {
  const steps = [2, 2.6, 3.2, 3.8, 5, 5.8, 7.4, 8.6, 10];
  return (
    <span aria-label="RateMyFit" role="img" className={`inline-block font-display leading-none tracking-[-0.03em] ${className}`}>
      {"RateMyFit".split("").map((c, i) => (
        <span aria-hidden key={i} style={{ fontVariationSettings: scoreBuild(steps[i]) }}>{c}</span>
      ))}
    </span>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-2 block text-alert">{error}</span> : hint ? <span className="mt-2 block text-[0.9375rem] text-soft">{hint}</span> : null}
    </label>
  );
}
export const inputClass =
  "block w-full min-h-13 rounded-field border border-line bg-surface px-4 text-[1.0625rem] text-ink placeholder:text-soft/70 focus:border-ink focus:outline-none";

/** Centred column used by every page that isn't the deck. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto w-full max-w-[34rem] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32 md:pt-12 ${className}`}>{children}</main>;
}
