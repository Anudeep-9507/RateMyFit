import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModPhoto, ModReport, type QueuePhoto, type QueueReport } from "@/components/mod";
import { Page } from "@/components/ui";
import { requireMe, userClient } from "@/lib/supabase";

export const metadata: Metadata = { title: "Moderation" };

export default async function Mod() {
  const me = await requireMe();
  if (!me.is_moderator) notFound();
  const { data, error } = await (await userClient()).rpc("mod_queue");
  if (error) throw new Error(`mod_queue: ${error.message}`);
  const { photos, reports, pending } = data as { photos: QueuePhoto[]; reports: QueueReport[]; pending: number };
  return (
    <Page>
      <h1 className="text-4xl">Moderation</h1>
      <h2 className="mt-10 mb-4 text-2xl">Photos to check ({pending})</h2>
      {photos.length ? <ul className="space-y-6">{photos.map((p) => <ModPhoto key={p.id} photo={p} />)}</ul> : <p className="text-lg text-soft">Nothing waiting. New uploads land here before anyone sees them.</p>}
      <h2 className="mt-14 mb-4 text-2xl">Reports ({reports.length})</h2>
      {reports.length ? <ul className="space-y-6">{reports.map((r) => <ModReport key={r.id} report={r} />)}</ul> : <p className="text-lg text-soft">No open reports.</p>}
    </Page>
  );
}
