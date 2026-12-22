import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/app/actions";
import { BlockedList, DeleteAccount, ProfileForm } from "@/components/profile-form";
import { PhotoManager } from "@/components/photo-manager";
import { Button, Page } from "@/components/ui";
import { requireMe, userClient } from "@/lib/supabase";

export const metadata: Metadata = { title: "You" };

export default async function MePage() {
  const me = await requireMe();
  const { data: blocked } = me.status === "suspended" ? { data: [] } : await (await userClient()).rpc("get_my_blocks");
  const stats = [
    ["Seen by", me.seen_by], ["Rated by", me.total], ["Link opens", me.link_visits], ["Friends joined", me.joined],
  ] as const;
  return (
    <Page>
      <h1 className="text-4xl">{me.name || me.username}</h1>
      <p className="mt-2 text-lg text-soft">@{me.username}</p>
      {me.status !== "active" && (
        <p role="status" className="mt-5 rounded-panel bg-surface p-5">
          {me.status === "review" ? "Your profile is hidden while we look into reports about it." : "This account is suspended for breaking the guidelines."}
        </p>
      )}
      <div className="mt-8"><PhotoManager photos={me.photos} max={me.max_photos} /></div>
      <dl className="mt-10 grid grid-cols-4 gap-2 text-center">
        {stats.map(([label, n]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="mt-1 text-sm text-soft">{label}</dt>
            <dd className="text-2xl" style={{ fontFamily: "var(--font-display)", fontVariationSettings: '"wdth" 100, "wght" 720' }}>{n.toLocaleString("en")}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-14"><h2 className="mb-6 text-2xl">Your details</h2><ProfileForm me={me} /></section>
      <section className="mt-14">
        <h2 className="mb-4 text-2xl">Account</h2>
        <BlockedList blocked={blocked ?? []} />
        {me.is_moderator && <Link href="/mod" className="flex min-h-13 items-center text-lg font-semibold hover:text-soft">Moderation queue</Link>}
        <Link href="/guidelines" className="flex min-h-13 items-center text-lg font-semibold hover:text-soft">Guidelines</Link>
        <div className="mt-5 space-y-3">
          <form action={logout}><Button type="submit" look="quiet" full>Log out</Button></form>
          <DeleteAccount username={me.username} />
        </div>
      </section>
    </Page>
  );
}
