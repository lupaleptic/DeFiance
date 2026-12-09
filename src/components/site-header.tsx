import Link from "next/link";
import { GUEST_NAME } from "@/lib/me";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[1720px] items-center justify-between px-5 py-3 sm:px-10">
      <Link
        href="/"
        className="flex items-center gap-2"
        aria-label="DeFiance home"
      >
        <span
          className="brand-gradient block h-8 w-8 rounded-l-md rounded-r-full"
          aria-hidden
        />
        <span className="text-lg tracking-tight">
          DeFiance<sup className="ml-0.5 text-[9px] text-muted">™</sup>
        </span>
      </Link>
      <nav className="flex items-center gap-2 text-sm">
        <Link
          href="/"
          className="rounded-md px-4 py-2 text-ink/90 hover:text-ink"
        >
          Projects
        </Link>
        {!GUEST_NAME && (
          <Link
            href="/about"
            className="hidden rounded-md px-4 py-2 text-ink/90 hover:text-ink sm:block"
          >
            About
          </Link>
        )}
        <Link
          href="/dashboard"
          className="whitespace-nowrap rounded-md bg-chip px-4 py-2 text-ink/90 hover:bg-line sm:px-7"
        >
          {GUEST_NAME || "DeFiant #1"}
        </Link>
      </nav>
    </header>
  );
}
