"use client";
import type { Pending } from "@/lib/pending";
import { Sheet } from "./sheet";
import { ButtonLink, Numeral } from "./ui";

export function JoinSheet({ pending, next, onClose }: { pending: Pending | null; next: string; onClose: () => void }) {
  return (
    <Sheet open={!!pending} onClose={onClose} title="Make it count">
      {pending && (
        <>
          <div className="flex items-center gap-5">
            <Numeral value={pending.score} className="text-7xl" />
            <p className="text-lg text-soft">Your score for @{pending.username} is saved on this device. Join and it counts, then you’ll see what everyone else gave.</p>
          </div>
          <ButtonLink href={`/join?next=${encodeURIComponent(next)}`} full className="mt-7">Join to count it</ButtonLink>
          <ButtonLink href={`/login?next=${encodeURIComponent(next)}`} look="plain" full className="mt-1">I have an account</ButtonLink>
        </>
      )}
    </Sheet>
  );
}
