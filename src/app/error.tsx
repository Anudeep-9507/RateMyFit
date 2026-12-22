"use client";
import { Button, Page } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Page className="flex min-h-dvh flex-col justify-center">
      <h1 className="text-5xl">This page didn’t load</h1>
      <p className="mt-4 mb-8 text-lg text-soft">Check your connection, then try again. Nothing you’ve done is lost.</p>
      <Button full onClick={reset}>Try again</Button>
    </Page>
  );
}
