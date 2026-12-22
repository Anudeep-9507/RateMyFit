import { toast } from "@/components/toast";

export async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast("Link copied.");
  } catch {
    window.prompt("Copy this link", url);
  }
}

/** The phone's own share sheet where there is one, otherwise the clipboard. */
export async function shareLink(path: string, text: string) {
  const url = new URL(path, location.origin).href;
  if (!navigator.share) return copyLink(url);
  try {
    await navigator.share({ text, url });
  } catch (e) {
    if ((e as Error).name !== "AbortError") await copyLink(url);
  }
}
