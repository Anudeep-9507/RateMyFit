"use client";
import { useState } from "react";
import { Ban, Ellipsis, Flag, Share } from "lucide-react";
import { post } from "@/lib/api";
import { errorCopy } from "@/lib/errors";
import { shareLink } from "@/lib/share";
import type { Card } from "@/lib/types";
import { Sheet } from "./sheet";
import { toast } from "./toast";
import { Button, inputClass } from "./ui";

const REASONS = [
  ["not_them", "This isn’t their photo"],
  ["underage", "They look under 18"],
  ["sexual", "Nudity or sexual content"],
  ["harassment", "It targets or mocks someone"],
  ["spam", "Spam or a fake profile"],
  ["other", "Something else"],
] as const;

/** Share, report and block, one tap from any photo. */
export function PersonMenu({ card, signedIn, onGone }: { card: Card; signedIn: boolean; onGone: () => void }) {
  const [view, setView] = useState<"closed" | "menu" | "report" | "block">("closed");
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => { setView("closed"); setReason(""); setDetails(""); };

  async function act(url: string, body: object, done: string) {
    setBusy(true);
    const r = await post(url, { id: card.id, ...body });
    setBusy(false);
    if ("error" in r) return toast(errorCopy(r.error));
    toast(done);
    close();
    onGone();
  }
  const row = "flex min-h-14 w-full items-center gap-4 rounded-field px-3 text-left text-lg font-semibold hover:bg-raised";

  return (
    <>
      <button type="button" onClick={() => setView("menu")} aria-label={`Options for @${card.username}`} className="grid size-11 place-items-center rounded-full bg-black/45 text-white hover:bg-black/65">
        <Ellipsis />
      </button>
      <Sheet open={view !== "closed"} onClose={close} title={view === "report" ? "Report this profile" : view === "block" ? `Block @${card.username}?` : `@${card.username}`}>
        {view === "menu" && (
          <div className="-mx-3">
            <button type="button" className={row} onClick={() => shareLink(`/u/${card.username}`, `Rate @${card.username} on RateMyFit`)}><Share aria-hidden />Share profile</button>
            {signedIn ? (
              <>
                <button type="button" className={row} onClick={() => setView("report")}><Flag aria-hidden />Report</button>
                <button type="button" className={row} onClick={() => setView("block")}><Ban aria-hidden />Block</button>
              </>
            ) : (
              <a className={row} href={`/login?next=/u/${card.username}`}><Flag aria-hidden />Log in to report or block</a>
            )}
          </div>
        )}
        {view === "report" && (
          <form onSubmit={(e) => { e.preventDefault(); act("/api/report", { reason, details }, "Report sent. You won’t see this profile again."); }}>
            <fieldset>
              <legend className="mb-3 text-soft">What’s wrong? They won’t know who reported them.</legend>
              {REASONS.map(([value, label]) => (
                <label key={value} className="flex min-h-12 items-center gap-3 text-lg">
                  <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="size-5 accent-ink" />
                  {label}
                </label>
              ))}
            </fieldset>
            <label className="mt-4 block">
              <span className="mb-2 block font-semibold">Anything we should know? (optional)</span>
              <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={300} rows={2} className={`${inputClass} py-3`} />
            </label>
            <Button type="submit" full className="mt-5" disabled={!reason || busy}>{busy ? "Sending…" : "Send report"}</Button>
          </form>
        )}
        {view === "block" && (
          <>
            <p className="text-lg text-soft">You won’t see each other anywhere on RateMyFit. They aren’t told. You can undo this from your profile.</p>
            <Button look="danger" full className="mt-6" disabled={busy} onClick={() => act("/api/block", {}, `@${card.username} is blocked.`)}>{busy ? "Blocking…" : "Block"}</Button>
          </>
        )}
      </Sheet>
    </>
  );
}
