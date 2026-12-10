import type { Metadata } from "next";
import Link from "next/link";
import { GUEST_NAME } from "@/lib/me";
import { SiteHeader } from "@/components/site-header";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "DeFiance — every address validated",
    template: "%s · DeFiance",
  },
  description:
    "Every address validated. Every approval on the record. Crypto projects in one place, with contract addresses and official accounts checked by the community.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="mx-auto flex w-full max-w-[1720px] flex-wrap items-center justify-between gap-3 px-5 py-10 text-xs text-faint sm:px-10">
          <span>
            DeFiance · Every address validated. Every approval on the record.
          </span>
          <nav aria-label="Legal" className="flex gap-5">
            {!GUEST_NAME && (
              <Link href="/about" className="hover:text-ink">
                About
              </Link>
            )}
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link href="/join" className="hover:text-ink">
              Join
            </Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
