"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/lib/api";
import { holdRating, takeRating } from "@/lib/pending";
import { toast } from "./toast";

/** Submits the rating a visitor made before they joined. */
export function PendingRating() {
  const router = useRouter();
  useEffect(() => {
    const p = takeRating();
    if (!p) return;
    post("/api/rate", { id: p.id, score: p.score }).then((r) => {
      if ("data" in r) {
        toast(`Your ${p.score} for @${p.username} counted.`);
        router.refresh();
      } else if (r.error === "offline") holdRating(p);
    });
  }, [router]);
  return null;
}
