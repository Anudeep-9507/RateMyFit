import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { Button, ButtonLink, Page, Wordmark } from "./ui";

async function confirmAge() {
  "use server";
  (await cookies()).set("rmf_18", "1", { maxAge: 60 * 60 * 24 * 90, sameSite: "lax", path: "/" });
  revalidatePath("/", "layout");
}

/** Signed-out visitors confirm their age before any photo loads. Members gave a birth date. */
export function AgeGate({ who }: { who?: string }) {
  return (
    <Page className="flex min-h-dvh flex-col justify-end pb-10 md:justify-center">
      <p className="mb-auto text-2xl md:mb-16"><Wordmark /></p>
      <h1 className="text-5xl">{who ? `Rate @${who}` : "Adults only"}</h1>
      <p className="mt-4 mb-8 text-lg text-soft">RateMyFit shows photos of real people’s physiques, and everyone here is 18 or over. Are you?</p>
      <form action={confirmAge}><Button type="submit" full>I’m 18 or over</Button></form>
      <ButtonLink href="/" look="plain" full className="mt-1">I’m not</ButtonLink>
    </Page>
  );
}
