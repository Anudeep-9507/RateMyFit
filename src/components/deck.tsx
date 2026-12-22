"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domMax, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { post } from "@/lib/api";
import { errorCopy } from "@/lib/errors";
import { holdRating, type Pending } from "@/lib/pending";
import type { Card, PublicScore } from "@/lib/types";
import { JoinSheet } from "./join-sheet";
import { PersonCard } from "./person-card";
import { PersonMenu } from "./person-menu";
import { RatingRail } from "./rating-rail";
import { ScorePreview, ScoreReveal } from "./score-overlay";
import { toast } from "./toast";
import { Button, ButtonLink } from "./ui";

type Way = "up" | "left" | "right";
const EXIT = {
  up: { y: "-115%", rotate: 0, x: 0 },
  left: { x: "-125%", rotate: -9, y: 0 },
  right: { x: "125%", rotate: 9, y: 0 },
};
const REVEAL_MS = 1400;
const SPRING = { type: "spring", stiffness: 380, damping: 34 } as const;

export function Deck({ initial, signedIn, hasPhoto }: { initial: Card[]; signedIn: boolean; hasPhoto: boolean }) {
  const [cards, setCards] = useState(initial);
  const [way, setWay] = useState<Way>("up");
  const [preview, setPreview] = useState<number | null>(null);
  const [reveal, setReveal] = useState<{ score: number; result: PublicScore | null } | null>(null);
  const [load, setLoad] = useState<"idle" | "loading" | "error" | "empty">("idle");
  const [pending, setPending] = useState<Pending | null>(null);
  const [nudge, setNudge] = useState(false);
  const rated = useRef(0);
  const done = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const still = useReducedMotion();
  const top = cards[0];

  const advance = useCallback((dir: Way) => {
    clearTimeout(timer.current);
    setWay(dir);
    setReveal(null);
    setCards((c) => {
      if (c[0]) done.current = [...done.current.slice(-30), c[0].id];
      return c.slice(1);
    });
  }, []);

  const fetchMore = useCallback(async () => {
    setLoad("loading");
    const exclude = [...done.current, ...cards.map((c) => c.id)];
    const r = await post<Card[]>("/api/deck", { exclude });
    if ("error" in r) {
      setLoad("error");
      return;
    }
    setCards((c) => {
      const have = new Set([...done.current, ...c.map((x) => x.id)]);
      return [...c, ...r.data.filter((x) => !have.has(x.id))];
    });
    setLoad(r.data.length ? "idle" : "empty");
  }, [cards]);

  // Top up quietly while there are still cards to look at.
  useEffect(() => {
    if (!signedIn || cards.length > 3 || load !== "idle") return;
    const t = setTimeout(fetchMore, 0);
    return () => clearTimeout(t);
  }, [cards.length, load, signedIn, fetchMore]);

  const rate = useCallback(async (score: number) => {
    if (!top || reveal) return;
    if (!signedIn) {
      const p = { id: top.id, username: top.username, score };
      holdRating(p);
      setPending(p);
      return;
    }
    const { id, username } = top;
    let moved = false;
    setReveal({ score, result: null });
    // On a slow connection, don't hold up the next person.
    timer.current = setTimeout(() => { moved = true; advance("up"); }, REVEAL_MS + 600);
    const r = await post<PublicScore>("/api/rate", { id, score });
    if ("data" in r) {
      rated.current += 1;
      if (rated.current === 5 && !hasPhoto) setNudge(true);
      if (moved) return;
      clearTimeout(timer.current);
      setReveal({ score, result: r.data });
      timer.current = setTimeout(() => advance("up"), REVEAL_MS);
      return;
    }
    const gone = ["already_rated", "not_found"].includes(r.error);
    toast(moved ? `Your rating for @${username} didn’t save.` : errorCopy(r.error));
    if (moved) return;
    clearTimeout(timer.current);
    if (gone) advance("up");
    else setReveal(null);
  }, [top, reveal, signedIn, hasPhoto, advance]);

  const skip = useCallback((dir: Way) => {
    if (!top) return;
    if (!reveal && signedIn) post("/api/skip", { id: top.id });
    advance(dir);
  }, [top, reveal, signedIn, advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]") || (e.target as HTMLElement).closest("input, textarea")) return;
      if (/^[0-9]$/.test(e.key)) rate(e.key === "0" ? 10 : Number(e.key));
      else if (e.key === "ArrowLeft") skip("left");
      else if (e.key === "ArrowRight") skip("right");
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); skip("up"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rate, skip]);

  // Scroll or trackpad to move on, one card per flick.
  const wheelAt = useRef(0);
  const onWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (Math.abs(e.deltaY) < 30 || now - wheelAt.current < 650) return;
    wheelAt.current = now;
    skip("up");
  };

  const showNudge = nudge && !reveal;
  return (
    <LazyMotion features={domMax} strict>
      <div className="relative flex min-h-0 flex-1 flex-col gap-3">
        {/* The current photo's colours spill into the room around it. */}
        {top && !showNudge && (
          <div aria-hidden key={top.id} className="pointer-events-none fixed inset-0 -z-10 scale-125 opacity-30 blur-3xl" style={{ backgroundImage: `url(${top.photos[0].blur})`, backgroundSize: "cover" }} />
        )}
        <div className="relative min-h-0 flex-1" onWheel={onWheel}>
          {showNudge ? (
            <Notice title="Curious what you’d get?">
              <p>You’ve rated five people. Add a photo and strangers will score you, anonymously.</p>
              <ButtonLink href="/me">Add a photo</ButtonLink>
              <Button look="plain" onClick={() => setNudge(false)}>Keep rating</Button>
            </Notice>
          ) : !top ? (
            <Ended signedIn={signedIn} state={load} retry={fetchMore} />
          ) : (
            <AnimatePresence custom={way} initial={false}>
              {cards.slice(0, 2).reverse().map((card) => {
                const front = card === top;
                return (
                  <m.div
                    key={card.id}
                    className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
                    style={{ zIndex: front ? 2 : 1 }}
                    inert={!front}
                    initial={{ scale: 0.94, opacity: 0 }}
                    animate={{ scale: front ? 1 : 0.94, opacity: front ? 1 : 0.6, x: 0, y: 0, rotate: 0 }}
                    variants={{ leave: (dir: Way) => still ? { opacity: 0, zIndex: 3 } : { ...EXIT[dir], opacity: 1, zIndex: 3, transition: { duration: 0.28, ease: [0.4, 0, 0.8, 0.6] } } }}
                    exit="leave"
                    transition={SPRING}
                    drag={front && preview === null}
                    dragDirectionLock
                    dragSnapToOrigin
                    dragElastic={0.9}
                    dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
                    onDragEnd={(_, { offset, velocity }) => {
                      if (Math.abs(offset.x) > 90 || Math.abs(velocity.x) > 500) skip(offset.x > 0 ? "right" : "left");
                      else if (offset.y < -90 || velocity.y < -500) skip("up");
                    }}
                    onClick={() => front && reveal?.result && advance("up")}
                  >
                    <PersonCard card={card} eager action={front && !reveal ? <PersonMenu card={card} signedIn={signedIn} onGone={() => advance("left")} /> : undefined}>
                      {front && preview !== null && <ScorePreview score={preview} />}
                      {front && reveal && <ScoreReveal {...reveal} username={card.username} />}
                    </PersonCard>
                  </m.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
        <RatingRail onPreview={setPreview} onRate={rate} disabled={!top || !!reveal || showNudge} />
      </div>
      <JoinSheet pending={pending} next="/discover" onClose={() => { setPending(null); advance("up"); }} />
    </LazyMotion>
  );
}

export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex size-full flex-col items-start justify-end gap-5 rounded-card bg-surface p-7 text-lg text-soft [&_a]:w-full [&_button]:w-full">
      <h2 className="text-4xl text-ink">{title}</h2>
      {children}
    </div>
  );
}

function Ended({ signedIn, state, retry }: { signedIn: boolean; state: string; retry: () => void }) {
  if (!signedIn) return (
    <Notice title="That’s the preview">
      <p>Join to see everyone else, make your ratings count, and find out your own score.</p>
      <ButtonLink href="/join">Join RateMyFit</ButtonLink>
      <ButtonLink href="/login" look="plain">I have an account</ButtonLink>
    </Notice>
  );
  if (state === "error") return (
    <Notice title="Couldn’t load more people">
      <p>Check your connection, then try again.</p>
      <Button onClick={retry}>Try again</Button>
    </Notice>
  );
  if (state === "empty") return (
    <Notice title="You’ve seen everyone">
      <p>New people show up as they join. Bring some friends in and rate them next.</p>
      <ButtonLink href="/share">Share your profile</ButtonLink>
      <Button look="plain" onClick={retry}>Check again</Button>
    </Notice>
  );
  return <div className="skeleton size-full rounded-card" role="status" aria-label="Loading people" />;
}
