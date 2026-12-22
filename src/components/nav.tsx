"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Gauge, UserRound } from "lucide-react";
import { Wordmark } from "./ui";

const ITEMS = [
  { href: "/discover", label: "Rate", Icon: Flame },
  { href: "/score", label: "Score", Icon: Gauge },
  { href: "/me", label: "You", Icon: UserRound },
];

export function Nav({ fresh }: { fresh: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 bg-night/95 pb-[env(safe-area-inset-bottom)] md:inset-x-auto md:inset-y-0 md:left-0 md:w-56 md:bg-transparent md:p-6">
      <Link href="/discover" className="mb-10 hidden text-2xl md:block"><Wordmark /></Link>
      <ul className="mx-auto flex h-16 max-w-md md:h-auto md:flex-col md:gap-1">
        {ITEMS.map(({ href, label, Icon }) => {
          const on = path === href || (href === "/score" && path === "/share");
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[0.8125rem] font-semibold transition-colors md:h-12 md:flex-row md:justify-start md:gap-3 md:rounded-full md:px-4 md:text-[1.0625rem] ${on ? "text-ink md:bg-surface" : "text-soft hover:text-ink"}`}
              >
                <span className="relative">
                  <Icon size={23} strokeWidth={on ? 2.6 : 2} aria-hidden />
                  {href === "/score" && fresh > 0 && !on && <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-ink ring-2 ring-night" />}
                </span>
                {label}
                {href === "/score" && fresh > 0 && <span className="sr-only">, {fresh} new ratings</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
