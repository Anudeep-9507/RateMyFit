"use client";
import { useState } from "react";
import { Download, Link2, Share } from "lucide-react";
import { copyLink, shareLink } from "@/lib/share";
import { toast } from "./toast";
import { Button } from "./ui";

const SHAPES = [["story", "Story", "aspect-9/16"], ["square", "Square", "aspect-square"]] as const;

export function ShareCard({ path, score, version }: { path: string; score: number | null; version: string }) {
  const [shape, setShape] = useState<(typeof SHAPES)[number]>(SHAPES[0]);
  const [ready, setReady] = useState("");
  const [busy, setBusy] = useState(false);
  const src = `/card?size=${shape[0]}&v=${encodeURIComponent(version)}`;
  const text = score !== null ? `I got ${score.toFixed(1)}/10 on RateMyFit. What would you give me?` : "Rate me on RateMyFit. It’s anonymous.";

  async function card() {
    const res = await fetch(src);
    if (!res.ok) throw new Error("card");
    return new File([await res.blob()], `ratemyfit-${shape[0]}.png`, { type: "image/png" });
  }
  async function share() {
    setBusy(true);
    try {
      const file = await card();
      const url = new URL(path, location.origin).href;
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${text} ${url}` });
      else await shareLink(path, text);
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast("Couldn’t open sharing. Save the image or copy the link instead.");
    }
    setBusy(false);
  }
  async function save() {
    try {
      const url = URL.createObjectURL(await card());
      Object.assign(document.createElement("a"), { href: url, download: `ratemyfit-${shape[0]}.png` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast("Couldn’t make the image. Try again.");
    }
  }

  return (
    <>
      <div role="group" aria-label="Card shape" className="mb-4 inline-flex rounded-full bg-surface p-1">
        {SHAPES.map((s) => (
          <button key={s[0]} type="button" aria-pressed={s === shape} onClick={() => setShape(s)} className={`min-h-11 rounded-full px-6 font-semibold ${s === shape ? "bg-raised text-ink" : "text-soft"}`}>{s[1]}</button>
        ))}
      </div>
      <div className={`mx-auto overflow-hidden rounded-panel ${shape[2]} ${shape[0] === "story" ? "max-h-[48dvh]" : "w-full"} ${ready === src ? "bg-surface" : "skeleton"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- generated per person */}
        <img key={src} src={src} alt="Your share card" onLoad={() => setReady(src)} className={`size-full object-contain transition-opacity duration-300 ${ready === src ? "" : "opacity-0"}`} />
      </div>
      <Button full className="mt-6" onClick={share} disabled={busy}><Share size={20} aria-hidden />{busy ? "Opening…" : "Share"}</Button>
      <div className="mt-3 flex gap-3">
        <Button look="quiet" full onClick={save}><Download size={20} aria-hidden />Save image</Button>
        <Button look="quiet" full onClick={() => copyLink(new URL(path, location.origin).href)}><Link2 size={20} aria-hidden />Copy link</Button>
      </div>
      <p className="mt-5 text-center text-soft">Your card shows your average and how many people voted. Never who, or what they gave.</p>
    </>
  );
}
