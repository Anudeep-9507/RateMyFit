import Link from "next/link";
import { Page, Wordmark } from "@/components/ui";
export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <Page>
      <Link href="/" className="inline-block text-2xl"><Wordmark /></Link>
      <article className="mt-14 text-lg text-soft [&_h1]:mb-8 [&_h1]:text-5xl [&_h1]:text-ink [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:text-ink [&_li]:mt-2 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">{children}</article>
    </Page>
  );
}
