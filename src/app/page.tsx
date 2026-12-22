import Link from "next/link";
import { redirect } from "next/navigation";
import { LandingDemo } from "@/components/landing-demo";
import { ButtonLink, Wordmark } from "@/components/ui";
import { getUserId } from "@/lib/supabase";

export default async function Landing({ searchParams }: PageProps<"/">) {
  if (await getUserId()) redirect("/discover");
  const deleted = (await searchParams).deleted;
  return (
    <>
      <main className="mx-auto flex h-dvh min-h-[38rem] max-w-6xl flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 md:px-10 md:py-8">
        <header className="flex items-center justify-between px-1">
          <span className="text-xl md:text-2xl"><Wordmark /></span>
          <Link href="/login" className="py-2 font-semibold text-soft hover:text-ink">Log in</Link>
        </header>
        {deleted && <p role="status" className="mt-2 px-1 text-soft">Your account, photos and ratings are deleted.</p>}
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-4 md:mt-0 md:flex-row-reverse md:items-center md:justify-between md:gap-16">
          <div className="flex min-h-0 flex-1 flex-col md:h-full md:max-h-[46rem] md:max-w-[27rem]"><LandingDemo /></div>
          <div className="md:max-w-xl md:flex-1">
            <h1 className="text-[2.1rem] md:text-[4.75rem]">Post. Swipe. <br className="hidden md:block" />Rate. Repeat.</h1>
            <p className="mt-2 text-[1.0625rem] text-soft md:mt-6 md:text-xl">Put up a photo and strangers score your physique, anonymously. Then do the same for them.</p>
            <div className="mt-4 flex flex-col md:mt-9 md:flex-row"><ButtonLink href="/discover" className="md:px-10">Start rating</ButtonLink></div>
          </div>
        </div>
      </main>
      <section className="mx-auto max-w-6xl px-5 py-20 md:px-10 md:py-28">
        <h2 className="max-w-2xl text-4xl md:text-5xl">You decide what gets seen</h2>
        <dl className="mt-10 grid gap-8 text-lg md:grid-cols-3 md:gap-12">
          {[
            ["Votes are anonymous", "Nobody can see who rated them, or what any one person gave."],
            ["Photos are checked first", "Every picture is reviewed before anyone else sees it."],
            ["Leave whenever you like", "Hide your profile, keep your score private, or delete everything for good."],
          ].map(([t, d]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="mt-2 text-soft">{d}</dd></div>)}
        </dl>
      </section>
      <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-7 gap-y-3 px-5 pb-12 text-soft md:px-10">
        <span>For adults, for fun.</span>
        <Link className="hover:text-ink" href="/guidelines">Guidelines</Link>
        <Link className="hover:text-ink" href="/privacy">Privacy</Link>
        <Link className="hover:text-ink" href="/terms">Terms</Link>
      </footer>
    </>
  );
}
