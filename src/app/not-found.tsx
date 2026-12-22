import { ButtonLink, Page } from "@/components/ui";
export default function NotFound() {
  return (
    <Page className="flex min-h-dvh flex-col justify-center">
      <h1 className="text-5xl">Nobody here</h1>
      <p className="mt-4 mb-8 text-lg text-soft">This profile or page doesn’t exist, or it’s been hidden by its owner.</p>
      <ButtonLink href="/discover" full>Rate other people</ButtonLink>
    </Page>
  );
}
