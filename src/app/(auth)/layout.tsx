import Link from "next/link";
import { Page, Wordmark } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Page>
      <Link href="/" className="inline-block text-2xl"><Wordmark /></Link>
      <div className="mt-14 [&>h1]:mb-8 [&>h1]:text-5xl">{children}</div>
    </Page>
  );
}
