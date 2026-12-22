"use client";
import { useTransition } from "react";
import { resolveReports, reviewPhoto, type FormState } from "@/app/actions";
import type { Photo } from "@/lib/types";
import { PhotoImage } from "./photo";
import { toast } from "./toast";
import { Button } from "./ui";

export type QueuePhoto = Photo & { username: string };
export type QueueReport = { id: string; username: string; status: string; photos: Photo[]; count: number; items: { reason: string; details: string }[] };
const REJECT = [
  "Nudity or sexual content isn’t allowed.", "We couldn’t tell that everyone in this photo is 18 or over.",
  "This doesn’t look like a photo you took or own.", "This isn’t a physique photo.",
];
const REASON: Record<string, string> = { not_them: "Not their photo", underage: "Looks under 18", sexual: "Sexual content", harassment: "Harassment", spam: "Spam or fake", other: "Other" };

function useAct() {
  const [busy, start] = useTransition();
  return [busy, (fn: () => Promise<FormState>) => start(async () => { const r = await fn(); toast(r?.error ?? r?.done ?? "Done."); })] as const;
}

export function ModPhoto({ photo }: { photo: QueuePhoto }) {
  const [busy, act] = useAct();
  return (
    <li className="overflow-hidden rounded-panel bg-surface">
      <div className="aspect-4/5"><PhotoImage photo={photo} alt={`Upload from @${photo.username}`} /></div>
      <div className="p-5">
        <p className="mb-4 font-semibold">@{photo.username}</p>
        <Button full disabled={busy} onClick={() => act(() => reviewPhoto(photo.id, true))}>Approve</Button>
        <details className="mt-3">
          <summary className="flex min-h-13 items-center justify-center font-semibold text-soft">Reject because…</summary>
          <div className="mt-2 space-y-2">{REJECT.map((r) => <Button key={r} look="quiet" full disabled={busy} className="py-3 text-left" onClick={() => act(() => reviewPhoto(photo.id, false, r))}>{r}</Button>)}</div>
        </details>
      </div>
    </li>
  );
}

export function ModReport({ report }: { report: QueueReport }) {
  const [busy, act] = useAct();
  return (
    <li className="rounded-panel bg-surface p-5">
      <p className="font-semibold">@{report.username}, {report.count} {report.count === 1 ? "report" : "reports"}{report.status === "review" ? ". Hidden until you decide." : ""}</p>
      {report.photos.length > 0 && <div className="mt-4 grid grid-cols-3 gap-2">{report.photos.map((p) => <div key={p.id} className="aspect-3/4 overflow-hidden rounded-field"><PhotoImage photo={p} alt="" sizes="10rem" /></div>)}</div>}
      <ul className="mt-4 space-y-1.5 text-soft">{report.items.map((i, n) => <li key={n}><span className="text-ink">{REASON[i.reason]}</span>{i.details && `: ${i.details}`}</li>)}</ul>
      <div className="mt-5 flex gap-3">
        <Button look="quiet" full disabled={busy} onClick={() => act(() => resolveReports(report.id, "dismiss"))}>Dismiss</Button>
        <Button look="danger" full disabled={busy} onClick={() => act(() => resolveReports(report.id, "suspend"))}>Suspend</Button>
      </div>
    </li>
  );
}
