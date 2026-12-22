"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { deletePhoto, makeCover, type FormState } from "@/app/actions";
import { errorCopy } from "@/lib/errors";
import type { MyPhoto } from "@/lib/types";
import { PhotoImage } from "./photo";
import { Sheet } from "./sheet";
import { toast } from "./toast";
import { Button } from "./ui";

/** Shrinks a photo in the browser so uploads stay quick on slow networks. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("empty"))), "image/jpeg", 0.88));
  } catch {
    return file; // the server decides whether it can read the original
  }
}

export function PhotoManager({ photos, max }: { photos: MyPhoto[]; max: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [consent, setConsent] = useState(false);
  const [open, setOpen] = useState<MyPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [working, start] = useTransition();

  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);
  const close = () => { setPicked(null); setConsent(false); setError(""); if (input.current) input.current.value = ""; };

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!picked) return;
    setBusy(true);
    setError("");
    const body = new FormData();
    body.set("photo", new File([await shrink(picked.file)], "photo"));
    body.set("consent", consent ? "yes" : "no");
    const failed = await fetch("/api/photos", { method: "POST", body })
      .then(async (r) => (r.ok ? null : ((await r.json().catch(() => ({}))).error ?? "unknown")), () => "offline");
    setBusy(false);
    if (failed) return setError(errorCopy(failed));
    close();
    toast("Photo added. We’ll check it before anyone sees it.");
    router.refresh();
  }
  const act = (fn: () => Promise<FormState>) => start(async () => {
    const r = await fn();
    toast(r?.error ?? r?.done ?? "Done.");
    setOpen(null);
  });

  return (
    <>
      <ul className="grid grid-cols-2 gap-3">
        {photos.map((p, i) => (
          <li key={p.id} className={i === 0 ? "col-span-2" : ""}>
            <button type="button" onClick={() => setOpen(p)} aria-label={`Photo ${i + 1}${p.status === "approved" ? "" : `, ${p.status === "pending" ? "being checked" : "not approved"}`}. Options`}
              className={`relative block w-full overflow-hidden rounded-panel bg-surface ${i === 0 ? "aspect-4/5" : "aspect-3/4"}`}>
              <PhotoImage photo={p} alt="" eager={i === 0} className={p.status === "approved" ? "" : "opacity-45"} />
              {p.status !== "approved" && (
                <span className="absolute inset-x-0 bottom-0 p-4 text-left font-semibold">{p.status === "pending" ? "Being checked" : "Not approved"}</span>
              )}
            </button>
          </li>
        ))}
        {photos.length < max && (
          <li className={photos.length === 0 ? "col-span-2" : ""}>
            <button type="button" onClick={() => input.current?.click()} className={`flex w-full flex-col items-center justify-center gap-3 rounded-panel bg-surface text-lg font-semibold hover:bg-raised ${photos.length === 0 ? "aspect-4/5" : "aspect-3/4"}`}>
              <Plus size={32} aria-hidden />{photos.length ? "Add another" : "Add your first photo"}
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose a photo"
        onChange={(e) => { const file = e.target.files?.[0]; if (file) setPicked({ file, url: URL.createObjectURL(file) }); }} />

      <Sheet open={!!picked} onClose={close} title="Post this photo?">
        {picked && (
          <form onSubmit={upload}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
            <img src={picked.url} alt="Your chosen photo" className="mx-auto max-h-[44dvh] rounded-panel object-contain" />
            <label className="mt-6 flex items-start gap-3">
              <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 shrink-0 accent-ink" />
              <span>This is me, or I have permission from the person in it, who is 18 or over. I’m happy for strangers to see and rate it.</span>
            </label>
            <p className="mt-3 text-[0.9375rem] text-soft">No nudity. We check every photo first and strip its location data.</p>
            {error && <p role="alert" className="mt-4 text-alert">{error}</p>}
            <Button type="submit" full disabled={busy || !consent} className="mt-6">{busy ? "Posting…" : "Post photo"}</Button>
          </form>
        )}
      </Sheet>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.status === "rejected" ? "Not approved" : "Photo options"}>
        {open?.status === "rejected" && <p className="mb-5 text-lg text-soft">{open.reason || "This photo doesn’t fit the guidelines."}</p>}
        {open?.status === "pending" && <p className="mb-5 text-lg text-soft">We’re checking this photo. Only you can see it for now.</p>}
        <div className="space-y-3">
          {open && photos[0]?.id !== open.id && open.status !== "rejected" && <Button look="quiet" full disabled={working} onClick={() => act(() => makeCover(open.id))}>Make cover photo</Button>}
          <Button look="danger" full disabled={working} onClick={() => open && act(() => deletePhoto(open.id))}>{working ? "Working…" : "Delete photo"}</Button>
        </div>
      </Sheet>
    </>
  );
}
