import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[1720px] items-center justify-between px-5 py-3 sm:px-10">
      <Link href="/" className="flex items-center gap-2" aria-label="DeFiance home">
        <span className="brand-gradient block h-8 w-8 rounded-l-md rounded-r-full" aria-hidden />
        <span className="text-lg tracking-tight">
          DeFiance<sup className="ml-0.5 text-[9px] text-muted">™</sup>
        </span>
      </Link>
      <nav className="flex items-center gap-2 text-sm">
        <Link href="/" className="rounded-md px-4 py-2 text-ink/90 hover:text-ink">
          Projects
        </Link>
        <Link href="/fonts" className="hidden rounded-md px-4 py-2 text-ink/90 hover:text-ink sm:block">
          Fonts
        </Link>
        <Link href="/about" className="hidden rounded-md px-4 py-2 text-ink/90 hover:text-ink sm:block">
          About
        </Link>
        <button type="button" className="rounded-md bg-chip px-7 py-2 text-ink/90 hover:bg-line">
          Login
        </button>
      </nav>
    </header>
  );
}
